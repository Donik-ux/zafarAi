import { privateSpace } from '@/lib/device'
import { localOnly } from '@/lib/shared'
import { auth, body, check, conversation, fail, Fault, projectAccess } from '@/lib/server'
import { filesSchema, geminiOnly } from '@/lib/shared'
import { z } from 'zod'
export async function GET(req: Request) {
  try {
    if (localOnly) return await privateSpace(req)
    const { user, d } = await auth(),
      uid = user.id,
      q = new URL(req.url).searchParams,
      id = q.get('id')
    if (id) {
      const chat = await conversation(uid, z.uuid().parse(id))
      const before = z.coerce
        .number()
        .int()
        .positive()
        .parse(q.get('before') || Number.MAX_SAFE_INTEGER)
      const messages = check(
        await d
          .from('messages')
          .select('id,role,text,attachment,files,image')
          .eq('chat_id', id)
          .lt('id', before)
          .order('id', { ascending: false })
          .limit(40),
      )!.reverse()
      return Response.json({ chat, messages, more: messages.length === 40 })
    }
    const ids = check(await d.from('members').select('project_id').eq('user_id', uid))!.map(
      (m) => m.project_id,
    )
    const filter = 'owner_id.eq.' + uid
    const allProjects = check(
      await d
        .from('projects')
        .select('*')
        .or(filter + (ids.length ? ',id.in.(' + ids.join(',') + ')' : ''))
        .order('created_at', { ascending: false }),
    )
    const owners = allProjects!.filter((p) => p.owner_id !== uid).map((p) => p.owner_id)
    const active = owners.length
      ? check(
          await d
            .from('subscriptions')
            .select('user_id')
            .in('user_id', owners)
            .eq('tier', 'business')
            .gt('paid_until', new Date().toISOString()),
        )!.map((x) => x.user_id)
      : []
    const projects = allProjects!.filter((p) => p.owner_id === uid || active.includes(p.owner_id))
    const chats = check(
      await d
        .from('chats')
        .select('*')
        .or(
          filter +
            (projects?.length ? ',project_id.in.(' + projects.map((p) => p.id).join(',') + ')' : ''),
        )
        .order('updated_at', { ascending: false }),
    )
    return Response.json({ projects, chats })
  } catch (e) {
    return fail(e)
  }
}
export async function POST(req: Request) {
  try {
    if (localOnly) return await privateSpace(req)
    const { user, d, tier } = await auth(),
      uid = user.id
    const { action, id, name, email, files, project } = z
      .object({
        action: z.enum(['project', 'invite', 'remove', 'save', 'rename', 'delete', 'files', 'move']),
        id: z.uuid().optional(),
        name: z.string().trim().min(1).max(100).optional(),
        email: z.email().optional(),
        files: filesSchema.optional(),
        project: z.uuid().nullable().optional(),
      })
      .parse(await body(req))
    if (action === 'project') {
      return Response.json(
        check(
          await d
            .from('projects')
            .insert({ name: z.string().parse(name), owner_id: uid })
            .select()
            .single(),
        ),
      )
    }
    const key = z.uuid().parse(id)
    if (action === 'invite' || action === 'remove') {
      const p = await projectAccess(uid, key)
      if (p.owner_id !== uid || (action === 'invite' && tier !== 'business'))
        throw new Fault(403, 'UPGRADE')
      const member = check(
        await d
          .from('profiles')
          .select('id')
          .eq('email', z.email().parse(email).toLowerCase())
          .maybeSingle(),
      )
      if (!member || member.id === uid) throw new Fault(404, 'NOT_FOUND')
      check(
        action === 'invite'
          ? await d.from('members').upsert({ project_id: key, user_id: member.id })
          : await d.from('members').delete().eq('project_id', key).eq('user_id', member.id),
      )
    } else {
      const chat = await conversation(uid, key)
      if (chat.owner_id !== uid) throw new Fault(403, 'FORBIDDEN')
      if (action === 'files') {
        if (!geminiOnly && tier === 'free') throw new Fault(403, 'UPGRADE')
        check(
          await d
            .from('messages')
            .insert({ chat_id: key, role: 'user', text: '✎', files: filesSchema.parse(files) }),
        )
      }
      if (action === 'move' && project) await projectAccess(uid, project)
      if (action === 'delete') check(await d.from('chats').delete().eq('id', key))
      else
        check(
          await d
            .from('chats')
            .update(
              action === 'save'
                ? { saved: !chat.saved }
                : action === 'rename'
                  ? { title: z.string().parse(name) }
                  : action === 'move'
                    ? { project_id: project ?? null }
                    : { updated_at: new Date().toISOString() },
            )
            .eq('id', key),
        )
    }
    return Response.json({ ok: true })
  } catch (e) {
    return fail(e)
  }
}
