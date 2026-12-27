import { mkdirSync } from 'node:fs'
import { createHash, randomUUID, randomBytes } from 'node:crypto'
import { join } from 'node:path'
export const hash = (token: string) => createHash('sha256').update(token).digest('hex')
export function ledger(folder = join(process.cwd(), '.vertex-private')) {
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite')
  const db = new DatabaseSync(join(folder, 'payments.sqlite'))
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS daily(uid TEXT, day TEXT, count INTEGER, PRIMARY KEY(uid,day));
 CREATE TABLE IF NOT EXISTS pricing(id INTEGER PRIMARY KEY, data TEXT);
 CREATE TABLE IF NOT EXISTS quotes(uid TEXT PRIMARY KEY,plan TEXT,months INTEGER,amount INTEGER,valid INTEGER);
 CREATE TABLE IF NOT EXISTS owner_auth(kind TEXT PRIMARY KEY,digest TEXT,valid INTEGER,attempts INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY,photo BLOB NOT NULL,digest TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS transfers(id TEXT PRIMARY KEY, owner TEXT NOT NULL, ref TEXT NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', expires INTEGER DEFAULT 0);
 CREATE UNIQUE INDEX IF NOT EXISTS active_ref ON transfers(ref) WHERE status='approved';
 CREATE UNIQUE INDEX IF NOT EXISTS one_pending ON transfers(owner) WHERE status='pending';`)
  const cols = db.prepare('PRAGMA table_info(transfers)').all()
  for (const [col, def] of [
    ['plan', "TEXT DEFAULT 'pro'"],
    ['amount', 'INTEGER DEFAULT 80000'],
    ['months', 'INTEGER DEFAULT 1'],
  ]) {
    if (!cols.some((c) => c.name === col)) db.exec('ALTER TABLE transfers ADD COLUMN ' + col + ' ' + def)
  }
  const today = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10)
  function latest(token: string) {
    const row = db
      .prepare(
        'SELECT id,status,expires,plan,amount,months FROM transfers WHERE owner=? ORDER BY rowid DESC LIMIT 1',
      )
      .get(hash(token))
    return {
      status:
        row?.status === 'approved' && Number(row.expires) <= Date.now()
          ? 'expired'
          : row?.status || 'free',
      expires: Number(row?.expires || 0),
      id: row?.id,
      plan: row?.plan,
      amount: row?.amount,
      months: row?.months,
    }
  }
  function submit(
    token: string,
    ref: string,
    photo: Buffer,
    order?: { plan: string; amount: number; months: number },
  ) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const state = latest(token)
      if (!['approved', 'pending'].includes(String(state.status))) {
        if (
          order &&
          !db
            .prepare('SELECT 1 FROM quotes WHERE uid=? AND plan=? AND months=? AND amount=? AND valid>?')
            .get(hash(token), order.plan, order.months, order.amount, Date.now())
        )
          throw Error('PRICE')
        const id = randomUUID(),
          digest = createHash('sha256').update(photo).digest('hex')
        if (
          db
            .prepare(
              "SELECT 1 FROM transfers t JOIN receipts r ON t.id=r.id WHERE t.status='approved' AND (t.ref=? OR r.digest=?)",
            )
            .get(ref, digest)
        )
          throw Error('DUPLICATE')
        db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(id, photo, digest)
        db.prepare(
          'INSERT INTO transfers(id,owner,ref,created,plan,amount,months) VALUES (?,?,?,?,?,?,?)',
        ).run(
          id,
          hash(token),
          ref,
          Date.now(),
          order?.plan ?? 'pro',
          order?.amount ?? 80000,
          order?.months ?? 1,
        )
      }
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function decide(id: string, approve: boolean, now = Date.now()) {
    const date = new Date(now),
      day = date.getUTCDate()
    const months = Number(db.prepare('SELECT months FROM transfers WHERE id=?').get(id)?.months || 1)
    date.setUTCMonth(date.getUTCMonth() + months, 1)
    date.setUTCDate(
      Math.min(day, new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()),
    )

    db.exec('BEGIN IMMEDIATE')
    try {
      if (!db.prepare("SELECT 1 FROM transfers WHERE id=? AND status='pending'").get(id)) {
        db.exec('COMMIT')
        return false
      }
      if (
        approve &&
        (!db.prepare('SELECT 1 FROM receipts WHERE id=?').get(id) ||
          db
            .prepare(
              "SELECT 1 FROM receipts r JOIN transfers t ON r.id=t.id WHERE t.status='approved' AND r.digest=(SELECT digest FROM receipts WHERE id=?)",
            )
            .get(id))
      )
        throw Error('DUPLICATE')
      const changed =
        db
          .prepare("UPDATE transfers SET status=?,expires=? WHERE id=? AND status='pending'")
          .run(approve ? 'approved' : 'rejected', approve ? date.getTime() : 0, id).changes === 1
      if (changed) db.prepare("UPDATE receipts SET photo=X'' WHERE id=?").run(id)
      db.exec('COMMIT')
      return changed
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function issue() {
    const code = randomBytes(8).toString('hex').toUpperCase()
    db.exec('BEGIN IMMEDIATE;DELETE FROM owner_auth')
    db.prepare("INSERT INTO owner_auth(kind,digest,valid) VALUES('code',?,?)").run(
      hash(code),
      Date.now() + 300000,
    )
    db.exec('COMMIT')
    return code
  }
  function login(code: string, binding = '') {
    db.exec('BEGIN IMMEDIATE')
    try {
      const consumed = db
        .prepare("DELETE FROM owner_auth WHERE kind='code' AND digest=? AND valid>? AND attempts<5")
        .run(hash(code), Date.now()).changes
      if (!consumed) {
        db.exec("UPDATE owner_auth SET attempts=attempts+1 WHERE kind='code';COMMIT")
        return null
      }
      const key = randomBytes(32).toString('hex')
      db.prepare("INSERT OR REPLACE INTO owner_auth(kind,digest,valid) VALUES('session',?,?)").run(
        hash(key + binding),
        Date.now() + 900000,
      )
      db.exec('COMMIT')
      return key
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  return {
    setting: () => db.prepare('SELECT data FROM pricing WHERE id=1').get()?.data,
    configure: (data: string) => db.prepare('INSERT OR REPLACE INTO pricing VALUES(1,?)').run(data),
    quote: (uid: string, plan: string, months: number, amount: number) =>
      db
        .prepare('INSERT OR REPLACE INTO quotes VALUES(?,?,?,?,?)')
        .run(hash(uid), plan, months, amount, Date.now() + 3600000),
    used: (uid: string) =>
      Number(
        db.prepare('SELECT count FROM daily WHERE uid=? AND day=?').get(hash(uid), today())?.count || 0,
      ),
    reserve: (uid: string, limit: number) => {
      const day = today()
      return db
        .prepare(
          'INSERT INTO daily VALUES(?,?,1) ON CONFLICT(uid,day) DO UPDATE SET count=count+1 WHERE count<?',
        )
        .run(hash(uid), day, limit).changes
        ? day
        : null
    },
    refund: (uid: string, day: string) =>
      db.prepare('UPDATE daily SET count=max(count-1,0) WHERE uid=? AND day=?').run(hash(uid), day),
    latest,
    submit,
    decide,
    issue,
    login,
    valid: (key: string, binding = '') =>
      !!db
        .prepare("SELECT 1 FROM owner_auth WHERE kind='session' AND digest=? AND valid>?")
        .get(hash(key + binding), Date.now()),
    logout: (key: string, binding = '') =>
      db.prepare("DELETE FROM owner_auth WHERE kind='session' AND digest=?").run(hash(key + binding)),
    list: () =>
      db
        .prepare(
          "SELECT id,owner,ref,status,created,expires,plan,amount,months,EXISTS(SELECT 1 FROM receipts r WHERE r.id=transfers.id AND length(photo)>0) AS proof FROM transfers ORDER BY status='pending' DESC,created DESC",
        )
        .all(),
    proof: (id: string) =>
      db
        .prepare(
          "SELECT t.ref,r.photo FROM transfers t LEFT JOIN receipts r ON t.id=r.id WHERE t.status='pending' AND t.id=?",
        )
        .get(id),
    pending: () => db.prepare("SELECT id FROM transfers WHERE status='pending'").all(),
    close: () => db.close(),
  }
}
export function hasPro(token: string) {
  if (!token) return false
  const db = ledger()
  try {
    return db.latest(token).status === 'approved'
  } finally {
    db.close()
  }
}
