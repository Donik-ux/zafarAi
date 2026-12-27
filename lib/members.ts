import { mkdirSync } from 'node:fs'
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { join } from 'node:path'
import { z } from 'zod'
import { Fault, read } from './server'
import { localOnly } from './shared'
const hash = (v: string) => createHash('sha256').update(v).digest('hex')
const cookie = (req: Request) =>
  req.headers.get('cookie')?.match(/(?:^|; *)vertex_auth=([a-f0-9]{64})(?:;|$)/)?.[1]
export function memberDB() {
  const folder = join(process.cwd(), '.vertex-private')
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite')
  const db = new DatabaseSync(join(folder, 'members.sqlite'))
  db.exec(`PRAGMA busy_timeout=3000;PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,login TEXT UNIQUE,name TEXT,salt TEXT,digest TEXT);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS attempts(login TEXT PRIMARY KEY,n INTEGER,until_time INTEGER);
 CREATE TABLE IF NOT EXISTS spaces(uid TEXT PRIMARY KEY,data TEXT);`)
  return db
}
export function localGuard(req: Request) {
  const host = req.headers.get('host') || ''
  if (
    !localOnly ||
    !/^(localhost|127\.0\.0\.1):\d+$/.test(host) ||
    (req.method === 'POST' &&
      (req.headers.get('origin') !== 'http://' + host ||
        !req.headers.get('content-type')?.startsWith('application/json')))
  )
    throw new Fault(403, 'ORIGIN')
}
export function member(req: Request) {
  localGuard(req)
  const token = cookie(req)
  if (!token) return null
  const db = memberDB()
  try {
    const user = db
      .prepare(
        'SELECT id,login,name FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?',
      )
      .get(hash(token), Date.now()) as { id: string; login: string; name: string } | undefined
    if (!user) return null
    if (req.headers.has('x-vertex-account') && req.headers.get('x-vertex-account') !== user.id)
      throw new Fault(401, 'LOGIN')
    return user
  } finally {
    db.close()
  }
}
export function requireMember(req: Request) {
  const user = member(req)
  if (!user) throw new Fault(401, 'LOGIN')
  return user
}
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  )
const form = z.object({
  action: z.enum(['register', 'login']),
  login: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,32}$/),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(55).optional(),
})
export async function authenticate(req: Request) {
  localGuard(req)
  const data = JSON.parse(await read(req, 2048))
  const db = memberDB()
  try {
    const previous = cookie(req)
    const reply = (token: string) =>
      Response.json(
        { ok: true },
        {
          headers: {
            'Cache-Control': 'no-store',
            'Set-Cookie':
              'vertex_auth=' +
              token +
              '; HttpOnly; Path=/; SameSite=Strict; Max-Age=' +
              (token ? 604800 : 0),
          },
        },
      )
    if (data.action === 'logout') {
      if (previous) db.prepare('DELETE FROM sessions WHERE token=?').run(hash(previous))
      return reply('')
    }
    const { action, login, password, name } = form.parse(data)
    const now = Date.now()
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(now)
    db.prepare('DELETE FROM attempts WHERE until_time<=?').run(now)
    const count = db
      .prepare('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(login) DO UPDATE SET n=n+1 RETURNING n')
      .get(login, now + 300000)
    if (Number(count?.n) > 8) throw new Fault(429, 'RATE')
    const user = db.prepare('SELECT * FROM users WHERE login=?').get(login)
    const salt = String(user?.salt ?? randomBytes(16).toString('hex'))
    const digest = await derive(password, salt)
    const uid = String(user?.id ?? randomUUID())
    if (action === 'register') {
      if (
        user ||
        !db
          .prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?)')
          .run(uid, login, name || login, salt, digest.toString('hex')).changes
      )
        throw new Fault(409, 'TAKEN')
    } else if (!user || !timingSafeEqual(digest, Buffer.from(String(user.digest), 'hex')))
      throw new Fault(401, 'AUTH')
    const token = randomBytes(32).toString('hex')
    if (previous) db.prepare('DELETE FROM sessions WHERE token=?').run(hash(previous))
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token), uid, now + 604800000)
    db.prepare('DELETE FROM attempts WHERE login=?').run(login)
    return reply(token)
  } finally {
    db.close()
  }
}
