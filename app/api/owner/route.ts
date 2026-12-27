import { requireMember } from '@/lib/members'
import { offers } from '@/lib/access-plan'
import { offerSchema } from '@/lib/offers'
import { memberDB } from '@/lib/members'
import { hash } from '@/lib/transfers'
import { ledger } from '@/lib/transfers'
import { localOnly } from '@/lib/shared'
import { fail, Fault, read } from '@/lib/server'
import { z } from 'zod'
export async function POST(req: Request) {
  try {
    const host = req.headers.get('host') || ''
    if (
      !localOnly ||
      !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
      req.headers.get('origin') !== 'http://' + host ||
      !req.headers.get('content-type')?.startsWith('application/json')
    )
      throw new Fault(403, 'FORBIDDEN')
    const input = z
      .discriminatedUnion('action', [
        z.object({
          action: z.literal('login'),
          code: z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^[A-F0-9]{16}$/),
        }),
        z.object({ action: z.literal('settings'), plans: offerSchema }),
        z.object({ action: z.literal('list') }),
        z.object({ action: z.literal('logout') }),
        z.object({ action: z.literal('proof'), id: z.uuid() }),
        z.object({ action: z.literal('reject'), id: z.uuid() }),
        z.object({
          action: z.literal('approve'),
          id: z.uuid(),
          ref: z.string().trim().toUpperCase(),
          verified: z.literal(true),
        }),
      ])
      .parse(JSON.parse(await read(req, 1024)))
    requireMember(req)
    const binding = hash(
      req.headers.get('cookie')?.match(/(?:^|; *)vertex_auth=([a-f0-9]{64})/)?.[1] || '',
    )
    const db = ledger()
    const list = () => {
      const users = memberDB()
      try {
        const names = new Map(
          users
            .prepare('SELECT id,login FROM users')
            .all()
            .map((row) => [hash(String(row.id)), row.login]),
        )
        return db.list().map(({ owner, ...row }) => ({ ...row, login: names.get(String(owner)) }))
      } finally {
        users.close()
      }
    }
    const reply = (v: object) => Response.json(v, { headers: { 'Cache-Control': 'no-store' } })
    try {
      if (input.action === 'login') {
        const token = db.login(input.code, binding)
        if (!token) throw new Fault(403, 'AUTH')
        return reply({ token, rows: list(), plans: offers(db) })
      }
      const key = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
      if (!key || !db.valid(key, binding)) throw new Fault(403, 'AUTH')
      if (input.action === 'logout') {
        db.logout(key, binding)
        return reply({})
      }
      if (input.action === 'settings') {
        db.configure(JSON.stringify(input.plans))
        return reply({ rows: list(), plans: offers(db) })
      }
      if (input.action !== 'list') {
        const item = db.proof(input.id)
        if (!item) throw new Fault(409, 'STALE')
        if (input.action === 'proof')
          return reply({
            image: item.photo
              ? 'data:image/jpeg;base64,' + Buffer.from(item.photo as Uint8Array).toString('base64')
              : null,
          })
        if (input.action === 'approve' && (!item.photo || item.ref !== input.ref))
          throw new Fault(400, 'MISMATCH')
        try {
          if (!db.decide(input.id, input.action === 'approve')) throw new Error()
        } catch {
          throw new Fault(409, 'STALE')
        }
      }
      return reply({ rows: list(), plans: offers(db) })
    } finally {
      db.close()
    }
  } catch (e) {
    return fail(e)
  }
}
