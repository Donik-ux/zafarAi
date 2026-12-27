import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entitlement } from '../lib/shared'
test('PostgreSQL migrations and transactional controls', async (t) => {
  const db = new PGlite()
  try {
    await db.exec(
      `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);`,
    )
    for (const name of ['001_vertex', '002_payme'])
      await db.exec(readFileSync('supabase/migrations/' + name + '.sql', 'utf8'))
    const uid = crypto.randomUUID()
    const val = async (sql: string, args: any[] = []) =>
      Object.values((await db.query<any>(sql, args)).rows[0])[0] as any
    await db.query('insert into auth.users values ($1,$2,$3)', [
      uid,
      'Test@Example.com',
      { full_name: 'Test User' },
    ])
    await t.test('registration trigger and denied direct client access', async () => {
      assert.equal(await val('select email from profiles'), 'test@example.com')
      assert.equal(
        await val("select count(*)::int from pg_tables where schemaname='public' and not rowsecurity"),
        0,
      )
      for (const role of ['anon', 'authenticated']) {
        await db.exec('set role ' + role)
        await assert.rejects(db.exec('select * from profiles'), /permission denied/)
        await assert.rejects(db.exec('select metrics()'), /permission denied/)
        await db.exec('reset role')
      }
    })
    await t.test('conversation persistence and deletion', async () => {
      const cid = await val(
        "insert into chats(owner_id,title,mode) values ($1,'Example','chat') returning id",
        [uid],
      )
      await db.query("insert into messages(chat_id,role,text) values ($1,'user','Saved question')", [
        cid,
      ])
      assert.equal(await val('select text from messages'), 'Saved question')
      await db.exec('delete from chats')
      assert.equal(await val('select count(*)::int from messages'), 0)
    })
    await t.test('atomic budget, rate and plan checks', async () => {
      const reserve = (limit = 2, minute = 5, cost = 0.1) =>
        val("select reserve_ai($1,'model',$2,$3,$4,1,1)", [uid, cost, limit, minute])
      assert.match(await reserve(), /^[a-f0-9-]{36}$/)
      assert.equal(await reserve(2, 1), 'RATE')
      assert.equal(await reserve(2, 5, 1), 'BUDGET')
      await reserve()
      assert.equal(await reserve(), 'LIMIT')
    })
    await t.test(
      'checkout lock, payment deduplication, renewal, failure, cancellation and expiry',
      async () => {
        const lock = () => val("select checkout_lock($1,'{}')", [uid])
        assert.equal(await lock(), true)
        assert.equal(await lock(), false)
        const event = (eid: string, kind: string, days: number, canceling = false) =>
          val("select apply_event($1,$2,'sub',$3,$4)", [
            eid,
            uid,
            kind,
            {
              provider: 'stripe',
              payment: eid,
              tier: 'pro',
              price: 1900,
              amount: 1900,
              currency: 'usd',
              charge: eid + '-charge',
              fee: 85,
              interval: 'monthly',
              canceling,
              until: new Date(Date.now() + days * 86400000),
              subject: 'Receipt',
              body: 'Confirmation',
            },
          ])
        assert.equal(await event('evt1', 'paid', 30), true)
        assert.equal(await event('evt1', 'paid', 30), false)
        assert.equal(await val('select count(*)::int from mail'), 1)
        await event('evt2', 'failed', 60)
        assert.equal(await val("select paid_until<now()+interval '31 days' from subscriptions"), true)
        await event('evt3', 'paid', 60)
        await event('evt4', 'status', 0, true)
        const row = (await db.query<any>('select * from subscriptions')).rows[0]
        assert.equal(row.canceling, true)
        assert.equal(entitlement(row, Date.now() + 45 * 86400000), 'pro')
        assert.equal(entitlement(row, Date.now() + 61 * 86400000), 'free')
        assert.equal((await val('select metrics()')).active, 1)
        assert.equal(await val("select record_refund('refund1','evt1-charge',200)"), true)
        assert.equal(await val("select record_refund('refund1','evt1-charge',200)"), false)
        assert.equal(await val("select refunded::int from payments where id='evt1'"), 200)
        await db.exec("update subscriptions set paid_until=now()-interval '1 day'")
      },
    )
    await t.test('Payme amount validation, capture replay, statement and reversal', async () => {
      const oid = await val(
        "insert into payme_orders(user_id,tier,amount,interval) values ($1,'pro',90000,'monthly') returning id",
        [uid],
      )
      const rpc = (method: string, params = {}) =>
        val('select payme_rpc($1,$2)', [
          method,
          { account: { order_id: oid }, amount: 90000, id: 'tx', time: 500, ...params },
        ])
      assert.equal((await rpc('CheckPerformTransaction', { amount: 1 })).error, -31001)
      assert.equal((await rpc('CheckPerformTransaction')).allow, true)
      assert.equal((await rpc('CreateTransaction')).state, 1)
      assert.equal((await rpc('PerformTransaction')).state, 2)
      assert.equal((await rpc('PerformTransaction')).state, 2)
      assert.equal((await rpc('GetStatement', { from: 0, to: 1000 })).transactions.length, 1)
      assert.equal((await rpc('CancelTransaction', { reason: 5 })).state, -2)
      assert.equal((await rpc('CheckTransaction')).state, -2)
      assert.equal((await val('select metrics()')).active, 0)
    })
  } finally {
    await db.close()
  }
})
