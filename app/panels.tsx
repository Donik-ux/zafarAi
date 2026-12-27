import { useEffect, useState } from 'react'
import {
  ChevronRight,
  Check,
  LoaderCircle,
  Settings,
  Wallet,
  User,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { codePolicy } from '@/lib/coding'
import { checkoutAmount, localOnly, type Config, type Account, tiers, type Tier } from '@/lib/shared'
import { type Lang, type T } from '@/lib/lang'
import { api } from '@/lib/api'
import { Logo } from './brand'
type Props = {
  panel: string
  open: (p: string) => void
  account?: Account
  cfg: Config
  t: T
  lang: Lang
  switchLang: (v: Lang) => void
  switchTheme: () => void
  dark: boolean
  load: () => Promise<void>
  alertError: (e: unknown) => void
  start: () => void
}
const titles: Record<string, string> = {
  login: 'Sign in',
  register: 'Create account',
  recover: 'Reset password',
  password: 'New password',
  settings: 'Settings',
  plans: 'Choose a plan',
  admin: 'Administration',
  billing: 'Billing',
  profile: 'Profile',
}
export default function Panels({
  panel,
  open,
  account: a,
  cfg,
  t,
  lang,
  switchLang,
  switchTheme,
  dark,
  load,
  alertError,
  start,
}: Props) {
  const [waiting, busy] = useState(false),
    [verify, notice] = useState(false),
    [interval, setIntervalValue] = useState<'monthly' | 'annual'>('monthly'),
    [tier, pick] = useState<Tier>(),
    [provider, pay] = useState<'stripe' | 'payme'>(cfg.stripe ? 'stripe' : 'payme'),
    [consent, agree] = useState(false)
  const [data, set] = useState<any>(),
    [page, flip] = useState(0),
    [config, configChange] = useState(() => structuredClone(cfg)),
    [tab, select] = useState('Revenue')
  const date = (x: string) => new Date(x).toLocaleDateString(lang),
    money = (n: number, c = 'usd') =>
      new Intl.NumberFormat(lang, { style: 'currency', currency: c }).format(n / 100)
  const amount = tier ? checkoutAmount(cfg, tier, interval, provider) : 0
  async function run(task: () => Promise<void>) {
    if (waiting) return
    busy(true)
    try {
      await task()
    } catch (e) {
      alertError(e)
    } finally {
      busy(false)
    }
  }
  const fetchPage = async () => set(await api(panel + '?page=' + page))
  useEffect(() => {
    if ((panel === 'billing' || panel === 'admin') && a) run(fetchPage)
  }, [page])
  async function billing(action: string) {
    await run(async () => {
      const result = await api('billing', { action, tier, provider, interval, consent, amount })
      if (result.url) location.assign(result.url)
      else {
        await load()
        await fetchPage()
      }
    })
  }
  const primary = (label: string, click?: () => void, disabled = false) => (
    <button
      className="primary"
      type={click ? 'button' : 'submit'}
      disabled={waiting || disabled}
      onClick={click}
    >
      {waiting ? <LoaderCircle className="spin" /> : t(label)}
    </button>
  )
  const navigate = (label: string, p: string, icon?: React.ReactNode) => (
    <button className="line" onClick={() => open(p)}>
      {icon}
      {t(label)}
      <ChevronRight className="ml-auto" />
    </button>
  )
  const pages = (more: boolean) => (
    <div className="row">
      {page > 0 && <button onClick={() => flip(page - 1)}>{t('Back')}</button>}
      {more && <button onClick={() => flip(page + 1)}>{t('Next')}</button>}
    </div>
  )
  const auth = ['login', 'register', 'recover', 'password', 'profile'].includes(panel)
  const b = a?.billing
  const edit = (obj: any, k: string, label: string, options?: string[]) => (
    <label key={k}>
      {t(label)}
      {options ? (
        <select
          value={obj[k]}
          onChange={(e) => {
            obj[k] = e.target.value
            configChange({ ...config })
          }}
        >
          {options.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      ) : typeof obj[k] === 'boolean' ? (
        <input
          type="checkbox"
          checked={obj[k]}
          onChange={(e) => {
            obj[k] = e.target.checked
            configChange({ ...config })
          }}
        />
      ) : (
        <input
          type={typeof obj[k] === 'number' ? 'number' : 'text'}
          step="any"
          value={obj[k]}
          onChange={(e) => {
            obj[k] = typeof obj[k] === 'number' ? Number(e.target.value) : e.target.value
            configChange({ ...config })
          }}
        />
      )}
    </label>
  )
  const s = data?.stats,
    rev: any[] = s?.revenue || []
  const fees = rev.reduce((n, r) => n + Number(r.fees), 0),
    refunds = rev.reduce((n, r) => n + Number(r.refunds), 0)
  const usd = rev.reduce(
    (n, r) =>
      n +
      (r.status === 'paid'
        ? (Number(r.amount) - Number(r.fees) - Number(r.refunds)) /
          (r.currency === 'usd' ? 1 : cfg.uzsPerDollar || Infinity)
        : 0),
    0,
  )
  return (
    <>
      {auth && <Logo size={42} />}
      <h2>{t(titles[panel] || 'Account')}</h2>
      {auth ? (
        verify ? (
          <p>{t('Check your email to continue.')}</p>
        ) : (
          <>
            {panel === 'login' && <p>{t('Sign in to save chats and access your workspace.')}</p>}
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                const fields = Object.fromEntries(new FormData(e.currentTarget))
                run(async () => {
                  const r = await api('account', { action: panel, ...fields })
                  if (r.verify || panel === 'recover') {
                    notice(true)
                    return
                  }
                  await load()
                  open('')
                })
              }}
            >
              {panel === 'profile' ? (
                <label>
                  {t('Name')}
                  <input name="name" defaultValue={a?.name} required maxLength={80} />
                </label>
              ) : (
                <>
                  {panel !== 'password' && (
                    <label>
                      {t('Email')}
                      <input name="email" type="email" autoComplete="email" required />
                    </label>
                  )}
                  {panel !== 'recover' && (
                    <label>
                      {t('Password')}
                      <input
                        name="password"
                        type="password"
                        required
                        minLength={8}
                        autoComplete={panel === 'login' ? 'current-password' : 'new-password'}
                      />
                    </label>
                  )}
                </>
              )}
              {primary(
                panel === 'recover' ? 'Send reset link' : panel === 'profile' ? 'Save' : titles[panel],
              )}
            </form>
            {['login', 'register'].includes(panel) && (
              <button
                className="outline"
                disabled={waiting}
                onClick={() =>
                  run(async () => {
                    location.assign((await api('account', { action: 'google' })).url)
                  })
                }
              >
                <strong>G</strong>
                {t('Continue with Google')}
              </button>
            )}
            <div className="between">
              {panel === 'login' ? (
                <>
                  <button onClick={() => open('recover')}>{t('Forgot password?')}</button>
                  <button onClick={() => open('register')}>{t('Create account')}</button>
                </>
              ) : (
                panel !== 'profile' && <button onClick={() => open('login')}>{t('Sign in')}</button>
              )}
            </div>
          </>
        )
      ) : panel === 'settings' ? (
        <>
          <div className="between">
            {t('Language')}
            <select value={lang} onChange={(e) => switchLang(e.target.value as Lang)}>
              <option value="en">English</option>
              <option value="ru">Русский</option>
              <option value="uz">O‘zbekcha</option>
            </select>
          </div>
          <div className="between">
            {t('Theme')}
            <button className="outline" onClick={switchTheme}>
              {t(dark ? 'Dark mode' : 'Light mode')}
            </button>
          </div>
          {localOnly ? (
            <div className="card">
              <strong>{a?.name}</strong>
              <small>@{a?.login}</small>
              <button
                className="line"
                onClick={() =>
                  run(async () => {
                    await api('account', { action: 'logout' })
                    localStorage.setItem('vertex.change', crypto.randomUUID())
                    location.replace('/')
                  })
                }
              >
                <LogOut />
                {t('Sign out')}
              </button>
            </div>
          ) : a ? (
            <>
              <div className="card">
                <strong>{a.name || a.email}</strong>
                <p>
                  {a.tier.toUpperCase()} · {a.email}
                </p>
                <progress value={a.used} max={cfg.plans[a.tier].messages} />
                <small>
                  {t('Messages used this month')} · {a.used} / {cfg.plans[a.tier].messages}
                </small>
              </div>
              {navigate('Profile', 'profile', <User />)}
              {(cfg.stripe || cfg.payme || a.billing) && navigate('Billing', 'billing', <Wallet />)}
              {a.admin && navigate('Administration', 'admin', <ShieldCheck />)}
              {a.support && <a href={'mailto:' + a.support}>{t('Priority support')}</a>}
              <button
                className="line"
                onClick={() =>
                  run(async () => {
                    await api('account', { action: 'logout' })
                    start()
                    await load()
                  })
                }
              >
                <LogOut />
                {t('Sign out')}
              </button>
            </>
          ) : (
            primary('Sign in', () => open('login'))
          )}
        </>
      ) : panel === 'plans' ? (
        <>
          {!tier ? (
            <>
              <div className="switch">
                {(['monthly', 'annual'] as const).map((v, i) => (
                  <button
                    key={v}
                    className={interval === v ? 'selected' : ''}
                    onClick={() => setIntervalValue(v)}
                  >
                    {t(i ? 'Annual' : 'Monthly')}
                  </button>
                ))}
              </div>
              <div className="plans">
                {tiers.map((p, i) => (
                  <div key={p} className={'card plan ' + p}>
                    <b>{p.toUpperCase()}</b>
                    <h3>
                      {cfg.payme && p === 'pro' && interval === 'monthly'
                        ? money(checkoutAmount(cfg, p, interval, 'payme'), 'uzs')
                        : '$' + cfg.plans[p][interval]}{' '}
                      <small>{t(interval === 'annual' ? 'per year' : 'per month')}</small>
                    </h3>
                    <p>
                      {cfg.plans[p].messages} {t('messages per month')}
                    </p>
                    <p>
                      {t(
                        [
                          'Basic chat',
                          'Advanced models, images, web search, file analysis and app builder',
                          'All Pro tools, team projects and priority support',
                        ][i],
                      )}
                    </p>
                    <p>
                      {t('Code output limit')} · {codePolicy(p, cfg).tokens.toLocaleString('en-US')}{' '}
                      {t('tokens')}
                    </p>
                    <div className="grow" />
                    {a?.tier === p || (!a && i === 0) ? (
                      <span className="row">
                        <Check />
                        {t('Current plan')}
                      </span>
                    ) : a && a.tier !== 'free' ? (
                      primary('Billing', () => open('billing'))
                    ) : (
                      primary('Subscribe', () => (a ? pick(p) : open('login')))
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  pick(undefined)
                  agree(false)
                }}
              >
                {t('Back')}
              </button>
              {cfg.stripe || cfg.payme ? (
                <>
                  <div className="switch">
                    {(['stripe', 'payme'] as const)
                      .filter((v) => cfg[v])
                      .map((v) => (
                        <button
                          className={provider === v ? 'selected' : ''}
                          key={v}
                          onClick={() => {
                            pay(v)
                            agree(false)
                          }}
                        >
                          {v === 'stripe' ? 'Stripe' : 'Payme'}
                        </button>
                      ))}
                  </div>
                  <h3>
                    {tier.toUpperCase()} · {money(amount, provider === 'stripe' ? 'usd' : 'uzs')}{' '}
                    {t(interval === 'annual' ? 'per year' : 'per month')}
                  </h3>
                  <label className="row">
                    <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />
                    {t(
                      provider === 'stripe'
                        ? 'I agree to automatic renewal until I cancel at the price and frequency shown above.'
                        : 'One payment only. No automatic renewal.',
                    )}
                  </label>
                  {primary('Continue to checkout', () => billing('checkout'), !consent)}
                </>
              ) : (
                <p>{t('Billing is unavailable. Check provider settings.')}</p>
              )}
            </>
          )}
        </>
      ) : panel === 'billing' ? (
        a ? (
          <>
            <h3>{a.tier.toUpperCase()}</h3>
            {b ? (
              <>
                <p>
                  {t(b.canceling ? 'Access until' : 'Next payment')} · {date(b.paid_until)}{' '}
                  {!b.canceling && money(b.amount, b.currency)}
                </p>
                {b.provider === 'stripe' &&
                  primary(b.canceling ? 'Resume renewal' : 'Turn off renewal', () =>
                    billing(b.canceling ? 'resume' : 'cancel'),
                  )}
              </>
            ) : (
              primary('Upgrade', () => open('plans'))
            )}
            {data?.portal && (
              <button className="outline" onClick={() => billing('portal')}>
                {t('Manage payment method')}
              </button>
            )}
            <h4>{t('Payment history')}</h4>
            {data?.payments?.map((r: any) => (
              <div className="between" key={r.id}>
                <span>
                  {date(r.created_at)} · {money(r.amount, r.currency)} · {t(r.status)}
                  {r.refunded > 0 ? ' · ' + t('refund') + ' ' + money(r.refunded, r.currency) : ''}
                </span>
                {r.receipt && (
                  <a href={r.receipt} target="_blank" rel="noreferrer">
                    {t('Invoice')}
                  </a>
                )}
              </div>
            ))}
            {pages(data?.payments?.length === 25)}
          </>
        ) : (
          primary('Sign in', () => open('login'))
        )
      ) : panel === 'admin' && a?.admin ? (
        <>
          <div className="switch tabs">
            {['Revenue', 'Users', 'Plans and limits', 'Models', 'Payments'].map((v) => (
              <button key={v} className={tab === v ? 'selected' : ''} onClick={() => select(v)}>
                {t(v)}
              </button>
            ))}
          </div>
          {tab === 'Revenue' && s ? (
            <>
              <div className="grid3">
                {Object.entries({
                  Users: s.users,
                  'Active subscriptions': s.active,
                  Cancellations: s.canceled,
                  MRR: money(s.mrr.usd || 0),
                  ARR: money(12 * (s.mrr.usd || 0)),
                  'AI costs': money(s.cost * 100),
                  'Stripe fees': money(fees),
                  Refunds: money(refunds),
                  'Net revenue': money(usd),
                  'Estimated profit': money(usd - s.cost * 100),
                }).map(([k, v]) => (
                  <div className="card" key={k}>
                    {t(k)}
                    <h3>{String(v)}</h3>
                  </div>
                ))}
              </div>
              {rev.map((r, i) => (
                <div className="between" key={i}>
                  {r.month} · {t(r.status)} × {r.count}
                  <strong>{money(r.amount, r.currency)}</strong>
                </div>
              ))}
            </>
          ) : tab === 'Users' ? (
            <>
              {data?.users?.map((u: any) => (
                <div key={u.id} className="between">
                  {u.email}
                  <button
                    className="outline"
                    disabled={u.id === a.id}
                    onClick={() =>
                      run(async () => {
                        await api('admin', { id: u.id, blocked: !u.blocked })
                        await fetchPage()
                      })
                    }
                  >
                    {t(u.blocked ? 'Unblock' : 'Block')}
                  </button>
                </div>
              ))}
              {pages(data?.users?.length === 50)}
            </>
          ) : tab === 'Plans and limits' ? (
            <>
              {tiers.map((p) => (
                <div className="card" key={p}>
                  <b>{p.toUpperCase()}</b>
                  <div className="grid3">
                    {['messages', 'budget', ...(p === 'free' ? [] : ['monthly', 'annual'])].map((k, i) =>
                      edit(config.plans[p], k, ['Messages', 'Budget ($)', 'Monthly', 'Annual'][i]),
                    )}
                  </div>
                </div>
              ))}
              <div className="grid3">
                {['perMinute', 'monthlyCap', 'maxTokens', 'buildTokens', 'businessTokens'].map((k, i) =>
                  edit(
                    config,
                    k,
                    [
                      'Requests/min',
                      'Global monthly cap ($)',
                      'Output tokens',
                      'Builder tokens',
                      'Business · ' + t('Builder tokens'),
                    ][i],
                  ),
                )}
              </div>
            </>
          ) : tab === 'Models' ? (
            <>
              {config.models.map((m, i) => (
                <div className="card grid3" key={i}>
                  {edit(m, 'provider', 'Provider', ['OpenAI', 'Google', 'Anthropic'])}
                  {edit(m, 'id', 'ID')}
                  {edit(m, 'name', 'Name')}
                  {edit(m, 'tier', 'Minimum plan', [...tiers])}
                  {edit(m, 'input', 'Input $/M')}
                  {edit(m, 'output', 'Output $/M')}
                  {edit(m, 'enabled', 'Enabled')}
                </div>
              ))}
              <button
                className="outline"
                onClick={() =>
                  configChange({
                    ...config,
                    models: [
                      ...config.models,
                      { ...config.models[0], id: '', name: '', enabled: false },
                    ],
                  })
                }
              >
                {t('Add model')}
              </button>
              <div className="grid3">
                {edit(config, 'imageModel', 'Image model')}
                {edit(config, 'imageCost', 'Image cost ($)')}
                {edit(config, 'searchCost', 'Search cost ($)')}
              </div>
            </>
          ) : tab === 'Payments' ? (
            <div className="grid3">
              {edit(config, 'stripe', 'Stripe')}
              {edit(config, 'payme', 'Payme')}
              {edit(config, 'uzsPerDollar', 'UZS / USD')}
            </div>
          ) : null}
          {!['Revenue', 'Users'].includes(tab) &&
            primary('Save changes', () =>
              run(async () => {
                await api('admin', { config })
                await load()
                open('settings')
              }),
            )}
        </>
      ) : null}
    </>
  )
}
