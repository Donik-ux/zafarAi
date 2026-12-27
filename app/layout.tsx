import '@fontsource-variable/manrope'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/jetbrains-mono'
import './globals.css'
import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'VERTEX.AI — Intelligence without limits.',
  description: 'Your personal AI workspace for writing, research, design and development.',
  manifest: '/manifest.webmanifest',
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('vertex.theme')||'light'}catch{}",
          }}
        />
        {children}
      </body>
    </html>
  )
}
