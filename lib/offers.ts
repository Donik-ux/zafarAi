import { z } from 'zod'
export const levels = ['free', 'pro', 'premium', 'ultra'] as const
export type Level = (typeof levels)[number]
export const names = { free: 'Free', pro: 'Pro', premium: 'Premium', ultra: 'Ultra' }
export const initialOffers = {
  free: { price: 0, limit: 20 },
  pro: { price: 80000, limit: 150 },
  premium: { price: 149000, limit: 500 },
  ultra: { price: 299000, limit: 1000 },
}
export type Offers = typeof initialOffers
const row = z.object({
  price: z.number().int().min(0).max(100000000),
  limit: z.number().int().min(1).max(1000000),
})
export const offerSchema = z
  .object({ free: row, pro: row, premium: row, ultra: row })
  .refine(
    (x) =>
      x.free.price === 0 &&
      levels.every(
        (k, i) => !i || (x[k].price > x[levels[i - 1]].price && x[k].limit > x[levels[i - 1]].limit),
      ),
  )
export const priceFor = (v: number, months: number) => (months === 12 ? Math.round(v * 12 * 0.8) : v)
export const money = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
export const capacities = {
  free: { chars: 13500, ctx: 12288, code: 4800, chat: 1600 },
  pro: { chars: 22000, ctx: 12288, code: 7600, chat: 3200 },
  premium: { chars: 24000, ctx: 12288, code: 9200, chat: 4600 },
  ultra: { chars: 26000, ctx: 12288, code: 11500, chat: 6000 },
}
