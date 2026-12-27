import { equal } from '@/lib/billing'
import { db, env, fail, check, Fault } from '@/lib/server'
export async function GET(req: Request) {
  try {
    if (!equal(req.headers.get('authorization') || '', 'Bearer ' + env('CRON_SECRET')))
      throw new Fault(401, 'FORBIDDEN')
    const api = env('RESEND_API_KEY'),
      from = env('MAIL_FROM'),
      d = db()
    const mail = check(
      await d
        .from('mail')
        .select('*,profiles(email)')
        .is('sent_at', null)
        .lt('attempts', 8)
        .order('created_at')
        .limit(25),
    )!
    let sent = 0
    for (const m of mail) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + api,
          'Content-Type': 'application/json',
          'Idempotency-Key': m.id,
        },
        body: JSON.stringify({
          from,
          to: [m.profiles.email],
          subject: 'VERTEX.AI · ' + m.subject,
          text: m.body,
        }),
      })
      check(
        await d
          .from('mail')
          .update({ attempts: m.attempts + 1, sent_at: r.ok ? new Date().toISOString() : null })
          .eq('id', m.id)
          .is('sent_at', null),
      )
      if (r.ok) sent++
      if (r.status === 429) break
    }
    return Response.json({ sent, pending: mail.length - sent })
  } catch (e) {
    return fail(e)
  }
}
