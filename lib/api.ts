let activeId = ''
export function bindAccount(id: string) {
  activeId = id
}
export function accountHeaders(): Record<string, string> {
  return activeId ? { 'x-vertex-account': activeId } : {}
}
export async function api(path: string, data?: unknown) {
  const res = await fetch(
    '/api/' + path,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...accountHeaders() },
          body: JSON.stringify(data),
        }
      : { cache: 'no-store', headers: accountHeaders() },
  )
  if (res.status === 401 && activeId && typeof window !== 'undefined') location.replace('/')
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'SERVICE')
  return result
}
