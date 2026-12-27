import { type Offers, initialOffers, levels, names, money, type Level, offerSchema } from '@/lib/offers'
import { useEffect, useState, useRef } from 'react'
import {
  ShieldCheck,
  RefreshCw,
  LogOut,
  Check,
  X,
  ChevronRight,
  ReceiptText,
  ArrowLeft,
  LockKeyhole,
} from 'lucide-react'
type Row = {
  plan: Level
  amount: number
  months: number
  id: string
  login?: string
  ref: string
  created: number
  expires: number
  status: 'pending' | 'approved' | 'rejected'
  proof: number
}
const labels = { pending: 'Kutilmoqda', approved: 'Tasdiqlangan', rejected: 'Rad etilgan' }
const date = (n: number) =>
  new Date(n).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
export default function Owner({ onChange }: { onChange: () => void }) {
  const [plans, edit] = useState<Offers>(initialOffers),
    [saved, mark] = useState(false)

  const key = useRef('')
  const [rows, setRows] = useState<Row[]>(),
    [code, setCode] = useState(''),
    [filter, tab] = useState('pending'),
    [selected, select] = useState<Row>(),
    [image, show] = useState(''),
    [ref, write] = useState(''),
    [checked, verify] = useState(false),
    [error, warn] = useState(''),
    [busy, wait] = useState(false),
    [reject, confirmReject] = useState(false)
  function back() {
    select(undefined)
    show('')
    verify(false)
    write('')
    confirmReject(false)
    warn('')
  }
  function logout() {
    if (key.current)
      void fetch('/api/owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key.current },
        body: '{"action":"logout"}',
        keepalive: true,
      }).catch(() => {})
    key.current = ''
  }
  function lock() {
    logout()
    setRows(undefined)
    back()
    setCode('')
  }
  useEffect(() => () => logout(), [])
  useEffect(() => {
    if (rows) {
      const id = setTimeout(lock, 15 * 60000)
      return () => clearTimeout(id)
    }
  }, [!!rows])
  async function act(action: string, row?: Row) {
    if (busy) return
    wait(true)
    warn('')
    try {
      const res = await fetch('/api/owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key.current },
        body: JSON.stringify({
          action,
          ...(action === 'settings' ? { plans } : {}),
          code,
          id: row?.id,
          ref,
          verified: checked,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 403) lock()
        warn(
          res.status === 403
            ? 'Kod eskirgan yoki noto‘g‘ri. Yangi kod oling.'
            : data.error === 'MISMATCH'
              ? 'Tranzaksiya ID mos kelmadi. Bankdan tekshiring.'
              : 'Ariza o‘zgargan yoki chek ishlatilgan. Ro‘yxatni yangilang.',
        )
        return
      }
      if (data.plans) edit(data.plans)
      if (action === 'settings') {
        mark(true)
        onChange()
      }
      if (data.token) {
        key.current = data.token
        setCode('')
      }
      if (action === 'proof') {
        select(row)
        show(data.image || '')
      } else {
        setRows(data.rows)
        back()
      }
    } catch {
      warn('Server bilan aloqa yo‘q. Qayta urinib ko‘ring.')
    } finally {
      wait(false)
    }
  }
  const paid = rows?.filter((r) => r.status === 'approved') || [],
    list = rows?.filter((r) => r.status === filter) || []
  return (
    <div className="owner">
      <div className="ownerHead">
        <span>
          <ShieldCheck /> VERTEX.AI
        </span>
        <h2>{rows ? 'To‘lovlar' : 'Admin panel'}</h2>
        {rows && (
          <button onClick={lock}>
            <LogOut /> Chiqish
          </button>
        )}
      </div>
      {!rows ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void act('login')
          }}
        >
          <p>
            Sayt egasi Mac’da <b>TASDIQLASH.command</b> faylini ochib, bir martalik kod oladi. Kod 5
            daqiqa amal qiladi.
          </p>
          <label>
            Kirish kodi
            <input
              autoFocus
              autoComplete="off"
              spellCheck={false}
              type="password"
              placeholder="16 belgili kod"
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
              maxLength={16}
            />
          </label>
          <button className="primary" disabled={busy || !/^[a-f0-9]{16}$/i.test(code)}>
            <LockKeyhole /> Kirish
          </button>
        </form>
      ) : selected ? (
        <div className="review">
          <button onClick={back}>
            <ArrowLeft /> Arizalar
          </button>
          <div className="proofGrid">
            {image ? (
              <a href={image} download="kvitansiya.jpg">
                <img src={image} alt="Kvitansiya" />
                <small>To‘liq rasmni yuklab olish</small>
              </a>
            ) : (
              <p>Kvitansiya biriktirilmagan. Arizani rad eting.</p>
            )}
            <div className="reviewForm">
              <strong>
                {money(selected.amount)} so‘m · {names[selected.plan]} · {selected.months} oy
              </strong>
              <p>
                {selected.login && '@' + selected.login + ' · '}
                {date(selected.created)}
              </p>
              <code>{selected.ref}</code>
              <p>Bank ilovasida pul tushganini tekshiring. Chek rasmi o‘zi yetarli emas.</p>
              <label>
                Bankdagi tranzaksiya ID
                <input value={ref} onChange={(e) => write(e.target.value)} autoComplete="off" />
              </label>
              <label className="attest">
                <input type="checkbox" checked={checked} onChange={(e) => verify(e.target.checked)} />
                Summa, sana va to‘lovchini tekshirdim. Pul tushdi.
              </label>
              <button
                className="primary"
                disabled={busy || !image || !checked || !ref.trim() || reject}
                onClick={() => act('approve', selected)}
              >
                <Check />
                Tasdiqlash
              </button>
              <button
                className="outline"
                disabled={busy}
                onClick={() => (reject ? act('reject', selected) : confirmReject(true))}
              >
                <X />
                {reject ? 'Ha, rad etaman' : 'Rad etish'}
              </button>
              {reject && <button onClick={() => confirmReject(false)}>Bekor qilish</button>}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="ownerStats">
            <div>
              Kutilmoqda<b>{rows.filter((r) => r.status === 'pending').length}</b>
            </div>
            <div>
              Faol obunalar<b>{paid.filter((r) => r.expires > Date.now()).length}</b>
            </div>
            <div>
              Jami tushum<b>{money(paid.reduce((n, row) => n + row.amount, 0))} so‘m</b>
            </div>
          </div>
          <div className="ownerTabs">
            {Object.entries(labels).map(([k, v]) => (
              <button key={k} className={filter === k ? 'active' : ''} onClick={() => tab(k)}>
                {v}
              </button>
            ))}
            <button
              className={filter === 'settings' ? 'active' : ''}
              onClick={() => {
                tab('settings')
                mark(false)
              }}
            >
              Tariflar
            </button>
            <button aria-label="Yangilash" onClick={() => act('list')} disabled={busy}>
              <RefreshCw />
            </button>
          </div>
          {filter === 'settings' ? (
            <div className="rateEdit">
              <p>Oylik narx va kunlik xabar limiti</p>
              <div>
                <b>Tarif</b>
                <b>So‘m / oy</b>
                <b>Xabar / kun</b>
              </div>
              {levels.map((k) => (
                <div key={k}>
                  <strong>{names[k]}</strong>
                  {(['price', 'limit'] as const).map((field) => (
                    <input
                      key={field}
                      type="number"
                      aria-label={k + ' ' + field}
                      disabled={busy || (k === 'free' && field === 'price')}
                      min={0}
                      value={plans[k][field] || ''}
                      placeholder="0"
                      onChange={(e) => {
                        edit({ ...plans, [k]: { ...plans[k], [field]: Number(e.target.value) } })
                        mark(false)
                      }}
                    />
                  ))}
                </div>
              ))}
              <small>
                Yillik narx 20% chegirma bilan hisoblanadi. Yangi narx eski arizalarni o‘zgartirmaydi.
                Limitlar darhol yangilanadi.
              </small>
              {!offerSchema.safeParse(plans).success && (
                <small>Narx va limitlar har bir keyingi tarifda kattaroq bo‘lishi kerak.</small>
              )}
              <button
                className="primary"
                disabled={busy || !offerSchema.safeParse(plans).success}
                onClick={() => act('settings')}
              >
                <Check />
                {saved ? 'Saqlandi' : 'Saqlash'}
              </button>
            </div>
          ) : !list.length ? (
            <div className="noRows">
              <ReceiptText />
              Bu bo‘limda arizalar yo‘q
            </div>
          ) : (
            list.map((r) => (
              <button
                key={r.id}
                className="payRow"
                disabled={busy || filter !== 'pending'}
                onClick={() => act('proof', r)}
              >
                <ReceiptText />
                <span>
                  {r.login ? '@' + r.login + ' · ' : ''}
                  {r.ref}
                  <small>{date(r.created)}</small>
                </span>
                <b>
                  {money(r.amount)} so‘m
                  <small>
                    {names[r.plan]} · {r.months} oy
                  </small>
                </b>
                {r.status === 'pending' && <ChevronRight />}
              </button>
            ))
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
