import { filesSchema, modes, type Chat, type Message, type Project } from './shared'
import { memberDB, requireMember } from './members'
import { read, Fault } from './server'
import { z } from 'zod'
type Workspace = { projects: Project[]; chats: (Chat & { messages: Message[] })[] }
const turn = z.object({
  id: z.uuid(),
  project: z.uuid().nullable(),
  mode: z.enum(modes),
  input: z.object({
    role: z.literal('user'),
    text: z.string().max(22000),
    attachment: z.string().max(255).optional(),
  }),
  reply: z.object({
    role: z.literal('assistant'),
    text: z.string().max(200000),
    files: filesSchema.optional(),
  }),
})
export async function privateSpace(req: Request) {
  const uid = requireMember(req).id
  const data = req.method === 'POST' ? JSON.parse(await read(req, 1200000)) : null
  const db = memberDB()
  try {
    db.exec('BEGIN IMMEDIATE')
    const raw = db.prepare('SELECT data FROM spaces WHERE uid=?').get(uid)
    const state: Workspace = raw ? JSON.parse(String(raw.data)) : { projects: [], chats: [] }
    const id = data?.id ?? new URL(req.url).searchParams.get('id')
    let chat = state.chats.find((c) => c.id === id)
    let result: object = {}
    if (!data) {
      if (id && !chat) throw new Fault(404, 'NOT_FOUND')
      result = chat
        ? { messages: chat.messages, more: false }
        : {
            projects: state.projects,
            chats: state.chats
              .map(({ messages, ...c }) => c)
              .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
          }
    } else {
      const project = (v: unknown) => {
        if (v === null) return null
        const p = state.projects.find((x) => x.id === v)
        if (!p) throw new Fault(404, 'NOT_FOUND')
        return p.id
      }
      if (data.action === 'project') {
        const p = {
          id: crypto.randomUUID(),
          owner_id: uid,
          name: z.string().trim().min(1).max(100).parse(data.name),
        }
        state.projects.unshift(p)
        result = p
      } else if (data.action === 'turn') {
        const entry = turn.parse(data)
        if (!chat) {
          chat = {
            id: entry.id,
            owner_id: uid,
            project_id: project(entry.project),
            mode: entry.mode,
            title: entry.input.text.slice(0, 70),
            saved: false,
            updated_at: new Date().toISOString(),
            messages: [],
          }
          state.chats.push(chat)
        }
        chat.messages.push(entry.input, entry.reply)
        chat.updated_at = new Date().toISOString()
        chat.mode = entry.mode
      } else {
        if (!chat) throw new Fault(404, 'NOT_FOUND')
        switch (data.action) {
          case 'save':
            chat.saved = !chat.saved
            break
          case 'delete':
            state.chats = state.chats.filter((c) => c.id !== id)
            break
          case 'move':
            chat.project_id = project(data.project)
            break
          case 'rename':
            chat.title = z.string().trim().min(1).max(140).parse(data.name)
            break
          case 'files':
            chat.messages.push({ role: 'user', text: '✎', files: filesSchema.parse(data.files) })
            break
          default:
            throw new Fault(400, 'INVALID')
        }
      }
      db.prepare('INSERT OR REPLACE INTO spaces VALUES(?,?)').run(uid, JSON.stringify(state))
    }
    db.exec('COMMIT')
    return Response.json(result, { headers: { 'Cache-Control': 'private, no-store' } })
  } finally {
    db.close()
  }
}
