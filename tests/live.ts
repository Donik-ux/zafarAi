// Run only against an isolated staging instance and a dedicated Free test user.
import { request } from 'playwright'
import { loadEnvConfig } from '@next/env'
import { strict as assert } from 'node:assert'
import { stripe } from '../lib/billing'
import { setTimeout as wait } from 'node:timers/promises'
loadEnvConfig(process.cwd())
async function main() {
  const { APP_URL, TEST_EMAIL, TEST_PASSWORD, BILLING_MODE, STRIPE_SECRET_KEY } = process.env
  assert(
    process.env.VERTEX_STAGING_TEST === 'yes' && APP_URL && TEST_EMAIL && TEST_PASSWORD,
    'Set staging opt-in and a verified staging account first',
  )
  assert(
    BILLING_MODE === 'test' && STRIPE_SECRET_KEY?.startsWith('sk_test_'),
    'Refusing non-test Stripe environment',
  )
  const s = stripe(),
    http = await request.newContext({
      baseURL: APP_URL,
      extraHTTPHeaders: { Origin: new URL(APP_URL).origin },
    })
  const call = async (path: string, data?: object) => {
    const r = await http.fetch('/api/' + path, { method: data ? 'POST' : 'GET', data, timeout: 180000 })
    assert(r.ok(), path + ' failed ' + r.status())
    return r
  }
  try {
    await call('account', { action: 'login', email: TEST_EMAIL, password: TEST_PASSWORD })
    const { account, config } = await (await call('account')).json()
    assert(account.email.toLowerCase() === TEST_EMAIL.toLowerCase() && account.tier === 'free')
    console.log('Verified session')
    const result = await call('ai', {
      text: 'What is the sum of 71 and 28? Answer with digits only.',
      mode: 'chat',
      model: config.models.find((m: any) => m.enabled && m.tier === 'free').id,
    })
    const events = (await result.text())
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
    assert(events.some((e) => e.delta) && events.at(-1).done && events.at(-1).text.includes('99'))
    const chat = await (await call('workspace?id=' + events[0].id)).json()
    assert.equal(chat.messages.at(-1).text, events.at(-1).text)
    await call('workspace', { action: 'delete', id: chat.chat.id })
    console.log('Verified provider stream and persisted conversation')
    const checkout = await (
      await call('billing', {
        action: 'checkout',
        tier: 'pro',
        interval: 'monthly',
        amount: Math.round(config.plans.pro.monthly * 100),
        provider: 'stripe',
        consent: true,
      })
    ).json()
    const sessionID = checkout.url.match(/cs_test_[a-zA-Z0-9]+/)?.[0]
    assert(sessionID, 'Expected Stripe test checkout')
    const hosted = await s.checkout.sessions.retrieve(sessionID)
    assert(
      !hosted.livemode &&
        hosted.mode === 'subscription' &&
        hosted.amount_total === Math.round(config.plans.pro.monthly * 100),
    )
    await s.checkout.sessions.expire(sessionID)
    console.log('Verified hosted test checkout creation and price')
    await call('account', { action: 'logout' })
    assert(!(await (await call('account')).json()).account)
  } finally {
    await http.dispose()
  }
  const now = Math.floor(Date.now() / 1000),
    clock = await s.testHelpers.testClocks.create({
      frozen_time: now,
      name: 'VERTEX renewal integration test',
    })
  let product
  try {
    const customer = await s.customers.create({ test_clock: clock.id, name: 'VERTEX automated test' })
    const pm = await s.paymentMethods.attach('pm_card_visa', { customer: customer.id })
    product = await s.products.create({ name: 'VERTEX test clock only' })
    const sub = await s.subscriptions.create({
      customer: customer.id,
      default_payment_method: pm.id,
      items: [
        {
          price_data: {
            product: product.id,
            currency: 'usd',
            unit_amount: 1900,
            recurring: { interval: 'month' },
          },
        },
      ],
    })
    assert.equal(sub.status, 'active')
    async function advance(frozen_time: number) {
      await s.testHelpers.testClocks.advance(clock.id, { frozen_time })
      for (let i = 0; i < 90; i++) {
        await wait(2000)
        if ((await s.testHelpers.testClocks.retrieve(clock.id)).status === 'ready') return
      }
      throw Error('Test clock timeout')
    }
    const end = sub.items.data[0].current_period_end
    await advance(end + 300)
    await advance(end + 10800)
    const invoices = await s.invoices.list({ customer: customer.id, status: 'paid' })
    assert(
      invoices.data.length >= 2 && invoices.data.every((i) => i.amount_paid === 1900),
      'Expected initial and renewal payments',
    )
    const updated = await s.subscriptions.update(sub.id, { cancel_at_period_end: true })
    assert(updated.cancel_at_period_end)
    console.log('Verified Stripe test-clock renewal and period-end cancellation')
  } finally {
    await s.testHelpers.testClocks.del(clock.id)
    if (product) await s.products.update(product.id, { active: false })
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
