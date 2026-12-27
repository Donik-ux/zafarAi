import { checkoutAmount } from '@/lib/shared'
import { auth, body, check, config, fail, Fault, origin } from '@/lib/server'
import { gateways, stripe } from '@/lib/billing'
import { z } from 'zod'
export async function GET(req: Request) {
  try {
    const { user, d } = await auth()
    const page = z.coerce
      .number()
      .int()
      .min(0)
      .parse(new URL(req.url).searchParams.get('page') || 0)
    const payments = check(
      await d
        .from('payments')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .range(page * 25, page * 25 + 24),
    )
    const customer = check(
      await d.from('customers').select('stripe_id').eq('user_id', user.id).maybeSingle(),
    )
    return Response.json({ payments, portal: !!customer?.stripe_id })
  } catch (e) {
    return fail(e)
  }
}
export async function POST(req: Request) {
  try {
    const input = await body(req, 4096),
      { user, d, tier, billing } = await auth(),
      uid = user.id
    if (input.action === 'portal') {
      const c = check(await d.from('customers').select('stripe_id').eq('user_id', uid).single())
      if (!c?.stripe_id) throw new Fault(400, 'BILLING')
      return Response.json({
        url: (
          await stripe().billingPortal.sessions.create({
            customer: c.stripe_id,
            return_url: origin() + '/?billing=1',
          })
        ).url,
      })
    }
    if (input.action === 'cancel' || input.action === 'resume') {
      if (tier === 'free' || billing.provider !== 'stripe') throw new Fault(400, 'BILLING')
      const sub = await stripe().subscriptions.update(billing.external_id, {
        cancel_at_period_end: input.action === 'cancel',
      })
      check(
        await d
          .from('subscriptions')
          .update({ canceling: sub.cancel_at_period_end })
          .eq('user_id', uid)
          .eq('external_id', sub.id),
      )
      return Response.json({})
    }
    const order = z
      .object({
        tier: z.enum(['pro', 'business']),
        interval: z.enum(['monthly', 'annual']),
        provider: z.enum(['stripe', 'payme']),
        consent: z.literal(true),
        amount: z.number().int().positive(),
      })
      .parse(input)
    const cfg = await config()
    if (!cfg[order.provider] || tier !== 'free') throw new Fault(409, 'BILLING')
    const amount = checkoutAmount(cfg, order.tier, order.interval, order.provider)
    if (order.amount !== amount) throw new Fault(409, 'PRICE')
    if (order.provider === 'stripe') {
      stripe()
    } else if (!process.env.PAYME_MERCHANT_ID || !process.env.PAYME_KEY)
      throw new Fault(503, 'MISSING:PAYME_KEY')
    if (!check(await d.rpc('checkout_lock', { uid, terms_in: order }))) {
      const c = check(
        await d.from('customers').select('terms,checkout_url').eq('user_id', uid).maybeSingle(),
      )
      if (
        c?.checkout_url &&
        ['provider', 'tier', 'amount', 'interval'].every((k) => c.terms[k] === input[k])
      )
        return Response.json({ url: c.checkout_url })
      throw new Fault(409, 'PENDING')
    }
    try {
      const url = await gateways[order.provider].checkout({ ...order, uid, email: user.email! })
      check(await d.from('customers').update({ checkout_url: url }).eq('user_id', uid))
      return Response.json({ url })
    } catch (e) {
      if (e instanceof Fault && e.status !== 500)
        await d.from('customers').update({ checkout_until: null }).eq('user_id', uid)
      throw e
    }
  } catch (e) {
    return fail(e)
  }
}
