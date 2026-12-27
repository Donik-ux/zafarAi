import test from 'node:test'
import assert from 'node:assert/strict'
import { codingTask, codingModel, codePolicy, codeInstructions } from '../lib/coding'
import { defaults, restrictToDevice, localModel, coder } from '../lib/shared'
import { syntaxIssue } from '../lib/check-code'

test('coding intent respects the selected tool', () => {
  for (const text of ['Kod yozib ber', 'Python dastur tuz', 'Напиши код', 'fix this JavaScript'])
    assert(codingTask('chat', text))
  assert(codingTask('code', 'davom et'))
  assert(!codingTask('chat', 'Salom'))
  assert(!codingTask('web', 'Python'))
})
test('code routing respects tiers, disabled models and local execution', () => {
  const cfg = restrictToDevice(defaults)
  assert.equal(codingModel(cfg, 'free', localModel)?.id, coder)
  const first = defaults.models[0].id
  assert.equal(codingModel(defaults, 'free', first)?.tier, 'free')
  assert.equal(codingModel(defaults, 'pro', first)?.tier, 'pro')
  assert.equal(codingModel(defaults, 'pro', first, [defaults.models[2].id])?.provider, 'Anthropic')
  assert.equal(codingModel(defaults, 'free', first, [defaults.models[2].id]), undefined)
  const paid = { ...defaults.models[1], id: 'team', tier: 'business' }
  const custom = { ...defaults, models: [...defaults.models, paid] }
  assert.equal(codingModel(custom, 'business', first)?.id, 'team')
  assert.notEqual(codingModel(custom, 'pro', first)?.id, 'team')
  paid.enabled = false
  assert.equal(codingModel(custom, 'business', first)?.tier, 'pro')
})
test('paid coding budgets follow server settings and increase context', () => {
  const free = codePolicy('free', defaults),
    pro = codePolicy('pro', defaults),
    business = codePolicy('business', defaults)
  assert.deepEqual([free.tokens, pro.tokens, business.tokens], [4096, 14000, 28000])
  assert(free.chars < pro.chars && pro.chars < business.chars)
  assert.equal(codePolicy('pro', { ...defaults, buildTokens: 7300 }).tokens, 7300)
  assert.match(codeInstructions('business'), /security/)
})
test('syntax checker parses JS, TS and JSX without running user code', () => {
  const fence = (lang: string, code: string) => '```' + lang + '\n' + code + '\n```'
  assert.match(syntaxIssue(fence('js', 'const a = ;')), /js line 1/)
  assert.equal(syntaxIssue(fence('typescript', 'const x: number = 1;')), '')
  assert.equal(syntaxIssue(fence('tsx', 'const A = (x: number) => <p>{x}</p>')), '')
  assert.equal(syntaxIssue(fence('javascript', 'throw new Error("do not run")')), '')
  assert.equal(syntaxIssue(fence('python', 'x = 1')), '')
})
