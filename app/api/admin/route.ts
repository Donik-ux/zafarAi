import { auth, body, check, config, fail, Fault } from '@/lib/server'
import { configSchema } from '@/lib/shared'
import { z } from 'zod'
export async function GET(req: Request) {
  try {
    const { admin, d } = await auth()
    if (!admin) throw new Fault(403, 'FORBIDDEN')
    const page = z.coerce
      .number()
      .int()
      .min(0)
      .parse(new URL(req.url).searchParams.get('page') || 0)
    return Response.json({
      stats: check(await d.rpc('metrics')),
      users: check(
        await d
          .from('profiles')
          .select('id,email,blocked,subscriptions(tier,paid_until)')
          .order('created_at', { ascending: false })
          .range(page * 50, page * 50 + 49),
      ),
      config: await config(),
    })
  } catch (e) {
    return fail(e)
  }
}
export async function POST(req: Request) {
  try {
    const { admin, d, user } = await auth()
    if (!admin) throw new Fault(403, 'FORBIDDEN')
    const b = await body(req, 32000)
    if (b.config) check(await d.from('settings').upsert({ id: 1, value: configSchema.parse(b.config) }))
    else {
      const { id, blocked } = z.object({ id: z.uuid(), blocked: z.boolean() }).parse(b)
      if (user.id === id) throw new Fault(400, 'INVALID')
      check(await d.from('profiles').update({ blocked }).eq('id', id))
    }
    return Response.json({})
  } catch (e) {
    return fail(e)
  }
}
