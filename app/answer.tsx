import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import highlight from 'rehype-highlight'
import { useRef, useState } from 'react'
import { Check, Copy, Download, FolderCode } from 'lucide-react'
import { type Files, type Message } from '@/lib/shared'
import { type T } from '@/lib/lang'
import { Logo } from './brand'
import 'highlight.js/styles/github-dark.css'
function CopyButton({ t, copy }: { t: T; copy: () => string }) {
  const [copied, set] = useState(false)
  return (
    <button
      className="ico"
      aria-label={t(copied ? 'Copied' : 'Copy')}
      onClick={async () => {
        await navigator.clipboard.writeText(copy())
        set(true)
        setTimeout(() => set(false), 1700)
      }}
    >
      {copied ? <Check /> : <Copy />}
    </button>
  )
}
function CodeBlock({ children, t }: { children: React.ReactNode; t: T }) {
  const ref = useRef<HTMLPreElement>(null)
  return (
    <div className="codeBlock">
      <CopyButton t={t} copy={() => ref.current?.innerText || ''} />
      <pre ref={ref}>{children}</pre>
    </div>
  )
}
export default function Answer({ m, t, open }: { m: Message; t: T; open: (v: Files) => void }) {
  return m.role === 'user' ? (
    <div className="userMsg">
      {m.attachment && <small>{m.attachment}</small>}
      {m.text}
    </div>
  ) : (
    <div className="assistantMsg">
      <Logo size={26} />
      <div className="md">
        <Markdown
          remarkPlugins={[gfm]}
          rehypePlugins={[highlight]}
          components={{
            pre: ({ children }) => <CodeBlock t={t}>{children}</CodeBlock>,
            img: () => null,
            a: ({ href, children }) => (
              <a target="_blank" rel="noopener noreferrer nofollow" href={href}>
                {children}
              </a>
            ),
          }}
        >
          {m.text}
        </Markdown>
        {m.image && (
          <>
            <img alt={t('Create image')} src={m.image} />
            <a className="outline" href={m.image} download="vertex.png">
              <Download />
              {t('Download')}
            </a>
          </>
        )}
        {m.files && (
          <button className="outline" onClick={() => open(m.files!)}>
            <FolderCode />
            {t('Open editor')}
          </button>
        )}
        {m.text && <CopyButton t={t} copy={() => m.text} />}
      </div>
    </div>
  )
}
