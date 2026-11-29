export class SignedOutError extends Error {}
export class AiRestingError extends Error {}
export class AiUnavailableError extends Error {}
export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code)
  }
}

export const signedOutEvent = 'dadsbook:signed-out'

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, credentials: 'same-origin', headers: {} }
  if (body !== undefined) {
    init.body = JSON.stringify(body)
    ;(init.headers as Record<string, string>)['Content-Type'] = 'application/json'
    // Lets a save finish even if the page is closing (browsers cap keepalive bodies at 64KB).
    if (method !== 'GET' && init.body.length < 60000) init.keepalive = true
  }
  const res = await fetch(path, init)
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (res.status === 401 && data.error === 'signed_out') {
    window.dispatchEvent(new Event(signedOutEvent))
    throw new SignedOutError()
  }
  if (data.error === 'ai_resting') throw new AiRestingError()
  if (data.error === 'ai_unavailable') throw new AiUnavailableError()
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? 'error'))
  return data as T
}

export const apiGet = <T>(path: string) => request<T>('GET', path)
export const apiPost = <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {})
export const apiPatch = <T>(path: string, body: unknown) => request<T>('PATCH', path, body)
export const apiPut = <T>(path: string, body: unknown) => request<T>('PUT', path, body)
export const apiDelete = (path: string) => request<{ ok: true }>('DELETE', path)

export const RESTING_COPY = 'The writing helper is resting until next month. Everything you write is still being saved.'
export const UNAVAILABLE_COPY = "The helper didn't answer. Your words are saved. Try again in a minute."
