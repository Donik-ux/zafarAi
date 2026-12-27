import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound, LoaderCircle } from 'lucide-react'
import { Logo } from './brand'
import { api } from '@/lib/api'
import type { Lang } from '@/lib/lang'
export default function Access({ lang, switchLang }: { lang: Lang; switchLang: (v: Lang) => void }) {
  const [signup, mode] = useState(false),
    [visible, show] = useState(false),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const t = (uz: string, en: string, ru: string) => (lang === 'uz' ? uz : lang === 'ru' ? ru : en)
  const login = t('Kirish', 'Sign in', 'Войти'),
    register = t('Akkaunt yaratish', 'Create account', 'Создать аккаунт')
  return (
    <main className="access">
      <section>
        <div className="accessTop">
          <b>
            <Logo size={30} />
            VERTEX.AI
          </b>
          <select aria-label="Til" value={lang} onChange={(e) => switchLang(e.target.value as Lang)}>
            <option value="uz">UZ</option>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
        </div>
        <h1>{signup ? register : t('Xush kelibsiz', 'Welcome back', 'С возвращением')}</h1>
        <p>
          {t(
            'Chatlar, loyihalar va Pro obunangiz bir joyda.',
            'Your chats, projects and Pro subscription in one place.',
            'Ваши чаты, проекты и подписка Pro в одном месте.',
          )}
        </p>
        <div className="accessModes">
          {[login, register].map((label, i) => (
            <button
              key={i}
              aria-pressed={signup === !!i}
              disabled={busy}
              onClick={() => {
                mode(!!i)
                warn('')
                show(false)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <form
          key={String(signup)}
          onSubmit={async (e) => {
            e.preventDefault()
            const data = Object.fromEntries(new FormData(e.currentTarget))
            if (signup && data.password !== data.repeat) {
              warn(t('Parollar mos emas.', 'Passwords do not match.', 'Пароли не совпадают.'))
              return
            }
            wait(true)
            warn('')
            try {
              await api('account', {
                action: signup ? 'register' : 'login',
                login: data.login,
                password: data.password,
                name: data.name,
              })
              localStorage.setItem('vertex.change', crypto.randomUUID())
              location.replace('/')
            } catch (e) {
              const code = e instanceof Error ? e.message : ''
              warn(
                code === 'TAKEN'
                  ? t(
                      'Bu login band. Boshqasini tanlang.',
                      'Username already taken.',
                      'Этот логин занят.',
                    )
                  : code === 'RATE'
                    ? t(
                        '5 daqiqadan keyin urinib ko‘ring.',
                        'Try again in 5 minutes.',
                        'Попробуйте через 5 минут.',
                      )
                    : code === 'AUTH'
                      ? t(
                          'Login yoki parol noto‘g‘ri.',
                          'Incorrect username or password.',
                          'Неверный логин или пароль.',
                        )
                      : t(
                          'Ma’lumotlarni tekshirib, qayta urinib ko‘ring.',
                          'Check the fields and try again.',
                          'Проверьте данные и повторите попытку.',
                        ),
              )
              wait(false)
            }
          }}
        >
          {signup && (
            <label>
              {t('Ismingiz', 'Name', 'Имя')}
              <input name="name" autoComplete="name" maxLength={55} required />
            </label>
          )}
          <label>
            {t('Login', 'Username', 'Логин')}
            <span>
              <UserRound />
              <input
                name="login"
                required
                pattern="[a-zA-Z0-9_]{3,32}"
                autoComplete="username"
                placeholder="aziz_01"
                maxLength={32}
              />
            </span>
            {signup && (
              <small>
                {t(
                  '3–32 belgi. Lotin harflari, raqam yoki _',
                  '3–32 letters, numbers or _',
                  '3–32 латинских буквы, цифры или _',
                )}
              </small>
            )}
          </label>
          <label>
            {t('Parol', 'Password', 'Пароль')}
            <span>
              <LockKeyhole />
              <input
                name="password"
                type={visible ? 'text' : 'password'}
                minLength={8}
                maxLength={128}
                required
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={t('Kamida 8 belgi', 'At least 8 characters', 'Минимум 8 символов')}
              />
              <button
                type="button"
                aria-label={t('Parolni ko‘rsatish', 'Show password', 'Показать пароль')}
                aria-pressed={visible}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
          {signup && (
            <label>
              {t('Parolni takrorlang', 'Confirm password', 'Повторите пароль')}
              <input
                name="repeat"
                type={visible ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {signup ? register : login}
            {busy ? <LoaderCircle className="spin" /> : <ArrowRight />}
          </button>
        </form>
        <small>
          {t(
            'Akkaunt shu Mac’dagi VERTEX.AI serverida saqlanadi.',
            'Accounts are stored on this Mac’s VERTEX.AI server.',
            'Аккаунты хранятся на сервере VERTEX.AI этого Mac.',
          )}
        </small>
      </section>
    </main>
  )
}
