'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowUp,
  ShieldCheck,
  Zap,
  Brain,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  CodeXml,
  Folder,
  FolderPlus,
  Globe,
  Image as Picture,
  Menu,
  Mic,
  PanelLeft,
  Paperclip,
  Plus,
  Search,
  Settings,
  Square,
  X,
  Sun,
  Moon,
  FileText,
  Smartphone,
  Ellipsis,
  Pencil,
  Trash2,
  FolderInput,
  UserRound,
  Layers3,
  LayoutTemplate,
  Diamond,
  SquarePen,
  LoaderCircle,
  LockKeyhole,
  History,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Logo, Wave } from './brand'
import {
  type Account,
  type Chat,
  type Config,
  type Message,
  type Project,
  type Files,
  type Mode,
  initialConfig as defaults,
  freeOnly,
  localOnly,
  canUse,
} from '@/lib/shared'
import { translator, type Lang, explain } from '@/lib/lang'
import { api, bindAccount, accountHeaders } from '@/lib/api'
import Access from './access'
import { codingTask, codingModel } from '@/lib/coding'
import { names as planNames } from '@/lib/offers'
import Owner from './owner'
import { Subscription } from './subscription'
import Panels from './panels'
const Editor = dynamic(() => import('./editor'), { ssr: false }),
  Answer = dynamic(() => import('./answer'))
