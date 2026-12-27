import Stripe from 'stripe'
import { check, db, env, Fault, origin } from './server'
import { timingSafeEqual } from 'node:crypto'
export function equal(a: string, b: string) {
  return Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
}
export function live() {
  const mode = env('BILLING_MODE')
  if (!['test', 'live'].includes(mode)) throw new Fault(503, 'BILLING')
  return mode === 'live'
}
export function stripe() {
  const key = env('STRIPE_SECRET_KEY')
  if (!key.startsWith(live() ? 'sk_live_' : 'sk_test_')) throw new Fault(503, 'BILLING')
  return new Stripe(key, { maxNetworkRetries: 2 })
}
export type Order = {
  uid: string
  email: string
  tier: 'pro' | 'business'
  interval: 'monthly' | 'annual'
  amount: number
}
export interface Gateway {
  checkout: (order: Order) => Promise<string>
}
export const gateways: Record<'stripe' | 'payme', Gateway> = {
  stripe: {
    async checkout({ uid, email, tier, interval, amount }) {
      env('STRIPE_WEBHOOK_SECRET')
      const s = stripe(),
        d = db(),
        url = origin() + '/?billing=1'
      let customer = check(
        await d.from('customers').select('stripe_id').eq('user_id', uid).single(),
      )!.stripe_id
      if (!customer) {
        customer = (
          await s.customers.create({ email, metadata: { uid } }, { idempotencyKey: 'customer-' + uid })
        ).id
        check(await d.from('customers').update({ stripe_id: customer }).eq('user_id', uid))
      }
      const subs = await s.subscriptions.list({ customer, status: 'all', limit: 100 })
      if (subs.data.some((x) => !['canceled', 'incomplete_expired'].includes(x.status)))
        throw new Fault(409, 'PORTAL')
      const session = await s.checkout.sessions.create({
        mode: 'subscription',
        customer,
        allowed_payment_method_types: ['card'],
        client_reference_id: uid,
        success_url: url,
        cancel_url: url,
        expires_at: Math.floor(Date.now() / 1000) + 1860,
        subscription_data: { metadata: { uid, tier, interval, app: 'vertex' } },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: amount,
              recurring: { interval: interval === 'annual' ? 'year' : 'month' },
              product_data: { name: 'VERTEX.AI ' + tier.toUpperCase() },
            },
          },
        ],
      })
      return session.url!
    },
  },
  payme: {
    async checkout({ uid, tier, interval, amount }) {
      const merchant = env('PAYME_MERCHANT_ID')
      env('PAYME_KEY')
      const id = check(
        await db()
          .from('payme_orders')
          .insert({ user_id: uid, tier, interval, amount })
          .select('id')
          .single(),
      )!.id
      return (
        (live() ? 'https://checkout.paycom.uz/' : 'https://test.paycom.uz/') +
        Buffer.from(
          'm=' + merchant + ';ac.order_id=' + id + ';a=' + amount + ';c=' + origin() + '/?billing=1',
        ).toString('base64')
      )
    },
  },
}
export const ref = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : v?.id)
export function stripeEvent(raw: string, signature: string) {
  const event = stripe().webhooks.constructEvent(raw, signature, env('STRIPE_WEBHOOK_SECRET'))
  if (event.livemode !== live()) throw new Fault(400, 'BILLING')
  return event
}
export async function processEvent(event: Stripe.Event) {
  const d = db(),
    s = stripe()
  if (event.type === 'charge.refunded') {
    const charge = event.data.object
    if (charge.currency === 'usd')
      check(
        await d.rpc('record_refund', {
          eid: event.id,
          cid: charge.id,
          refunded: charge.amount_refunded,
        }),
      )
    return
  }
  const isInvoice = ['invoice.paid', 'invoice.payment_failed', 'invoice.upcoming'].includes(event.type)
  if (
    !isInvoice &&
    !['customer.subscription.updated', 'customer.subscription.deleted'].includes(event.type)
  )
    return
  const invoice = isInvoice ? (event.data.object as Stripe.Invoice) : null
  const subId = invoice
    ? ref(invoice.parent?.subscription_details?.subscription)
    : (event.data.object as Stripe.Subscription).id
  if (!subId) return
  const sub = await s.subscriptions.retrieve(subId),
    { uid, tier, interval, app } = sub.metadata
  if (app !== 'vertex' || !uid || !['pro', 'business'].includes(tier)) return
  const customer = check(
    await d.from('customers').select('user_id').eq('stripe_id', ref(sub.customer)).maybeSingle(),
  )
  if (customer?.user_id !== uid || (invoice && ref(sub.customer) !== ref(invoice.customer)))
    throw new Fault(409, 'BILLING')
  const item = sub.items.data[0],
    price = item.price.unit_amount,
    canceling = sub.cancel_at_period_end || !!sub.cancel_at || sub.status === 'canceled'
  let kind = 'status'
  const details: Record<string, unknown> = {
    provider: 'stripe',
    tier,
    interval,
    price,
    currency: 'usd',
    canceling,
  }
  if (invoice) {
    const paid = event.type === 'invoice.paid',
      upcoming = event.type === 'invoice.upcoming'
    if (paid && (invoice.status !== 'paid' || invoice.amount_paid <= 0 || invoice.currency !== 'usd'))
      return
    if (!paid && !upcoming && invoice.id && (await s.invoices.retrieve(invoice.id)).status === 'paid')
      return
    kind = paid ? 'paid' : upcoming ? 'upcoming' : 'failed'
    if (paid) {
      const paidItems = await s.invoicePayments.list({ invoice: invoice.id, status: 'paid', limit: 10 })
      const intentId = ref(
        paidItems.data.find((p) => p.payment.type === 'payment_intent')?.payment.payment_intent,
      )
      if (!intentId) throw new Fault(409, 'BILLING')
      const intent = await s.paymentIntents.retrieve(intentId, {
        expand: ['latest_charge.balance_transaction'],
      })
      if (
        intent.status !== 'succeeded' ||
        ref(intent.customer) !== ref(invoice.customer) ||
        intent.currency !== 'usd' ||
        intent.amount_received < invoice.amount_paid
      )
        throw new Fault(409, 'BILLING')
      const charge = intent.latest_charge
      if (!charge || typeof charge === 'string' || charge.refunded) throw new Fault(409, 'BILLING')
      const balance = charge.balance_transaction
      if (balance && typeof balance !== 'string' && balance.currency === 'usd') details.fee = balance.fee
      details.charge = charge.id
    }
    const amount = paid ? invoice.amount_paid : invoice.amount_due
    const line = invoice.lines.data.find(
      (x) => x.parent?.type === 'subscription_item_details' && x.amount > 0,
    )
    if (paid && (!line || !price)) throw new Fault(409, 'BILLING')
    const date = new Date((line?.period.end ?? item.current_period_end) * 1000).toISOString()
    Object.assign(details, {
      amount,
      until: date,
      payment: invoice.id,
      receipt: invoice.hosted_invoice_url,
      subject: paid ? 'Payment received' : upcoming ? 'Upcoming renewal' : 'Payment needs attention',
      body:
        'VERTEX.AI ' +
        tier.toUpperCase() +
        ' · USD ' +
        (amount / 100).toFixed(2) +
        '\n' +
        (paid
          ? 'Paid through ' + date
          : upcoming
            ? 'Renews on ' + new Date(item.current_period_end * 1000).toISOString()
            : 'Please review your payment method.') +
        '\n' +
        (invoice.hosted_invoice_url || origin() + '/?billing=1'),
    })
  }
  check(await d.rpc('apply_event', { eid: event.id, uid, sub_id: sub.id, kind, details }))
}
