import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { ledger, hasPro } from '../lib/transfers'

test('receipt upload, owner-only review and manual payment confirmation in an isolated database', async () => {
  process.env.NEXT_PUBLIC_LOCAL_OLLAMA = '1'
  process.env.VERTEX_RECEIVER = '0000000000000000'
  const { POST: owner } = await import('../app/api/owner/route')
  const { POST: transfer } = await import('../app/api/transfer/route')
  const cwd = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), 'vertex-flow-'))
  process.chdir(dir)
  try {
    const origin = 'http://127.0.0.1:3184'
    let cookie = ''
    const req = (data: object, key = '', source = origin) =>
      new Request(origin + '/api/transfer', {
        method: 'POST',
        headers: {
          origin: source,
          host: '127.0.0.1:3184',
          'content-type': 'application/json',
          cookie,
          authorization: 'Bearer ' + key,
        },
        body: JSON.stringify(data),
      })
    const { POST: auth } = await import('../app/api/account/route')
    const { requireMember } = await import('../lib/members')
    assert.equal((await transfer(req({ action: 'status' }))).status, 401)
    const creds = { login: 'tester', password: 'sample-pass-123' }
    const result = await auth(req({ action: 'register', ...creds }))
    cookie = result.headers.get('set-cookie')!.split(';')[0]
    const uid = requireMember(req({})).id
    const ref = 'ABC1234567',
      action = 'submit'
    assert.equal((await transfer(req({ action, ref }))).status, 400)
    assert.equal(
      (await transfer(req({ action, ref, receipt: 'data:image/png;base64,YWJj' }))).status,
      400,
    )
    const photo = await sharp({
      create: { width: 320, height: 480, channels: 3, background: '#eeddee' },
    })
      .png()
      .toBuffer()
    const receipt = 'data:image/png;base64,' + photo.toString('base64')
    const order = { plan: 'premium', months: 12, amount: 1430400 }
    assert.equal((await transfer(req({ action: 'details', ...order, amount: 1 }))).status, 409)
    assert.equal((await transfer(req({ action: 'details', ...order }))).status, 200)
    assert.equal((await transfer(req({ action, ref, receipt, ...order, plan: 'ultra' }))).status, 409)
    const pending = await (await transfer(req({ action, ref, receipt, ...order }))).json()
    assert.equal(pending.amount, 1430400)
    assert.equal(pending.plan, 'premium')
    assert.equal(pending.status, 'pending')
    assert(!hasPro(uid))
    const id = pending.id
    const approve = { action: 'approve', id, ref, verified: true }
    for (const input of [{ action: 'list' }, { action: 'proof', id }, approve, { action: 'reject', id }])
      assert.equal((await owner(req(input))).status, 403)
    const db = ledger()
    const code = db.issue()
    db.close()
    const login = { action: 'login', code }
    assert.equal((await owner(req(login, '', 'https://example.org'))).status, 403)
    const { token } = await (await owner(req(login))).json()
    assert(token)
    const { initialOffers } = await import('../lib/offers')
    const change = { action: 'settings', plans: { ...initialOffers, pro: { price: 99000, limit: 175 } } }
    assert.equal((await owner(req(change))).status, 403)
    assert.equal((await owner(req(change, token))).status, 200)
    assert.equal((await (await transfer(req({ action: 'status' }))).json()).plans.pro.price, 99000)
    assert.equal(
      (
        await owner(
          req({ ...change, plans: { ...initialOffers, ultra: { price: 1, limit: 1 } } }, token),
        )
      ).status,
      400,
    )
    assert.equal((await owner(req(login))).status, 403)
    const proof = await (await owner(req({ action: 'proof', id }, token))).json()
    assert.match(proof.image, /^data:image\/jpeg;base64,/)
    assert.equal((await owner(req({ ...approve, verified: false }, token))).status, 400)
    assert.equal((await owner(req({ ...approve, ref: 'OTHER1' }, token))).status, 400)
    assert(!hasPro(uid))
    assert.equal((await owner(req(approve, token))).status, 200)
    assert(hasPro(uid))
    const active = await (await transfer(req({ action: 'status' }))).json()
    assert.equal(active.level, 'premium')
    assert(active.expires > Date.now() + 360 * 86400000)
    assert.equal((await owner(req(approve, token))).status, 409)
    await auth(req({ action: 'logout' }))
    assert.equal((await transfer(req({ action: 'status' }))).status, 401)
    const again = await auth(req({ action: 'login', ...creds }))
    cookie = again.headers.get('set-cookie')!.split(';')[0]
    assert.equal((await (await transfer(req({ action: 'status' }))).json()).status, 'approved')
    const other = await auth(req({ action: 'register', login: 'other', password: 'another-pass-123' }))
    cookie = other.headers.get('set-cookie')!.split(';')[0]
    assert.equal((await (await transfer(req({ action: 'status' }))).json()).status, 'free')
    await owner(req({ action: 'logout' }, token))
    assert.equal((await owner(req({ action: 'list' }, token))).status, 403)
  } finally {
    process.chdir(cwd)
    rmSync(dir, { recursive: true, force: true })
  }
})
