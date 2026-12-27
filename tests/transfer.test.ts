import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ledger } from '../lib/transfers'
import { checkoutAmount, defaults } from '../lib/shared'
test('monthly Pro is fixed at 80,000 UZS in tiyin', () => {
  assert.equal(checkoutAmount({ ...defaults, uzsPerDollar: 12000 }, 'pro', 'monthly', 'payme'), 8000000)
  assert.equal(checkoutAmount(defaults, 'pro', 'monthly', 'stripe'), 1900)
})
test('only owner approval activates one calendar month, with no receipt reuse', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vertex-test-'))
  const db = ledger(dir)
  try {
    db.submit('A', 'REF001', Buffer.from('one'))
    db.submit('A', 'REF002', Buffer.from('two'))
    assert.equal(db.pending().length, 1)
    assert.equal(db.latest('A').status, 'pending')
    assert.equal(db.latest('B').status, 'free')
    const id = String(db.latest('A').id)
    assert(db.decide(id, true, Date.UTC(2099, 0, 31)))
    assert.equal(db.latest('A').expires, Date.UTC(2099, 1, 28))
    assert(!db.decide(id, true))
    assert.throws(() => db.submit('B', 'REF001', Buffer.from('three')))
    assert.throws(() => db.submit('B', 'NEW001', Buffer.from('one')))
    db.submit('B', 'REF002', Buffer.from('other'))
    assert.equal(db.proof(id), undefined)
    assert(db.decide(String(db.latest('B').id), false))
    assert.equal(db.latest('B').status, 'rejected')
    db.submit('B', 'REF003', Buffer.from('three'))
    assert(db.decide(String(db.latest('B').id), true, Date.UTC(2000, 0, 1)))
    assert.equal(db.latest('B').status, 'expired')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('owner login is single use, has an attempt limit and revocable sessions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vertex-owner-'))
  const db = ledger(dir)
  try {
    const first = db.issue()
    for (let i = 0; i < 5; i++) assert.equal(db.login('incorrect'), null)
    assert.equal(db.login(first), null)
    const code = db.issue(),
      key = db.login(code)!
    assert(db.valid(key))
    assert(!db.valid(''))
    assert.equal(db.login(code), null)
    db.logout(key)
    assert(!db.valid(key))
    const previous = db.login(db.issue())!
    db.issue()
    assert(!db.valid(previous))
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('daily limits, failed request refunds, UID-only unlimited access and one admin session', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vertex-rates-')),
    db = ledger(dir)
  const old = process.env.VERTEX_OWNER_UID
  try {
    const { access } = await import('../lib/access-plan')
    process.env.VERTEX_OWNER_UID = 'owner-id'
    assert.equal(access(db, 'owner-id').limit, null)
    assert.equal(access(db, 'owner-id').level, 'ultra')
    assert.equal(access(db, 'zafar').limit, 20)
    for (let i = 0; i < 20; i++) assert(db.reserve('user', 20))
    assert.equal(db.reserve('user', 20), null)
    assert.equal(db.used('another'), 0)
    const day = db.reserve('another', 1)!
    db.refund('another', day)
    assert.equal(db.used('another'), 0)
    const key = db.login(db.issue(), 'first')!
    assert(db.valid(key, 'first'))
    assert(!db.valid(key, 'second'))
    const replacement = db.login(db.issue(), 'second')!
    assert(!db.valid(key, 'first'))
    assert(db.valid(replacement, 'second'))
  } finally {
    if (old === undefined) delete process.env.VERTEX_OWNER_UID
    else process.env.VERTEX_OWNER_UID = old
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
