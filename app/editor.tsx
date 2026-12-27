'use client'
import { useState } from 'react'
import dynamic from 'next/dynamic'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { css } from '@codemirror/lang-css'
import { strToU8, zipSync } from 'fflate'
import { X, Download, Save, FileCode, Monitor, Smartphone } from 'lucide-react'
import { previewHTML, type Files } from '@/lib/shared'
import type { T } from '@/lib/lang'
const CodeMirror = dynamic(() => import('@uiw/react-codemirror'), { ssr: false })
export function download(files: Files) {
  const archive = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([new Uint8Array(archive)], { type: 'application/zip' }))
  a.download = 'vertex-project.zip'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export default function Editor({
  files,
  setFiles,
  close,
  save,
  t,
  dark,
}: {
  files: Files
  setFiles: (v: Files) => void
  close: () => void
  save: () => void
  t: T
  dark: boolean
}) {
  const [path, choose] = useState(files['index.html'] ? 'index.html' : Object.keys(files)[0]),
    [preview, setPreview] = useState(!!files['index.html']),
    [small, setSmall] = useState(false)
  const ext = path.endsWith('.html')
    ? html()
    : path.endsWith('.css')
      ? css()
      : javascript({ typescript: true, jsx: true })
  return (
    <section className="studio">
      <div className="row pad">
        <div className="switch">
          {['Code', 'Preview'].map((s, i) => (
            <button
              className={Number(preview) === i ? 'selected' : ''}
              key={s}
              onClick={() => setPreview(!!i)}
            >
              {t(s)}
            </button>
          ))}
        </div>
        <div className="grow" />
        {preview && (
          <button className="ico" aria-label={t('Preview')} onClick={() => setSmall(!small)}>
            {small ? <Monitor /> : <Smartphone />}
          </button>
        )}
        <button className="ico" title={t('Save changes')} onClick={save}>
          <Save />
        </button>
        <button className="ico" title={t('Download ZIP')} onClick={() => download(files)}>
          <Download />
        </button>
        <button className="ico" aria-label={t('Close')} onClick={close}>
          <X />
        </button>
      </div>
      {preview ? (
        files['index.html'] ? (
          <iframe
            className={small ? 'small' : ''}
            title={t('Preview')}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            srcDoc={previewHTML(files)}
          />
        ) : (
          <p className="pad">
            {t('Mobile projects run in Expo. Download the source to preview on a device.')}
          </p>
        )
      ) : (
        <div className="editbody">
          <div className="tree">
            {Object.keys(files).map((f) => (
              <button className={path === f ? 'active' : ''} onClick={() => choose(f)} key={f}>
                <FileCode size={16} />
                {f}
              </button>
            ))}
          </div>
          <div className="source">
            <CodeMirror
              key={path}
              theme={dark ? 'dark' : 'light'}
              height="100%"
              value={files[path]}
              extensions={[ext]}
              onChange={(val) => setFiles({ ...files, [path]: val })}
            />
          </div>
        </div>
      )}
    </section>
  )
}
