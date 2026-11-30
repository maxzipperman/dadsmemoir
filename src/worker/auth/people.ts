import type { Env } from '../env'

export interface SignInPerson {
  name: string
  email: string
}

/** Who may sign in. Names are shown on the sign-in page; email addresses never leave the server. */
export function signInPeople(env: Env): SignInPerson[] {
  try {
    const list = JSON.parse(env.SIGNIN_PEOPLE ?? '')
    if (Array.isArray(list)) {
      const people = list
        .filter((p) => typeof p?.name === 'string' && typeof p?.email === 'string' && p.name.trim() && p.email.includes('@'))
        .map((p) => ({ name: p.name.trim(), email: p.email.trim() }))
      if (people.length) return people
    }
  } catch {
    /* not set or not JSON: fall back below */
  }
  return env.OWNER_EMAIL ? [{ name: 'Me', email: env.OWNER_EMAIL }] : []
}
