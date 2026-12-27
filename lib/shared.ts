import { z } from 'zod'
export const tiers = ['free', 'pro', 'business'] as const
export type Tier = (typeof tiers)[number]
export const modes = ['chat', 'web', 'image', 'website', 'mobile', 'code', 'file'] as const
export type Mode = (typeof modes)[number]
export type Files = Record<string, string>
export type Message = {
  id?: number
  role: 'user' | 'assistant'
  text: string
  image?: string
  files?: Files
  attachment?: string
}
export type Chat = {
  id: string
  title: string
  saved: boolean
  project_id: string | null
  mode: Mode
  updated_at: string
  owner_id: string
}
export type Project = { id: string; name: string; owner_id: string }
export const defaults = {
  plans: {
    free: { monthly: 0, annual: 0, messages: 30, budget: 0.5 },
    pro: { monthly: 19, annual: 228, messages: 1000, budget: 12 },
    business: { monthly: 49, annual: 588, messages: 4000, budget: 33 },
  },
  models: [
    {
      provider: 'OpenAI',
      id: 'gpt-6-luna',
      name: 'GPT-6 Luna',
      tier: 'free',
      input: 0.1,
      output: 0.5,
      enabled: true,
    },
    {
      provider: 'OpenAI',
      id: 'gpt-6.2-sol',
      name: 'GPT-6.2 Sol',
      tier: 'pro',
      input: 2,
      output: 10,
      enabled: true,
    },
    {
      provider: 'Anthropic',
      id: 'claude-sonnet-4-6',
      name: 'Claude Sonnet 4.6',
      tier: 'pro',
      input: 3,
      output: 15,
      enabled: true,
    },
    {
      provider: 'Google',
      id: 'gemini-3.8-flash',
      name: 'Gemini 3.8 Flash',
      tier: 'free',
      input: 0.75,
      output: 3.75,
      enabled: true,
    },
  ],
  stripe: true,
  payme: false,
  uzsPerDollar: 0,
  perMinute: 8,
  monthlyCap: 100,
  imageModel: 'gpt-image-2.6-flare',
  imageCost: 0.1,
  searchCost: 0.02,
  maxTokens: 4096,
  buildTokens: 14000,
  businessTokens: 28000,
}
export type Config = typeof defaults
export const localOnly = process.env.NEXT_PUBLIC_LOCAL_OLLAMA === '1'
export const extraModels = ['llama3.2:1b', 'qwen2.5-coder:1.5b'] as const
export const coder = 'qwen3.5:4b-q4_K_M'
export const localModel = 'qwen3.5:2b'
export const geminiOnly = !localOnly && process.env.NEXT_PUBLIC_GEMINI_ONLY === '1'
export const freeOnly = localOnly || geminiOnly
export function restrictToDevice(config: Config): Config {
  return {
    ...config,
    models: [
      {
        provider: 'Ollama',
        name: 'Qwen 3.5 2B',
        id: localModel,
        tier: 'free',
        enabled: true,
        input: 0,
        output: 0,
      },
      {
        provider: 'Ollama',
        name: 'Qwen 3.5 4B',
        id: coder,
        tier: 'free',
        enabled: true,
        input: 0,
        output: 0,
      },
      ...extraModels.map((id, i) => ({
        provider: 'Ollama',
        id,
        name: i ? 'Qwen Coder' : 'Llama 3.2',
        tier: 'free',
        enabled: true,
        input: 0,
        output: 0,
      })),
    ],
    stripe: false,
    payme: false,
  }
}
export function restrictToGemini(config: Config): Config {
  const gemini = defaults.models.find((m) => m.id === 'gemini-3.8-flash')!
  return { ...config, models: [{ ...gemini, input: 0, output: 0 }], stripe: false, payme: false }
}
export const initialConfig = localOnly
  ? restrictToDevice(defaults)
  : geminiOnly
    ? restrictToGemini(defaults)
    : defaults
const money = z.number().min(0).max(1e6),
  positive = z.number().int().positive().max(1e7),
  modelId = z.string().regex(/^[\w.:/-]{1,100}$/)
