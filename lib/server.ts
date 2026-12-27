import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { z } from 'zod'
import {
  localOnly,
  restrictToDevice,
  geminiOnly,
  restrictToGemini,
  defaults,
  entitlement,
  type Config,
} from './shared'
export class Fault extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function env(key: string) {
  const v = process.env[key]
  if (!v) throw new Fault(503, 'MISSING:' + key)
  return v
}
export const origin = () => new URL(env('APP_URL')).origin
export const ready = () =>
  !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY)
export function db() {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
export async function client() {
  const url = env('SUPABASE_URL'),
    key = env('SUPABASE_ANON_KEY'),
    jar = await cookies()
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) =>
        list.forEach(({ name, value, options }) =>
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: 'lax',
            secure: origin().startsWith('https:'),
          }),
        ),
    },
  })
}
export function check<T>(res: { data: T; error: unknown }) {
  if (res.error) {
    console.error('Backend error', (res.error as any)?.code)
    if ((res.error as { code?: string }).code === 'PGRST205') throw new Fault(503, 'SCHEMA')
    throw new Fault(500, 'DATABASE')
  }
  return res.data
}
export async function config(): Promise<Config> {
  if (localOnly) return restrictToDevice(defaults)
  const cfg =
    check(await db().from('settings').select('value').eq('id', 1).maybeSingle())?.value ?? defaults
  return geminiOnly ? restrictToGemini(cfg) : cfg
}
export async function identity(optional = false) {
  if (localOnly) throw new Fault(403, 'FORBIDDEN')
  const c = await client()
  const {
    data: { user },
  } = await c.auth.getUser()
  if (!user || !user.email_confirmed_at) {
    if (optional) return null
    throw new Fault(401, 'LOGIN')
  }
  const d = db()
  const profile = check(await d.from('profiles').select('*').eq('id', user.id).single())!
  if (profile.blocked) throw new Fault(403, 'BLOCKED')
  const billing = check(await d.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle())
  return {
    user,
    d,
    profile,
    tier: entitlement(billing),
    billing,
    admin: (process.env.ADMIN_USER_IDS || '')
      .split(',')
      .map((s) => s.trim())
      .includes(user.id),
  }
}
export async function auth() {
  return (await identity())!
}
export function guard(req: Request) {
  if (req.headers.get('origin') !== origin()) throw new Fault(403, 'ORIGIN')
}
export async function read(req: Request, limit = 500000) {
  if (Number(req.headers.get('content-length')) > limit) throw new Fault(413, 'SIZE')
  const reader = req.body?.getReader()
  let size = 0
  const parts: Uint8Array[] = []
  while (reader) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new Fault(413, 'SIZE')
    }
    parts.push(value)
  }
  return Buffer.concat(parts).toString()
}
export async function body(req: Request, limit?: number) {
  guard(req)
  return JSON.parse(await read(req, limit))
}
export function fail(e: unknown) {
  if (e instanceof Fault) return Response.json({ error: e.message }, { status: e.status })
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return Response.json({ error: 'INVALID' }, { status: 400 })
  console.error('Request failed', e instanceof Error ? e.name : 'unknown')
  return Response.json({ error: 'SERVICE' }, { status: 502 })
}
export async function projectAccess(uid: string, id: string) {
  const d = db()
  const p = check(await d.from('projects').select('*').eq('id', id).maybeSingle())
  if (
    !p ||
    (p.owner_id !== uid &&
      !check(
        await d.from('members').select('user_id').eq('project_id', id).eq('user_id', uid).maybeSingle(),
      ))
  )
    throw new Fault(403, 'FORBIDDEN')
  if (p.owner_id !== uid) {
    const sub = check(
      await d.from('subscriptions').select('tier,paid_until').eq('user_id', p.owner_id).maybeSingle(),
    )
    if (entitlement(sub) !== 'business') throw new Fault(403, 'FORBIDDEN')
  }
  return p
}
export async function conversation(uid: string, id: string) {
  const chat = check(await db().from('chats').select('*').eq('id', id).maybeSingle())
  if (!chat) throw new Fault(404, 'NOT_FOUND')
  if (chat.owner_id !== uid) {
    if (!chat.project_id) throw new Fault(403, 'FORBIDDEN')
    await projectAccess(uid, chat.project_id)
  }
  return chat
}
