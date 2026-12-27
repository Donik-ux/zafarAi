import { access } from '@/lib/access-plan'
import { authenticate, member } from '@/lib/members'
import { ledger } from '@/lib/transfers'
import {
  auth,
  body,
  check,
  client,
  config,
  db,
  fail,
  env,
  Fault,
  identity,
  origin,
  ready,
} from '@/lib/server'
import { localOnly, initialConfig as defaults } from '@/lib/shared'
import { z } from 'zod'
export async function GET(req: Request) {
  try {
    if (localOnly) {
      const user = member(req)
      const db = ledger()
      try {
        const rights = user ? access(db, user.id) : null
        const account = user
          ? {
              ...user,
              email: '',
              ...rights,
              admin: false,
              tier: rights?.level === 'free' ? 'free' : 'pro',
            }
          : null
        return Response.json(
          { account, config: defaults, configured: true, local: true },
          { headers: { 'Cache-Control': 'private, no-store' } },
        )
      } finally {
        db.close()
      }
    }
    if (!ready()) return Response.json({ config: defaults, configured: false })
    const cfg = await config(),
      ctx = await identity(true)
    const configuredModels = cfg.models.filter(
      (m) =>
        m.enabled &&
        (m.provider === 'OpenAI'
          ? process.env.OPENAI_API_KEY
          : m.provider === 'Anthropic'
            ? process.env.ANTHROPIC_API_KEY
            : process.env.GOOGLE_GENERATIVE_AI_API_KEY),
    )
    if (!ctx) return Response.json({ config: cfg, configured: true })
    const { user, d, profile, admin, tier, billing } = ctx
    const start = new Date()
    start.setUTCDate(1)
    start.setUTCHours(0, 0, 0, 0)
    const usage = await d
      .from('usage_log')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .neq('state', 'failed')
      .gte('created_at', start.toISOString())
    check(usage)
    return Response.json({
      configured: true,
      config: cfg,
      availableModels: configuredModels.map((m) => m.id),
      account: {
        email: user.email,
        id: user.id,
        name: profile.name,
        tier,
        admin,
        used: usage.count,
        billing: tier === 'free' ? null : billing,
        support: tier === 'business' ? process.env.SUPPORT_EMAIL : undefined,
      },
    })
  } catch (e) {
    return fail(e)
  }
}
export async function POST(req: Request) {
  try {
    if (localOnly) return await authenticate(req)
    const { action, email, password, name } = z
      .object({
        action: z.enum(['login', 'register', 'recover', 'google', 'logout', 'password', 'profile']),
        email: z.email().optional(),
        password: z.string().min(8).max(128).optional(),
        name: z.string().trim().min(1).max(80).optional(),
      })
      .parse(await body(req, 4096))
    const c = await client(),
      redirectTo = origin() + '/auth/callback'
    if (action === 'profile') {
      const { user } = await auth()
      check(
        await db()
          .from('profiles')
          .update({ name: z.string().parse(name) })
          .eq('id', user.id),
      )
      return Response.json({})
    }
    if (action === 'google') {
      const settings = await fetch(new URL('/auth/v1/settings', env('SUPABASE_URL')), {
        headers: { apikey: env('SUPABASE_ANON_KEY') },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      })
      if (!settings.ok) throw new Fault(503, 'SERVICE')
      if (!(await settings.json()).external?.google) throw new Fault(503, 'GOOGLE_DISABLED')
      const { data, error } = await c.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      })
      if (error) throw new Fault(400, 'AUTH')
      return Response.json({ url: data.url })
    }
    if (action === 'logout') {
      await c.auth.signOut({ scope: 'local' })
      return Response.json({})
    }
    if (action === 'password') {
      await auth()
      const { error } = await c.auth.updateUser({ password: z.string().parse(password) })
      if (error) throw new Fault(400, 'AUTH')
      return Response.json({})
    }
    const addr = z.email().parse(email)
    if (action === 'recover') {
      const { error } = await c.auth.resetPasswordForEmail(addr, {
        redirectTo: redirectTo + '?recovery=1',
      })
      if (error) throw new Fault(400, 'AUTH')
      return Response.json({})
    }
    const credentials = { email: addr, password: z.string().parse(password) }
    const { data, error } =
      action === 'register'
        ? await c.auth.signUp({ ...credentials, options: { emailRedirectTo: redirectTo } })
        : await c.auth.signInWithPassword(credentials)
    if (error) throw new Fault(400, error.status === 429 ? 'RATE' : 'AUTH')
    return Response.json({ verify: !data.session })
  } catch (e) {
    return fail(e)
  }
}
