import { client, origin } from '@/lib/server'
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    code = q.get('code'),
    c = await client()
  if (code && !(await c.auth.exchangeCodeForSession(code)).error)
    return Response.redirect(origin() + (q.has('recovery') ? '/?reset=1' : '/'))
  return Response.redirect(origin() + '/?authError=1')
}