const names: Record<Mode, string> = {
  chat: 'New chat',
  web: 'Web search',
  website: 'Build a website',
  mobile: 'Build an app',
  file: 'Analyze a file',
  image: 'Create image',
  code: 'Write code',
}
const icons = {
  chat: SquarePen,
  web: Globe,
  website: LayoutTemplate,
  mobile: Smartphone,
  file: FileText,
  image: Picture,
  code: CodeXml,
}
const hints = {
  chat: 'Ask anything…',
  web: 'Search the web…',
  website: 'Describe your website…',
  mobile: 'Describe your app…',
  file: 'Ask about this file…',
  image: 'Describe an image…',
  code: 'What would you like to code?',
}
export default function Home() {
  const [lang, language] = useState<Lang>('en'),
    [dark, theme] = useState(false),
    [collapsed, collapse] = useState(false),
    [mobile, drawer] = useState(false)
  const [account, setAccount] = useState<Account>(),
    [cfg, setCfg] = useState<Config>(defaults),
    [configured, ready] = useState<boolean>()
  const [more, setMore] = useState(false),
    scrollLock = useRef(false)
  const [chats, setChats] = useState<Chat[]>([]),
    [projects, setProjects] = useState<Project[]>([]),
    [project, setProject] = useState<string | null>(null),
    [id, setId] = useState<string | null>(null),
    [messages, setMessages] = useState<Message[]>([])
  const [available, setAvailable] = useState<string[]>()
  const level = account?.level ?? 'free'
  const pro = level !== 'free'
  const locked = (id: string) => localOnly && !pro && (id.includes('4b') || id.includes('coder'))
  async function syncPlan() {
    const r = await api('account')
    setAccount(r.account)
  }
  useEffect(() => {
    if (!localOnly) return
    const sync = (event: StorageEvent) => {
      if (event.key === 'vertex.change') location.replace('/')
    }
    const validate = async () => {
      if (document.hidden) return
      try {
        const current = await api('account')
        if (current.account?.id !== account?.id) location.replace('/')
        else setAccount(current.account)
      } catch {}
    }
    const timer = window.setInterval(validate, 60000)
    window.addEventListener('storage', sync)
    document.addEventListener('visibilitychange', validate)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', sync)
      document.removeEventListener('visibilitychange', validate)
    }
  }, [account?.id])
  const [manualModel, setManualModel] = useState(false)
  const [model, setModel] = useState(defaults.models[0].id),
    [mode, setMode] = useState<Mode>('chat'),
    [draft, write] = useState(''),
    [upload, attach] = useState<{ name: string; data: string }>(),
    [listening, listen] = useState(false)
  const [teamProject, teamPick] = useState('')
  const [panel, show] = useState(''),
    [menu, popup] = useState(''),
    [error, warn] = useState(''),
    [busy, working] = useState(false),
    [progress, report] = useState(0),
    [query, search] = useState(''),
    [selected, select] = useState<Chat>(),
    [files, edit] = useState<Files>(),
    [studio, display] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null),
    pick = useRef<HTMLInputElement>(null),
    log = useRef<HTMLDivElement>(null),
    abort = useRef<AbortController | null>(null),
    speech = useRef<any>(null),
    dialog = useRef<HTMLDialogElement>(null),
    generation = useRef(0)
  const t = translator(lang),
    autoCode = !manualModel && (codingTask(mode, draft) || mode === 'website' || mode === 'mobile'),
    current =
      (localOnly && !pro && (autoCode || locked(model)) && cfg.models[0]) ||
      (localOnly && pro && !manualModel && cfg.models.find((m) => m.id.includes('4b'))) ||
      (localOnly &&
        upload?.data.startsWith('data:image/') &&
        !model.startsWith('qwen3.5:') &&
        cfg.models.find((m) => m.id.startsWith('qwen3.5:4b'))) ||
      (autoCode && codingModel(cfg, account?.tier ?? 'free', model, available)) ||
      cfg.models.find((x) => x.id === model) ||
      cfg.models[0],
    folder = projects.find((p) => p.id === project),
    active = chats.find((c) => c.id === id),
    readonly = !!active && active.owner_id !== account?.id
  const alertError = (e: unknown) => warn(e instanceof Error ? e.message : 'SERVICE')
  async function refresh() {
    const r = await api('workspace')
    setChats(r.chats)
    setProjects(r.projects)
  }
  async function load() {
    try {
      const r = await api('account')
      if (localOnly) {
        bindAccount(r.account?.id || '')
      }
      setAccount(r.account)
      setCfg(r.config)
      setAvailable(r.availableModels)
      ready(r.configured)
      setModel((old) =>
        r.config.models.some((m: Config['models'][number]) => m.id === old && m.enabled)
          ? old
          : r.config.models.find((m: Config['models'][number]) => m.enabled).id,
      )
      if (r.account) await refresh()
      else {
        setChats([])
        setProjects([])
      }
    } catch (e) {
      alertError(e)
    }
  }
  function open(s: string) {
    popup('')
    drawer(false)
    warn('')
    search('')
    show(s)
  }
  function start(p: string | null = null) {
    generation.current++
    abort.current?.abort()
    working(false)
    speech.current?.stop()
    open('')
    setId(null)
    setProject(p)
    setManualModel(false)
    setModel(cfg.models.find((m) => m.enabled)?.id ?? model)
    setMode('chat')
    write('')
    setMessages([])
    setMore(false)
    attach(undefined)
    display(false)
    edit(undefined)
    setTimeout(() => box.current?.focus(), 50)
  }
  useEffect(() => {
    language((localStorage.getItem('vertex.lang') as Lang) || (localOnly ? 'uz' : 'en'))
    theme(document.documentElement.dataset.theme === 'dark')
    collapse(localStorage.getItem('vertex.collapsed') === '1')
    const q = new URLSearchParams(location.search)
    if (!localOnly && q.has('reset')) show('password')
    if (!localOnly && q.has('billing')) show('billing')
    if (q.has('authError')) warn('AUTH')
    if (q.size) history.replaceState(null, '', '/')
    load()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        popup('')
        drawer(false)
      }
      if (e.metaKey || e.ctrlKey) {
        if (e.key.toLowerCase() === 'k') {
          e.preventDefault()
          open('search')
        }
        if (e.shiftKey && e.key.toLowerCase() === 'o') {
          e.preventDefault()
          start()
        }
      }
    }
    const outside = (e: PointerEvent) => {
      if (!(e.target as Element).closest('[data-menu]')) popup('')
    }
    window.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', outside)
    }
  }, [])
  useEffect(() => {
    if (panel) dialog.current?.showModal()
    else dialog.current?.close()
  }, [panel])
  useEffect(() => {
    const el = box.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = Math.min(el.scrollHeight, 175) + 'px'
    }
  }, [draft, messages.length])
  useEffect(() => {
    if (log.current && !scrollLock.current) log.current.scrollTop = log.current.scrollHeight
    scrollLock.current = false
  }, [messages, progress])
  function switchTheme() {
    const x = dark ? 'light' : 'dark'
    theme(!dark)
    document.documentElement.dataset.theme = x
    localStorage.setItem('vertex.theme', x)
  }
  function switchLang(v: Lang) {
    language(v)
    document.documentElement.lang = v
    localStorage.setItem('vertex.lang', v)
  }
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  function toggle() {
    if (matchMedia('(max-width: 760px)').matches) drawer(!mobile)
    else {
      collapse(!collapsed)
      localStorage.setItem('vertex.collapsed', collapsed ? '0' : '1')
    }
  }
  async function visit(c: Chat) {
    start(c.project_id)
    const n = generation.current
    try {
      const r = await api('workspace?id=' + c.id)
      if (n !== generation.current) return
      setId(c.id)
      setMode(freeOnly && ['image', 'web'].includes(c.mode) ? 'chat' : c.mode)
      setMessages(r.messages)
      setMore(r.more)
      edit(r.messages.findLast((m: Message) => m.files)?.files)
    } catch (e) {
      alertError(e)
    }
  }
  async function earlier() {
    try {
      const n = generation.current
      const r = await api('workspace?id=' + id + '&before=' + messages[0].id)
      if (n !== generation.current) return
      scrollLock.current = true
      setMore(r.more)
      setMessages((prev) => [...r.messages, ...prev])
    } catch (e) {
      alertError(e)
    }
  }
  async function action(action: string, extra: object = {}) {
    try {
      const result = await api('workspace', { action, id: selected?.id, ...extra })
      if (action === 'delete' && selected?.id === id) start()
      if (action === 'project') start(result.id)
      if (action === 'move' && selected?.id === id) setProject((extra as any).project)
      await refresh()
      open('')
    } catch (e) {
      alertError(e)
    }
  }
  function choose(m: Mode) {
    if (localOnly && !pro && ['mobile', 'file'].includes(m)) {
      open('subscription')
      return
    }
    popup('')
    warn('')
    setMode(m)
    if (m === 'image') attach(undefined)
    if (m === 'file') pick.current?.click()
    if (m === 'web' && current.provider !== 'OpenAI') {
      const o = cfg.models.find((x) => x.enabled && x.provider === 'OpenAI')
      if (o) setModel(o.id)
    }
    box.current?.focus()
  }
  function fileChosen(file?: File) {
    if (!file) return
    if (localOnly && !pro) {
      open('subscription')
      return
    }
    if (file.size > 3145728 || !file.size || (file.type.startsWith('text/') && file.size > 100000)) {
      warn('FILE')
      return
    }
    const r = new FileReader()
    r.onload = () => {
      attach({
        name: file.name,
        data: String(r.result).replace(/^[^;]*;/, (mime) =>
          /\.(?:[cm]?js|jsx|tsx?|css|html|py|java|go|rs|cpp|c|sql|php)$/i.test(file.name) ||
          mime === 'data:;'
            ? 'data:text/plain;'
            : mime,
        ),
      })
      if (mode === 'image') setMode('chat')
      warn('')
    }
    r.readAsDataURL(file)
  }
  function record() {
    if (listening) {
      speech.current?.stop()
      return
    }
    const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!Rec) {
      warn('MIC')
      return
    }
    try {
      const r = (speech.current = new Rec())
      r.lang = { en: 'en-US', ru: 'ru-RU', uz: 'uz-UZ' }[lang]
      r.onresult = (e: any) => write((v) => (v + ' ' + e.results[0][0].transcript).trim())
      r.onerror = () => warn('MIC')
      r.onend = () => listen(false)
      r.start()
      listen(true)
    } catch {
      warn('MIC')
    }
  }
  async function send() {
    const text = draft.trim()
    if (!text) {
      box.current?.focus()
      return
    }
    if (busy) return
    if (configured === false) {
      warn('MISSING:SUPABASE_URL · SUPABASE_ANON_KEY · SUPABASE_SERVICE_ROLE_KEY')
      return
    }
    if (!localOnly && !account) {
      open('login')
      return
    }
    if (localOnly && !pro && (mode === 'mobile' || mode === 'file' || upload)) {
      open('subscription')
      return
    }
    if (!canUse(account?.tier ?? 'free', current.tier, mode, !!upload)) {
      open('plans')
      warn('UPGRADE')
      return
    }
    if (mode === 'file' && !upload && !id) {
      pick.current?.click()
      return
    }
    if (mode === 'chat' && codingTask(mode, text)) setMode('code')
    const n = ++generation.current,
      controller = (abort.current = new AbortController())
    working(true)
    warn('')
    report(0)
    popup('')
    const next: Message[] = [...messages, { role: 'user', text, attachment: upload?.name }]
    let accepted = false,
      done = false,
      answer = ''
    try {
      let localId = id
      const r = await fetch(localOnly ? '/api/local' : '/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localOnly ? { 'x-vertex-local': '1', ...accountHeaders() } : {}),
        },
        body: JSON.stringify({
          text,
          id,
          project,
          mode: codingTask(mode, text) ? 'code' : mode,
          model: current.id,
          ...(localOnly
            ? {
                lang,
                history: messages.slice(-10).map(({ role, text }) => ({
                  role,
                  text: text.length > 12000 ? text.slice(0, 6000) + '\n…\n' + text.slice(-5900) : text,
                })),
              }
            : {}),
          file: upload,
          files: ['mobile', 'website'].includes(mode) ? files : undefined,
        }),
        signal: controller.signal,
      })
      if (localOnly && r.status === 401) location.replace('/')
      if (!r.ok) throw Error((await r.json()).error)
      const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      while (true) {
        const chunk = await reader.read()
        if (chunk.done) break
        buffer += chunk.value
        const lines = buffer.split('\n')
        buffer = lines.pop()!
        for (const line of lines) {
          if (n !== generation.current) return
          const item = JSON.parse(line)
          if (item.error) throw Error(item.error)
          if (item.id) {
            accepted = true
            localId = item.id
            setId(item.id)
            write('')
            attach(undefined)
            setMessages(next)
          }
          if (item.progress) report(item.progress)
          if (item.delta) {
            answer += item.delta
            setMessages([...next, { role: 'assistant', text: answer }])
          }
          if (item.done) {
            done = true
            setMessages([
              ...next,
              { role: 'assistant', text: item.text, files: item.files, image: item.image },
            ])
            if (localOnly && localId) {
              try {
                await api('workspace', {
                  action: 'turn',
                  id: localId,
                  project,
                  mode: codingTask(mode, text) ? 'code' : mode,
                  input: next[next.length - 1],
                  reply: { role: 'assistant', text: item.text, files: item.files },
                })
              } catch {
                warn('STORAGE')
              }
            }
            if (item.files) {
              edit(item.files)
              display(true)
            }
          }
        }
      }
      if (!done) throw Error('PROVIDER')
    } catch (e) {
      if (n === generation.current) {
        if (accepted) {
          setMessages(next)
          write(text)
        }
        if (!controller.signal.aborted) alertError(e)
      }
    } finally {
      if (n === generation.current) {
        working(false)
        if (accepted) {
          if (localOnly) Promise.all([refresh(), syncPlan()]).catch(alertError)
          else load()
        }
      }
    }
  }
  const btn = (title: string, icon: ReactNode, onClick: () => void, cls = 'ico') => (
    <button title={t(title)} aria-label={t(title)} className={cls} onClick={onClick}>
      {icon}
    </button>
  )
  const presets: Mode[] = freeOnly
    ? ['website', 'mobile', 'code', 'file']
    : ['image', 'website', 'code', 'file']
  function tool(m: Mode) {
    const Icon = icons[m]
    return (
      <button
        key={m}
        className={mode === m ? 'active' : ''}
        onClick={() => choose(mode === m ? 'chat' : m)}
      >
        <Icon />
        {t(names[m])}
      </button>
    )
  }
  const row = (c: Chat) => (
    <div key={c.id} className={'chatRow ' + (id === c.id ? 'active' : '')}>
      <button onClick={() => visit(c)}>{c.title}</button>
      {c.owner_id === account?.id &&
        btn('More', <Ellipsis />, () => {
          select(c)
          open('more')
        })}
    </div>
  )
  const problem = error && (
    <div role="alert" className="problem">
      <span>{explain(t, error)}</span>
      {btn('Close', <X />, () => warn(''))}
    </div>
  )
  const filtered = chats.filter(
    (c) => (panel !== 'saved' || c.saved) && c.title.toLowerCase().includes(query.toLowerCase()),
  )
  if (localOnly && !account)
    return configured === undefined ? (
      <main className="access">
        <button onClick={() => location.reload()}>{error ? 'Qayta urinish' : <Logo size={54} />}</button>
      </main>
    ) : (
      <Access lang={lang} switchLang={switchLang} />
    )
  return (
    <main
      className={
        'shell ' +
        (collapsed ? 'collapsed ' : '') +
        (mobile ? 'drawer ' : '') +
        (studio ? 'editing' : '')
      }
    >
      {mobile && <button className="veil" aria-label={t('Close')} onClick={() => drawer(false)} />}
      <aside>
        <div className="sideInner">
          <div className="wordmark">
            <button onClick={() => start()}>
              <Logo size={34} />
              <span>
                VERTEX<span>.AI</span>
              </span>
            </button>
            {btn('Toggle sidebar', <PanelLeft />, toggle)}
          </div>
          <button className="new primary" onClick={() => start()}>
            <Plus />
            {t('New chat')}
            <kbd>⇧ ⌘ O</kbd>
          </button>
          <nav>
            <button onClick={() => open('search')}>
              <Search />
              {t('Search chats')}
              <kbd>⌘ K</kbd>
            </button>
            <button onClick={() => open('projects')}>
              <Folder />
              {t('Projects')}
            </button>
            <button onClick={() => open('saved')}>
              <Bookmark />
              {t('Saved')}
            </button>
          </nav>
          <section className="recent">
            <div className="recentLabel">{t('Recent chats')}</div>
            {chats.length ? (
              chats.map(row)
            ) : (
              <div className="emptyRecent">
                <History />
                {t('Your chats will appear here')}
              </div>
            )}
          </section>
          {localOnly && (
            <button className="ownerEntry" onClick={() => open('owner')}>
              <ShieldCheck />
              Admin panel
              <ChevronRight />
            </button>
          )}
          <div className="profile">
            <button onClick={() => open(localOnly || account ? 'settings' : 'login')}>
              <span className="avatar">
                {account ? (account.name || account.email)[0].toUpperCase() : <UserRound />}
              </span>
              <span>
                <strong>{account?.name || account?.email || t('Sign in')}</strong>
                <small>
                  {localOnly
                    ? account?.unlimited
                      ? 'Ultra · ∞'
                      : planNames[level] + ' · ' + account?.used + ' / ' + account?.limit
                    : !localOnly && account?.tier && account.tier !== 'free'
                      ? account.tier.toUpperCase()
                      : t('Free plan')}
                </small>
              </span>
            </button>
            {btn('Settings', <Settings />, () => open('settings'))}
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <div className="row">
            {btn('Toggle sidebar', <PanelLeft />, toggle, 'ico toggleDesk')}
            {btn('Toggle sidebar', <Menu />, toggle, 'ico toggleMobile')}
            <div data-menu className="relative">
              <button className="model" onClick={() => popup(menu === 'models' ? '' : 'models')}>
                <Layers3 />
                {current.name}
                <ChevronDown />
              </button>
              {menu === 'models' && (
                <div className="pop models">
                  <small>{t('Select a model')}</small>
                  {cfg.models
                    .filter((m) => m.enabled)
                    .map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          popup('')
                          if (locked(m.id)) open('subscription')
                          else if (account && !canUse(account.tier, m.tier, 'chat')) open('plans')
                          else {
                            setManualModel(true)
                            setModel(m.id)
                          }
                        }}
                      >
                        {localOnly && (
                          <i className="modelBadge">
                            {m.id.includes('coder') ? (
                              <CodeXml />
                            ) : m.id.startsWith('llama') ? (
                              <Zap />
                            ) : m.id.includes('4b') ? (
                              <Brain />
                            ) : (
                              <Layers3 />
                            )}
                          </i>
                        )}
                        <span>
                          {m.name}
                          <small>
                            {localOnly
                              ? m.id.includes('coder')
                                ? t('Code · 1.5B')
                                : m.id.startsWith('llama')
                                  ? t('Fast · 1B')
                                  : m.id.includes('4b')
                                    ? t('Code · Vision')
                                    : t('Chat · Vision')
                              : m.provider}
                          </small>
                        </span>
                        {m.id === current.id ? (
                          <Check />
                        ) : locked(m.id) || !canUse(account?.tier || 'free', m.tier, 'chat') ? (
                          <LockKeyhole />
                        ) : null}
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
          <div className="row topActions">
            {files && !studio && btn('Open editor', <CodeXml />, () => display(true))}
            {localOnly ? (
              <button className="upgrade proLink" onClick={() => open('subscription')}>
                <Diamond />
                {account?.unlimited
                  ? 'Ultra ∞'
                  : pro
                    ? planNames[level]
                    : lang === 'uz'
                      ? 'Tariflar'
                      : lang === 'ru'
                        ? 'Тарифы'
                        : 'Plans'}
              </button>
            ) : freeOnly ? (
              <button className="upgrade" onClick={() => open('settings')}>
                {localOnly ? 'Ollama' : t('Free plan')}
              </button>
            ) : (
              <button
                className="upgrade"
                onClick={() => open(account?.tier && account.tier !== 'free' ? 'billing' : 'plans')}
              >
                <Diamond />
                {account && account.tier !== 'free' ? account.tier.toUpperCase() : t('Upgrade')}
              </button>
            )}
            {btn(dark ? 'Light mode' : 'Dark mode', dark ? <Sun /> : <Moon />, switchTheme)}
          </div>
        </header>
        {folder && (
          <div className="breadcrumb">
            <button onClick={() => open('projects')}>
              <Folder />
              {folder.name}
            </button>
            {btn('Close', <X />, () => start())}
          </div>
        )}
        <div className={'conversation ' + (!messages.length ? 'welcome' : '')}>
          {messages.length ? (
            <div ref={log} className="scroll">
              <div className="thread">
                {more && (
                  <button className="outline" disabled={busy} onClick={earlier}>
                    {t('Earlier messages')}
                  </button>
                )}
                {messages.map((m, i) => (
                  <Answer
                    key={i}
                    m={m}
                    t={t}
                    open={(v) => {
                      edit(v)
                      display(true)
                    }}
                  />
                ))}
                {busy && messages.at(-1)?.role !== 'assistant' && (
                  <div className="loading">
                    <LoaderCircle className="spin" />
                    {progress > 0 && t('Generating files…') + ' ' + progress}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="intro">
              <Wave />
              <motion.h1
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                {t('Intelligence without')} <em>{t('limits.')}</em>
              </motion.h1>
            </div>
          )}
          <div className="composerArea">
            {!panel && problem}
            {readonly ? (
              <p className="muted center">{t('Shared project')}</p>
            ) : (
              <div
                className="composer"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  fileChosen(e.dataTransfer.files[0])
                }}
              >
                {upload && (
                  <div className="filePill">
                    <Paperclip />
                    {upload.name}
                    {btn('Remove', <X />, () => attach(undefined))}
                  </div>
                )}
                <textarea
                  aria-label={t('Ask anything…')}
                  ref={box}
                  rows={1}
                  value={draft}
                  placeholder={t(
                    files && ['mobile', 'website'].includes(mode)
                      ? 'Describe your changes…'
                      : hints[mode],
                  )}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing &&
                      !matchMedia('(pointer:coarse)').matches
                    ) {
                      e.preventDefault()
                      send()
                    }
                  }}
                />
                <div className="row controls">
                  <input
                    ref={pick}
                    hidden
                    type="file"
                    accept=".pdf,.png,.jpeg,.jpg,.webp,.txt,.md,.csv,.json,.js,.mjs,.jsx,.ts,.tsx,.css,.html,.py,.java,.go,.rs,.cpp,.c,.sql,.php"
                    onChange={(e) => {
                      fileChosen(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                  <div className="relative" data-menu>
                    {btn('Tools', <Plus />, () => popup(menu === 'tools' ? '' : 'tools'), 'ico add')}
                    <AnimatePresence>
                      {menu === 'tools' && (
                        <motion.div
                          className="pop tools"
                          initial={{ opacity: 0, y: 7 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                        >
                          <button
                            onClick={() => {
                              popup('')
                              pick.current?.click()
                            }}
                          >
                            <Paperclip />
                            {t('Attach file')}
                          </button>
                          {(['image', 'website', 'mobile', 'code', 'file'] as Mode[])
                            .filter((m) => !freeOnly || m !== 'image')
                            .map(tool)}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  {freeOnly && mode === 'chat' ? (
                    <button
                      className="web"
                      onClick={() => (localOnly && !pro ? open('subscription') : pick.current?.click())}
                    >
                      <Paperclip />
                      {t('Attach file')}
                    </button>
                  ) : mode === 'chat' || mode === 'web' ? (
                    <button
                      className={'web ' + (mode === 'web' ? 'active' : '')}
                      onClick={() => choose(mode === 'web' ? 'chat' : 'web')}
                    >
                      <Globe />
                      {t('Search')}
                    </button>
                  ) : (
                    <button className="web active" onClick={() => choose('chat')}>
                      {t(names[mode])}
                      <X />
                    </button>
                  )}
                  <div className="grow" />
                  {!localOnly &&
                    btn('Voice input', <Mic />, record, 'ico mic ' + (listening ? 'active' : ''))}
                  {busy
                    ? btn('Stop', <Square fill="currentColor" />, () => abort.current?.abort(), 'send')
                    : btn('Send', <ArrowUp />, send, 'send')}
                </div>
              </div>
            )}
            {!messages.length && <div className="suggestions">{presets.map(tool)}</div>}
          </div>
        </div>
        <footer>{t('VERTEX.AI can make mistakes. Check important information.')}</footer>
      </div>
      {studio && files && (
        <Editor
          files={files}
          dark={dark}
          setFiles={edit}
          close={() => display(false)}
          save={async () => {
            try {
              await api('workspace', { action: 'files', files, id })
              display(false)
              warn('')
            } catch (e) {
              display(false)
              alertError(e)
            }
          }}
          t={t}
        />
      )}
      <dialog
        ref={dialog}
        className={['plans', 'admin', 'owner'].includes(panel) ? 'wide' : ''}
        onCancel={() => open('')}
        onClick={(e) => {
          if (e.target === dialog.current) open('')
        }}
      >
        <div className="modal">
          {btn('Close', <X />, () => open(''), 'ico close')}
          {panel === 'owner' && localOnly ? (
            <Owner onChange={syncPlan} />
          ) : panel === 'subscription' && localOnly ? (
            <Subscription lang={lang} onChange={syncPlan} />
          ) : panel === 'search' || panel === 'saved' ? (
            <>
              <h2>{t(panel === 'search' ? 'Search chats' : 'Saved')}</h2>
              <input
                autoFocus
                placeholder={t('Search chats')}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="results">
                {filtered.length ? (
                  filtered.map(row)
                ) : (
                  <p>{t(query ? 'No results' : 'Start a chat to see it here.')}</p>
                )}
              </div>
            </>
          ) : panel === 'projects' ? (
            <>
              <h2>{t('Projects')}</h2>
              {projects.map((p) => (
                <div className="row" key={p.id}>
                  <button className="line grow" onClick={() => start(p.id)}>
                    <Folder />
                    {p.name}
                  </button>
                  {!localOnly &&
                    p.owner_id === account?.id &&
                    btn('Team members', <UserRound />, () => {
                      teamPick(p.id)
                      open('team')
                    })}
                </div>
              ))}
              {account || localOnly ? (
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    action('project', { name: query })
                  }}
                >
                  <input
                    required
                    placeholder={t('Project name')}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <button className="primary">
                    <FolderPlus />
                    {t('New project')}
                  </button>
                </form>
              ) : (
                <button className="primary" onClick={() => open('login')}>
                  {t('Sign in')}
                </button>
              )}
              {chats
                .filter((c) => c.project_id)
                .map((c) => (
                  <div key={c.id}>
                    <small>{projects.find((p) => p.id === c.project_id)?.name}</small>
                    {row(c)}
                  </div>
                ))}
            </>
          ) : panel === 'team' ? (
            <>
              <h2>{t('Team members')}</h2>
              <p>{t('Members can read every chat in this project.')}</p>
              <input
                type="email"
                placeholder={t('Existing account email')}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="row">
                <button
                  className="primary"
                  onClick={() =>
                    account?.tier === 'business'
                      ? action('invite', { id: teamProject, email: query })
                      : open('plans')
                  }
                >
                  {t('Add member')}
                </button>
                <button
                  className="outline"
                  onClick={() => action('remove', { id: teamProject, email: query })}
                >
                  {t('Remove')}
                </button>
              </div>
            </>
          ) : panel === 'more' && selected ? (
            <>
              <h2>{selected.title}</h2>
              <button className="line" onClick={() => action('save')}>
                <Bookmark />
                {t(selected.saved ? 'Remove from saved' : 'Save')}
              </button>
              <button
                className="line"
                onClick={() => {
                  open('rename')
                  search(selected.title)
                }}
              >
                <Pencil />
                {t('Rename')}
              </button>
              <button className="line" onClick={() => open('move')}>
                <FolderInput />
                {t('Move to project')}
              </button>
              <button className="line danger" onClick={() => open('delete')}>
                <Trash2 />
                {t('Delete')}
              </button>
            </>
          ) : panel === 'rename' ? (
            <>
              <h2>{t('Rename')}</h2>
              <input value={query} onChange={(e) => search(e.target.value)} />
              <button className="primary" onClick={() => action('rename', { name: query })}>
                {t('Save')}
              </button>
            </>
          ) : panel === 'move' ? (
            <>
              <h2>{t('Move to project')}</h2>
              <p>{t('Members can read every chat in this project.')}</p>
              {projects.map((p) => (
                <button className="line" key={p.id} onClick={() => action('move', { project: p.id })}>
                  {p.name}
                </button>
              ))}
              <button className="line" onClick={() => action('move', { project: null })}>
                {t('No project')}
              </button>
            </>
          ) : panel === 'delete' ? (
            <>
              <h2>{t('Delete this chat permanently?')}</h2>
              <button className="primary" onClick={() => action('delete')}>
                {t('Delete')}
              </button>
            </>
          ) : (
            panel && (
              <Panels
                key={panel}
                {...{
                  panel,
                  open,
                  account,
                  cfg,
                  t,
                  lang,
                  switchLang,
                  switchTheme,
                  dark,
                  load,
                  alertError,
                  start,
                }}
              />
            )
          )}
          {panel && problem}
        </div>
      </dialog>
    </main>
  )
}
