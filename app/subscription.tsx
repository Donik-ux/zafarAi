import { useEffect, useState } from 'react'
import { UploadCloud, Check, Clock3, Copy, ArrowRight, ShieldCheck, Diamond } from 'lucide-react'
import { api } from '@/lib/api'
import { levels, initialOffers, money, priceFor, names, type Level, type Offers } from '@/lib/offers'
import { Crown, Zap, Leaf, ChevronLeft } from 'lucide-react'
import type { Lang } from '@/lib/lang'
export function Subscription({ lang, onChange }: { lang: Lang; onChange: () => void }) {
  const t = (uz: string, en: string, ru: string) => (lang === 'uz' ? uz : lang === 'ru' ? ru : en)
  const [chosen, pick] = useState<Level>('pro'),
    [months, period] = useState(1),
    [quote, lockPrice] = useState(0)
  const [state, set] = useState<{
    plans: Offers
    level: Level
    used: number
    limit: number | null
    unlimited: boolean
    plan?: Level
    amount?: number
    months?: number
    status: string
    enabled: boolean
    card?: string
    expires: number
    id: string
  }>()
  const [photo, attach] = useState(''),
    [fileError, showError] = useState('')
  const [ref, write] = useState(''),
    [error, warn] = useState(false),
    [busy, wait] = useState(false),
    [copied, copy] = useState(false)
  const plans = state?.plans ?? initialOffers
  async function update(action = 'status', plan = chosen) {
    wait(true)
    warn(false)
    try {
      const amount = action === 'submit' ? quote : priceFor(plans[plan].price, months)
      const r = await api(
        'transfer',
        action === 'status'
          ? { action }
          : { action, plan, months, amount, ...(action === 'submit' ? { ref, receipt: photo } : {}) },
      )
      if (action === 'details') {
        pick(plan)
        lockPrice(amount)
        showError('')
        copy(false)
      }
      if (action === 'submit') attach('')
      set(r)
      onChange()
    } catch (e) {
      if (e instanceof Error && e.message === 'PRICE') {
        showError(
          t(
            'Narx yangilandi. Tarifni qayta tanlang.',
            'Refresh the plan price.',
            'Выберите тариф заново.',
          ),
        )
        return
      }
      if (action === 'submit')
        showError(
          e instanceof Error && e.message === 'DUPLICATE'
            ? t('Chek allaqachon ishlatilgan.', 'Receipt already used.', 'Чек уже использован.')
            : t(
                'Chek va ID ni tekshiring. Qayta urinib ko‘ring.',
                'Check receipt and ID. Try again.',
                'Проверьте чек и ID.',
              ),
        )
      else warn(true)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void update()
  }, [])
  useEffect(() => {
    if (state?.status === 'pending') {
      const timer = setInterval(() => void update(), 12000)
      return () => clearInterval(timer)
    }
  }, [state?.status])
  const active = state?.status === 'approved',
    pending = state?.status === 'pending'
  if (!state) return <button onClick={() => update()}>{error ? 'Qayta urinish' : '…'}</button>
  const checkout = !!state.card
  const title = checkout ? chosen : (state.plan ?? state.level)
  const amount = checkout ? quote : (state.amount ?? 0)
  if ((!checkout && !pending && !active) || state.unlimited)
    return (
      <div className="offers">
        <h2>{t('Tariflar', 'Plans', 'Тарифы')}</h2>
        <p>
          {state.unlimited
            ? t(
                'Sizda Ultra · Cheksiz xabarlar',
                'Ultra · Unlimited messages',
                'Ultra · Безлимитные сообщения',
              )
            : t('Bugun ishlatildi', 'Used today', 'Сегодня использовано') +
              ' · ' +
              state.used +
              ' / ' +
              state.limit}
        </p>
        <div className="offerPeriod">
          {[1, 12].map((m) => (
            <button key={m} aria-pressed={months === m} onClick={() => period(m)} disabled={busy}>
              {m === 1 ? t('Oylik', 'Monthly', 'Месяц') : t('Yillik', 'Annual', 'Год') + ' −20%'}
            </button>
          ))}
        </div>
        {state.status === 'rejected' && (
          <p role="alert">
            {t(
              'To‘lov tasdiqlanmadi. Chekni tekshiring.',
              'Payment unconfirmed. Check receipt.',
              'Платёж не подтверждён.',
            )}
          </p>
        )}
        {levels.map((k, i) => {
          const Icon = [Leaf, Diamond, Crown, Zap][i]
          const desc = [
            t('2 model · Sayt yaratish', '2 models · Website builder', '2 модели · Сайты'),
            t(
              '4 model · Ilovalar va fayllar',
              '4 models · Apps and files',
              '4 модели · Приложения и файлы',
            ),
            t('Qwen 4B · Chuqur tahlil', 'Qwen 4B · Deep thinking', 'Qwen 4B · Глубокий анализ'),
            t(
              'Qwen 4B · Tahlil va qo‘shimcha tekshiruv',
              'Qwen 4B · Extra review',
              'Qwen 4B · Дополнительная проверка',
            ),
          ][i]
          return (
            <button
              key={k}
              className={'offerCard ' + k}
              disabled={busy || state.unlimited || !state.enabled || k === 'free'}
              onClick={() => update('details', k)}
            >
              <i>
                <Icon />
              </i>
              <span>
                <strong>{names[k]}</strong>
                <small>
                  {plans[k].limit} {t('xabar / kun', 'messages / day', 'сообщений в день')}
                </small>
                <small>{desc}</small>
              </span>
              <b>
                {k === 'free'
                  ? t('Bepul', 'Free', 'Бесплатно')
                  : money(priceFor(plans[k].price, months))}
                <small>
                  {state.level === k
                    ? t('Joriy tarif', 'Current', 'Ваш тариф')
                    : t('so‘m', 'UZS', 'сум')}
                </small>
              </b>
            </button>
          )
        })}
        <small>
          {t(
            'Barcha tariflarda sayt yaratish mumkin. To‘lov bir martalik.',
            'All plans include website creation. No auto-renewal.',
            'Создание сайтов во всех тарифах. Без автосписаний.',
          )}
        </small>
        {!state.enabled && <p>{t('To‘lov sozlanmagan', 'Payment unavailable', 'Оплата недоступна')}</p>}
        {(error || fileError) && (
          <button
            onClick={() => {
              showError('')
              update()
            }}
          >
            {fileError || 'Qayta urinish'}
          </button>
        )}
      </div>
    )
  return (
    <div className="membership">
      <div className="planArt">
        <span>
          <Diamond size={18} />
          VERTEX <b>{names[title].toUpperCase()}</b>
        </span>
        <div>
          {money(amount)}{' '}
          <small>
            {(checkout ? months : state.months) === 12
              ? t('so‘m / yil', 'UZS / year', 'сум / год')
              : t('so‘m / oy', 'UZS / month', 'сум / мес.')}
          </small>
        </div>
      </div>
      {active ? (
        <>
          <h2>{names[title] + ' · ' + t('Faol', 'Active', 'Активен')}</h2>
          <p>
            {t('Amal qilish muddati', 'Valid until', 'Действует до')} ·{' '}
            {new Date(state.expires).toLocaleString(lang)}
          </p>
        </>
      ) : pending ? (
        <>
          <h2>
            <Clock3 size={22} /> {t('Tekshiruvda', 'Under review', 'На проверке')}
          </h2>
          <p>
            {t(
              'Pul tushgani tasdiqlangach, Obuna akkauntingizda ochiladi. Qayta pul yubormang.',
              'Your plan activates on your account after the transfer is verified. Do not pay twice.',
              'После проверки Подписка активируется в вашем аккаунте. Не платите повторно.',
            )}
          </p>
          <small>№ {state.id}</small>
          <button className="outline" disabled={busy} onClick={() => update()}>
            {t('Holatni yangilash', 'Refresh status', 'Обновить')}
          </button>
        </>
      ) : state?.card ? (
        <>
          <button
            onClick={() => {
              attach('')
              write('')
              showError('')
              update()
            }}
          >
            <ChevronLeft />
            {t('Tariflar', 'Plans', 'Тарифы')}
          </button>
          <h2>{t('Kartaga o‘tkazma', 'Card transfer', 'Перевод на карту')}</h2>
          <div className="payNumber">
            <code>{state.card.replace(/(.{4})(?=.)/g, '$1 ')}</code>
            <button
              aria-label={t('Nusxalash', 'Copy', 'Копировать')}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(state.card!)
                  copy(true)
                } catch {
                  warn(true)
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
            </button>
          </div>
          <p>
            {t(
              'Bank ilovasida oluvchini tekshiring. Ko‘rsatilgan summani yuborgach, chekdagi tranzaksiya ID sini kiriting.',
              'Verify the recipient in your bank app. Transfer the displayed amount and enter the transaction ID.',
              'Проверьте получателя в банке. Переведите указанную сумму и укажите ID операции.',
            )}
          </p>
          <label>
            {t('Tranzaksiya ID', 'Transaction ID', 'ID операции')}
            <input
              value={ref}
              maxLength={36}
              autoComplete="off"
              onChange={(e) => write(e.target.value)}
              placeholder="AB12345678"
            />
          </label>
          <small>
            {t(
              'Karta raqami, PIN yoki SMS kodni kiritmang.',
              'Do not enter a card number, PIN or SMS code.',
              'Не вводите номер карты, PIN или код из СМС.',
            )}
          </small>
          <label className="uploadSlip">
            {photo ? <img src={photo} alt="Kvitansiya" /> : <UploadCloud />}
            <span>
              {photo
                ? t('Rasmni almashtirish', 'Replace receipt', 'Заменить чек')
                : t('Kvitansiyani yuklash', 'Upload receipt', 'Загрузить чек')}
              <small>JPG, PNG · 3 MB</small>
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                attach('')
                showError('')
                if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 3145728) {
                  showError(
                    t(
                      'JPG yoki PNG tanlang, 3 MB gacha.',
                      'Choose JPG or PNG up to 3 MB.',
                      'Выберите JPG или PNG до 3 МБ.',
                    ),
                  )
                  return
                }
                const reader = new FileReader()
                reader.onload = () => attach(String(reader.result))
                reader.readAsDataURL(file)
              }}
            />
          </label>
          <small>
            {t(
              'Chekda faqat summa, sana, ID va kerakli ismni qoldiring. Pul tushganini admin bankdan tekshiradi.',
              'Hide sensitive information. The owner checks the bank deposit.',
              'Скройте личные данные. Владелец проверит поступление в банке.',
            )}
          </small>
          {fileError && <p role="alert">{fileError}</p>}
          <button
            className="primary"
            disabled={
              busy ||
              !photo ||
              !/^[a-z0-9-]{6,36}$/i.test(ref) ||
              /^\d{16,19}$/.test(ref.replaceAll('-', ''))
            }
            onClick={() => update('submit')}
          >
            {t('To‘ladim · Tekshiruvga yuborish', 'Paid · Submit for review', 'Оплачено · На проверку')}
          </button>
        </>
      ) : null}
      {error && (
        <button onClick={() => update()}>
          {t('Xatolik. Qayta urinish', 'Error. Retry', 'Ошибка. Повторить')}
        </button>
      )}
      <small className="safePay">
        <ShieldCheck size={16} />
        {t(
          'Bir martalik to‘lov. Avtomatik yechilmaydi.',
          'One payment. No automatic renewal.',
          'Разовый платёж без автосписания.',
        )}
      </small>
    </div>
  )
}
