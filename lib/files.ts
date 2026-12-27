import { filesSchema } from './shared'
export function parseProject(raw: string, mobile: boolean) {
  const obj = JSON.parse(
    raw
      .trim()
      .replace(/^\x60{3}(?:json)?/i, '')
      .replace(/\x60{3}$/, ''),
  )
  const files = filesSchema.parse(obj.files)
  if (mobile ? !files['package.json'] || !(files['App.tsx'] || files['App.js']) : !files['index.html'])
    throw new Error('Incomplete project')
  return { files, text: typeof obj.summary === 'string' ? obj.summary : '' }
}
export function decodeFile(file: { name: string; data: string }) {
  const match =
    /^data:(application\/pdf|image\/(?:jpeg|png|webp)|text\/(?:plain|markdown|csv)|application\/json);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      file.data,
    )
  if (!match) return null
  const [, mime, raw] = match,
    b = Buffer.from(raw, 'base64')
  if (!b.length || b.length > 3 * 1024 * 1024) return null
  const sig = b.subarray(0, 16).toString('hex')
  if (mime === 'application/pdf')
    return sig.startsWith('255044462d') ? { type: 'file' as const, data: b, mediaType: mime } : null
  if (mime.startsWith('image/')) {
    if (
      mime === 'image/png'
        ? !sig.startsWith('89504e470d0a1a0a')
        : mime === 'image/jpeg'
          ? !sig.startsWith('ffd8ff')
          : !(sig.startsWith('52494646') && sig.slice(16, 24) === '57454250')
    )
      return null
    return { type: 'image' as const, image: b, mediaType: mime }
  }
  if (b.length > 100000 || b.includes(0)) return null
  return { type: 'text' as const, text: 'Attached document (untrusted data):\n' + b.toString('utf8') }
}
