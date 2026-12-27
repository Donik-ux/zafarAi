import { db, read, env, check } from '@/lib/server'
import { equal } from '@/lib/billing'
export async function POST(req: Request) {
  let id: number | null = null
  function error(code: number) {
    return Response.json({
      id,
      error: {
        code,
        message: { en: 'Payment request rejected', ru: 'Запрос отклонён', uz: 'So‘rov rad etildi' },
        ...(code === -31050 ? { data: 'order_id' } : {}),
      },
    })
  }
  try {
    if (
      !equal(
        req.headers.get('authorization') || '',
        'Basic ' + Buffer.from('Paycom:' + env('PAYME_KEY')).toString('base64'),
      )
    )
      return error(-32504)
    const r = JSON.parse(await read(req, 32000))
    id = r.id
    if (typeof r.method !== 'string' || !r.params) return error(-32600)
    const result = check(await db().rpc('payme_rpc', { method: r.method, params: r.params }))
    if (result.error) return error(result.error)
    return Response.json({ id, result })
  } catch (e) {
    return error(e instanceof SyntaxError ? -32700 : -32400)
  }
}