const plan = z.object({ monthly: money, annual: money, messages: positive, budget: money })
export const configSchema = z
  .object({
    plans: z.object({ free: plan, pro: plan, business: plan }),
    models: z
      .array(
        z.object({
          provider: z.enum(['OpenAI', 'Anthropic', 'Google']),
          id: modelId,
          name: z.string().min(1).max(55),
          tier: z.enum(tiers),
          input: money,
          output: money,
          enabled: z.boolean(),
        }),
      )
      .min(1)
      .max(30),
    stripe: z.boolean(),
    payme: z.boolean(),
    uzsPerDollar: money,
    perMinute: positive,
    monthlyCap: money,
    imageModel: modelId,
    imageCost: money,
    searchCost: money,
    maxTokens: positive,
    buildTokens: positive,
    businessTokens: positive,
  })
  .refine(
    (c) =>
      c.models.some((m) => m.enabled && m.tier === 'free') &&
      new Set(c.models.map((m) => m.id)).size === c.models.length &&
      (!c.payme || c.uzsPerDollar > 0) &&
      !c.plans.free.annual &&
      !c.plans.free.monthly &&
      [c.plans.pro, c.plans.business].every((p) => p.monthly >= 1 && p.annual >= 1),
  )
export const filesSchema = z
  .record(
    z
      .string()
      .regex(
        /^(?!.*\.\.)(?!.*\/\/)(?!.*(?:^|\/)(?:__proto__|constructor|prototype)(?:\/|$))[\w.-][\w.\-/]{0,119}$/,
      ),
    z.string().max(120000),
  )
  .refine(
    (v) => Object.keys(v).length > 0 && Object.keys(v).length <= 60 && JSON.stringify(v).length < 300000,
  )
export function entitlement(
  row?: { tier: Tier; paid_until: string | null } | null,
  now = Date.now(),
): Tier {
  return row?.paid_until && Date.parse(row.paid_until) > now ? row.tier : 'free'
}
export function canUse(
  tier: Tier,
  modelTier: string,
  mode: Mode,
  hasFile = false,
  onlyGoogle = freeOnly,
) {
  if (onlyGoogle)
    return modelTier === 'free' && ['chat', 'code', 'website', 'mobile', 'file'].includes(mode)
  return (
    tiers.indexOf(tier) >= tiers.indexOf(modelTier as Tier) &&
    !(tier === 'free' && (hasFile || !['chat', 'code'].includes(mode)))
  )
}
export type Account = {
  level?: import('./offers').Level
  unlimited?: boolean
  limit?: number | null
  login?: string
  id: string
  email: string
  name: string
  admin: boolean
  tier: Tier
  used: number
  billing?: {
    paid_until: string
    amount: number
    currency: string
    interval: string
    canceling: boolean
    provider: string
  }
  support?: string
}
export function previewHTML(files: Files) {
  const deny = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer">`
  const html = (files['index.html'] || '')
    .replace(/<!doctype[^>]*>/i, '')
    .replace(/<link\b[^>]*href=["'](?:\.\/)?([^"']+)["'][^>]*>/gi, (_, path) =>
      path.endsWith('.css') && files[path] ? '<style>' + files[path] + '</style>' : '',
    )
    .replace(/<script\b[^>]*src=["'](?:\.\/)?([^"']+)["'][^>]*>\s*<\/script>/gi, (_, path) =>
      files[path] ? '<script>' + files[path] + '</script>' : '',
    )
  return '<!doctype html>' + deny + html
}

export const proUZS = 80000
export function checkoutAmount(
  cfg: Config,
  tier: Tier,
  interval: 'monthly' | 'annual',
  provider: 'stripe' | 'payme',
) {
  if (provider === 'payme' && tier === 'pro' && interval === 'monthly') return proUZS * 100
  return Math.round(cfg.plans[tier][interval] * 100 * (provider === 'payme' ? cfg.uzsPerDollar : 1))
}
