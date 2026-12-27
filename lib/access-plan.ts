import { ledger } from './transfers'
import { initialOffers, offerSchema, type Level } from './offers'
import { Fault } from './server'
type Store = ReturnType<typeof ledger>
export function offers(db: Store) {
  const raw = db.setting()
  return raw ? offerSchema.parse(JSON.parse(String(raw))) : initialOffers
}
export function access(db: Store, uid: string) {
  const current = db.latest(uid)
  const unlimited = !!uid && uid === process.env.VERTEX_OWNER_UID
  const level: Level = unlimited
    ? 'ultra'
    : current.status === 'approved'
      ? (current.plan as Level)
      : 'free'
  const limit = unlimited ? null : offers(db)[level].limit
  return { level, unlimited, limit, used: db.used(uid) }
}
export function reserve(uid: string) {
  const db = ledger()
  try {
    const { limit } = access(db, uid)
    if (limit === null) return () => {}
    const day = db.reserve(uid, limit)
    if (!day) throw new Fault(429, 'DAILY_LIMIT')
    return () => {
      const store = ledger()
      try {
        store.refund(uid, day)
      } finally {
        store.close()
      }
    }
  } finally {
    db.close()
  }
}
