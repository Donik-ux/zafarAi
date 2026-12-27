import { offers, access } from '@/lib/access-plan'
import { priceFor } from '@/lib/offers'
import sharp from 'sharp'
import { requireMember } from '@/lib/members'
import { ledger } from '@/lib/transfers'
import { localOnly } from '@/lib/shared'
import { read, fail, Fault } from '@/lib/server'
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
    const token = requireMember(req).id
    const choice = {
      plan: z.enum(['pro', 'premium', 'ultra']),
      months: z.union([z.literal(1), z.literal(12)]),
      amount: z.number().int().positive(),
    }
    const data = z
      .discriminatedUnion('action', [
        z.object({ action: z.literal('status') }),
        z.object({ action: z.literal('details'), ...choice }),
        z.object({
          action: z.literal('submit'),
          ...choice,
          receipt: z
            .string()
            .max(4200000)
            .regex(/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/]+=*$/),
          ref: z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^[A-Z0-9-]{6,36}$/)
            .refine((v) => !/^\d{16,19}$/.test(v.replaceAll('-', ''))),
        }),
      ])
      .parse(JSON.parse(await read(req, 4250000)))
    const card = process.env.VERTEX_RECEIVER || ''
    const enabled = /^\d{16}$/.test(card)
    const db = ledger()
    try {
      const plans = offers(db),
        rights = access(db, token)
      if (data.action !== 'status' && (rights.level !== 'free' || db.latest(token).status === 'pending'))
        throw new Fault(409, 'BILLING')
      if (data.action === 'details') {
        if (data.amount !== priceFor(plans[data.plan].price, data.months)) throw new Fault(409, 'PRICE')
        db.quote(token, data.plan, data.months, data.amount)
      }
      if (data.action === 'submit') {
        if (!enabled) throw new Fault(400, 'BILLING')
        const bytes = Buffer.from(data.receipt.split(',')[1], 'base64')
        if (bytes.length > 3145728) throw new Fault(400, 'FILE')
        let photo: Buffer
        try {
          const img = sharp(bytes, { limitInputPixels: 20000000, failOn: 'error' })
          const meta = await img.metadata()
          if (!['png', 'jpeg'].includes(meta.format) || Math.min(meta.width, meta.height) < 120)
            throw Error()
          photo = await img
            .rotate()
            .resize({ width: 1800, height: 2200, fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 88 })
            .toBuffer()
        } catch {
          throw new Fault(400, 'FILE')
        }
        try {
          db.submit(token, data.ref, photo, data)
        } catch (e) {
          if (e instanceof Error && e.message === 'PRICE') throw new Fault(409, 'PRICE')
          if (e instanceof Error && e.message === 'DUPLICATE') throw new Fault(409, 'DUPLICATE')
          throw e
        }
      }
      return Response.json(
        {
          ...db.latest(token),
          ...rights,
          plans,
          enabled,
          card: enabled && data.action === 'details' ? card : undefined,
        },
        {
          headers: {
            'Cache-Control': 'private, no-store',
          },
        },
      )
    } finally {
      db.close()
    }
  } catch (e) {
    return fail(e)
  }
}
