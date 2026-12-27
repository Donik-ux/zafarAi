import { coder, tiers, type Config, type Tier, type Mode } from './shared'

export function codingTask(mode: Mode, text: string) {
  return (
    mode === 'code' ||
    (mode === 'chat' &&
      /(?:```|\b(?:python|javascript|typescript|react|html|css|sql|node\.js|java|php|rust|debug|refactor|code|kod(?:ni|imni|ini|da|lar)?|dastur|funksiya|algoritm)\b|код напиши|напиши код|исправь код|создай сайт|sayt (?:yarat|tuz|qil))/iu.test(
        text,
      ))
  )
}
export function codingModel(cfg: Config, tier: Tier, current: string, available?: string[]) {
  const allowed = cfg.models.filter(
    (m) =>
      m.enabled &&
      (!available || available.includes(m.id)) &&
      tiers.indexOf(m.tier as Tier) <= tiers.indexOf(tier),
  )
  const selected = allowed.find((m) => m.id === current)
  return (
    allowed.find((m) => m.provider === 'Ollama' && m.id === coder) ??
    allowed.find((m) => m.tier === tier && m.provider === selected?.provider) ??
    allowed.find((m) => m.tier === tier) ??
    allowed.find((m) => m.tier === 'pro') ??
    selected ??
    allowed[0]
  )
}
export function codePolicy(tier: Tier, cfg: Config) {
  if (tier === 'business') return { tokens: cfg.businessTokens, turns: 64, chars: 128000 }
  if (tier === 'pro') return { tokens: cfg.buildTokens, turns: 36, chars: 72000 }
  return { tokens: cfg.maxTokens, turns: 24, chars: 48000 }
}
export function codeInstructions(tier: Tier) {
  return (
    ' Act as a software engineer. Follow the requested language, framework, signatures and output format exactly. For a coding task, put complete runnable code in language-tagged Markdown fences unless raw output is requested. Include all imports, no placeholders or omitted logic. When fixing code, preserve unrelated behavior. Check syntax, boundary cases and expected outputs before answering. Never claim tests ran unless given results. Unless the user requests code only, give concise run instructions and a relevant test when useful.' +
    (tier !== 'free'
      ? ' Review the solution for invalid input and dependency compatibility. For multi-file work label each path and include focused regression tests.'
      : '') +
    (tier === 'business'
      ? ' Review failure paths, security and performance. Include integration checks and migration or rollback guidance where relevant.'
      : '')
  )
}
