import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
test('separate accounts, authentication, project ownership and session revocation', async () => {
  process.env.NEXT_PUBLIC_LOCAL_OLLAMA = '1'
  const account = await import('../app/api/account/route'),
    space = await import('../app/api/workspace/route')
  const local = await import('../app/api/local/route')
  const cwd = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), 'vertex-members-'))
  process.chdir(dir)
  try {
    const origin = 'http://127.0.0.1:3184'
    let cookie = ''
    const req = (data?: object, path = '', headers = {}) =>
      new Request(origin + '/' + path, {
        headers: {
          cookie,
          origin,
          host: '127.0.0.1:3184',
          'content-type': 'application/json',
          ...headers,
        },
        method: data ? 'POST' : 'GET',
        body: data ? JSON.stringify(data) : undefined,
      })
    const sign = async (login: string, action = 'register') => {
      const res = await account.POST(
        req({ login, password: 'only-testing!', action, admin: true, tier: 'pro' }),
      )
      assert.equal(res.status, 200)
      cookie = res.headers.get('set-cookie')!.split(';')[0]
      return (await (await account.GET(req())).json()).account
    }
    assert.equal((await space.GET(req())).status, 401)
    assert.equal(
      (
        await local.POST(
          req({ text: 'Hi', mode: 'chat', model: 'qwen3.5:2b' }, '', { 'x-vertex-local': '1' }),
        )
      ).status,
      401,
    )
    const first = await sign('alpha')
    assert(!first.admin && first.tier === 'free')
    const { id: project } = await (await space.POST(req({ action: 'project', name: 'private' }))).json()
    const id = crypto.randomUUID()
    const turn = {
      action: 'turn',
      mode: 'chat',
      project,
      id,
      input: { role: 'user', text: 'secret' },
      reply: { role: 'assistant', text: 'hi' },
    }
    assert.equal((await space.POST(req(turn))).status, 200)
    const saved = cookie
    await account.POST(req({ action: 'logout' }))
    assert.equal((await space.GET(req())).status, 401)
    assert.equal(
      (await account.POST(req({ login: 'ALPHA', password: 'other-pass', action: 'register' }))).status,
      409,
    )
    assert.equal(
      (await account.POST(req({ login: 'alpha', password: 'wrong-password', action: 'login' }))).status,
      401,
    )
    const second = await sign('bravo')
    assert.notEqual(first.id, second.id)
    assert.deepEqual(await (await space.GET(req())).json(), { projects: [], chats: [] })
    assert.equal((await space.GET(req(undefined, '?id=' + id))).status, 404)
    assert.equal((await space.POST(req({ action: 'delete', id }))).status, 404)
    assert.equal((await space.POST(req(turn))).status, 404)
    assert.equal((await space.GET(req(undefined, '', { 'x-vertex-account': first.id }))).status, 401)
    assert.equal((await sign('alpha', 'login')).id, first.id)
    assert.equal(
      (await (await space.GET(req(undefined, '?id=' + id))).json()).messages[0].text,
      'secret',
    )
    cookie = saved
    assert.equal((await space.GET(req())).status, 401)
  } finally {
    process.chdir(cwd)
    rmSync(dir, { recursive: true, force: true })
  }
})
