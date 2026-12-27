import { stripeEvent, processEvent } from '@/lib/billing'
import { read, fail } from '@/lib/server'
export async function POST(req: Request) {
  let event
  try {
    event = stripeEvent(await read(req, 2000000), req.headers.get('stripe-signature') || '')
  } catch {
    return new Response('Invalid signature or configuration', { status: 400 })
  }
  try {
    await processEvent(event)
    return Response.json({ received: true })
  } catch (e) {
    return fail(e)
  }
}
