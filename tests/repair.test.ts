import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.NEXT_PUBLIC_LOCAL_OLLAMA = '1'
test('local code repair corrects invalid JS once and preserves local-only routing', async () => {
  const { POST } = await import('../app/api/local/route')
  const { localModel: coder } = await import('../lib/shared')
  const { POST: auth } = await import('../app/api/account/route')
  const cwd = process.cwd(),
    folder = mkdtempSync(join(tmpdir(), 'vertex-repair-'))
  process.chdir(folder)
  const original = globalThis.fetch
  const valid = '```js\nconst square = x => x*x;\n```'
  let calls = 0
  try {
    globalThis.fetch = async (url, opts) => {
      assert.equal(url, 'http://127.0.0.1:11434/api/chat')
      const body = JSON.parse(String(opts?.body))
      assert.equal(body.model, coder)
      assert.equal(body.options.num_predict, 4800)
      calls++
      if (body.stream)
        return new Response(
          JSON.stringify({ message: { content: '```js\nconst square = ;\n```' }, done: true }) + '\n',
        )
      assert.match(body.messages.at(-1).content, /syntax error/)
      return Response.json({ done: true, message: { content: valid } })
    }
    const origin = 'http://127.0.0.1:3184'
    const register = await auth(
      new Request(origin + '/api/account', {
        method: 'POST',
        headers: { host: '127.0.0.1:3184', origin, 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'register', login: 'tester', password: 'test-repair-123' }),
      }),
    )
    const cookie = register.headers.get('set-cookie')!.split(';')[0]
    const res = await POST(
      new Request(origin + '/api/local', {
        method: 'POST',
        headers: {
          cookie,
          'content-type': 'application/json',
          host: '127.0.0.1:3184',
          origin,
          'x-vertex-local': '1',
        },
        body: JSON.stringify({ text: 'JS square', model: coder, mode: 'code' }),
      }),
    )
    assert.equal(res.status, 200)
    const result = JSON.parse((await res.text()).trim().split('\n').at(-1)!)
    assert.equal(result.text, valid)
    assert.equal(calls, 2)
    const { requireMember } = await import('../lib/members')
    const makeReq = (text: string) =>
      new Request(origin + '/api/local', {
        method: 'POST',
        headers: {
          cookie,
          'content-type': 'application/json',
          host: '127.0.0.1:3184',
          origin,
          'x-vertex-local': '1',
        },
        body: JSON.stringify({ text, model: 'qwen3.5:4b-q4_K_M', mode: 'code' }),
      })
    const uid = requireMember(makeReq('test')).id
    assert.equal((await POST(makeReq('test'))).status, 403)
    process.env.VERTEX_OWNER_UID = uid
    const stages: boolean[] = []
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(String(opts?.body))
      stages.push(body.think)
      return body.stream
        ? new Response(JSON.stringify({ message: { content: valid }, done: true }) + '\n')
        : Response.json({ message: { content: 'Check types' } })
    }
    const simple = await POST(makeReq('square'))
    assert.match(await simple.text(), /square/)
    const advanced = await POST(makeReq('debug code'))
    assert.match(await advanced.text(), /square/)
    assert.deepEqual(stages, [false, false, true])
    delete process.env.VERTEX_OWNER_UID
  } finally {
    globalThis.fetch = original
    process.chdir(cwd)
    rmSync(folder, { recursive: true, force: true })
  }
})
