import { test } from 'node:test'
import { restrictToGemini } from '../lib/shared'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import { stripe, stripeEvent, equal } from '../lib/billing'
import { parseProject, decodeFile } from '../lib/files'
import { defaults, configSchema, canUse, previewHTML, filesSchema } from '../lib/shared'
import { guard, read } from '../lib/server'
import { POST as webhook } from '../app/api/webhook/route'
import { POST as payme } from '../app/api/payme/route'
import { POST as account } from '../app/api/account/route'
import { POST as ai } from '../app/api/ai/route'
import { POST as billing } from '../app/api/billing/route'
import { GET as admin } from '../app/api/admin/route'
process.env.APP_URL = 'http://localhost:3000'
delete process.env.SUPABASE_URL
const request = (payload: unknown, origin = process.env.APP_URL!) =>
  new Request(process.env.APP_URL!, {
    method: 'POST',
    headers: { origin },
    body: JSON.stringify(payload),
  })
test('missing credentials return explicit configuration errors on protected calls', async () => {
  for (const response of [
    await account(request({ action: 'login', email: 'a@example.org', password: 'password' })),
    await ai(request({ text: 'Hi', model: defaults.models[0].id, mode: 'chat' })),
    await billing(request({ action: 'checkout' })),
    await admin(request({})),
  ]) {
    assert.equal(response.status, 503)
    assert.equal((await response.json()).error, 'MISSING:SUPABASE_URL')
  }
})
test('cross-site writes and oversized requests are rejected', async () => {
  assert.throws(() => guard(request({}, 'https://other.example')), /ORIGIN/)
  await assert.rejects(read(request('x'.repeat(5000)), 50), /SIZE/)
  assert.equal((await account(request({ action: 'logout' }, 'https://other.example'))).status, 403)
})
test('Stripe SDK signatures require intact payloads, current timestamps and matching environment', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_signature_check_only'
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_local_verifier'
  process.env.BILLING_MODE = 'test'
  const payload = JSON.stringify({ id: 'evt_integrity', livemode: false, type: 'verification.only' })
  const sign = (p: string, timestamp = Math.floor(Date.now() / 1000)) =>
    Stripe.webhooks.generateTestHeaderString({
      payload: p,
      secret: process.env.STRIPE_WEBHOOK_SECRET!,
      timestamp,
    })
  assert.equal(stripeEvent(payload, sign(payload)).id, 'evt_integrity')
  assert.throws(() => stripeEvent(payload + ' ', sign(payload)))
  assert.throws(() => stripeEvent(payload, sign(payload, 100)))
  const live = payload.replace('false', 'true')
  assert.throws(() => stripeEvent(live, sign(live)))
  assert.equal((await webhook(request({}))).status, 400)
  process.env.BILLING_MODE = 'live'
  assert.throws(() => stripe(), /BILLING/)
})
test('Payme rejects unauthenticated requests', async () => {
  process.env.PAYME_KEY = 'local-verifier'
  assert.equal((await (await payme(request({}))).json()).error.code, -32504)
  assert.equal(equal('a', 'b'), false)
})
test('file checks reject disguised HTML and unsafe project paths', () => {
  const data = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64')
  assert.equal(decodeFile({ name: 'photo.png', data }), null)
  assert.equal(decodeFile({ name: 'essay.txt', data: 'data:text/plain;base64,SGk=' })?.type, 'text')
  for (const name of ['../x', '/abs', 'a/../../x', 'a\\x', '__proto__', 'constructor', 'a//b'])
    assert.equal(filesSchema.safeParse({ [name]: 'x' }).success, false)
  assert.throws(() => parseProject('{"files":{"x":"bad"}}', false))
  const files = { 'index.html': '<script src="app.js"></script>', 'app.js': 'document.title="ok"' }
  const parsed = parseProject(JSON.stringify({ files }), false)
  assert.match(previewHTML(parsed.files), /connect-src 'none'/)
  assert.match(previewHTML(parsed.files), /document.title="ok"/)
})
test('Free, Pro, and Business permissions and admin policy validation', () => {
  assert.equal(canUse('free', 'pro', 'chat'), false)
  assert.equal(canUse('free', 'free', 'chat', true), false)
  assert.equal(canUse('free', 'free', 'website'), false)
  assert.equal(canUse('pro', 'pro', 'website'), true)
  assert.equal(canUse('business', 'business', 'mobile'), true)
  assert.equal(configSchema.safeParse(defaults).success, true)
  assert.equal(configSchema.safeParse({ ...defaults, payme: true }).success, false)
  assert.equal(configSchema.safeParse({ ...defaults, monthlyCap: -10 }).success, false)
})

test('Gemini-only mode disables paid gateways and rejects OpenAI-only modes', () => {
  const config = restrictToGemini(defaults)
  assert.deepEqual(
    config.models.map((m) => m.id),
    ['gemini-3.8-flash'],
  )
  assert.equal(config.stripe || config.payme, false)
  assert.equal(canUse('free', 'free', 'website', false, true), true)
  assert.equal(canUse('free', 'free', 'file', true, true), true)
  for (const mode of ['image', 'web'] as const)
    assert.equal(canUse('business', 'free', mode, false, true), false)
})
