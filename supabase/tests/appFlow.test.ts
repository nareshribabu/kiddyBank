import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest'
import { withAdminDb } from './helpers.ts'

type AuthApi = typeof import('../../src/auth/authApi.ts')
type PinApi = typeof import('../../src/pin/pinApi.ts')

const EMAIL_PREFIX = 'e2e-'
const email = `${EMAIL_PREFIX}${crypto.randomUUID()}@example.com`
const password = 'test-password-123'

let auth: AuthApi
let pin: PinApi

/** Runs the app's own API code, unmocked, against the local database. */
beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', inject('apiUrl'))
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', inject('anonKey'))
  auth = await import('../../src/auth/authApi.ts')
  pin = await import('../../src/pin/pinApi.ts')
})

afterAll(async () => {
  await withAdminDb(async (db) => {
    const families = await db.query(
      `select family_id from public.parents where user_id in
         (select id from auth.users where email like $1)`,
      [`${EMAIL_PREFIX}%`],
    )
    await db.query('delete from auth.users where email like $1', [`${EMAIL_PREFIX}%`])
    await db.query('delete from public.families where id = any($1)', [families.rows.map((r) => r.family_id)])
  })
})

describe('the parent journey through the real app code', () => {
  it('signs up, creates the family, and finds the parent by name', async () => {
    await auth.signUpParent({ email, password, parentName: 'Sam', familyName: 'The Smiths' })
    expect(await auth.fetchParentName()).toBe('Sam')
  })

  it('has no PIN at first, then sets one', async () => {
    expect(await pin.hasParentPin()).toBe(false)
    expect(await pin.setParentPin('1234')).toMatchObject({ ok: true })
    expect(await pin.hasParentPin()).toBe(true)
  })

  it('rejects a wrong PIN and accepts the right one', async () => {
    expect(await pin.verifyParentPin('0000')).toEqual({ ok: false, lockedForSeconds: 0, attemptsLeft: 4 })
    expect(await pin.verifyParentPin('1234')).toMatchObject({ ok: true })
  })

  it('logs out, logs back in, and the PIN still works', async () => {
    await auth.signOut()
    await expect(pin.hasParentPin()).rejects.toThrow()

    await auth.signIn(email, password)
    expect(await auth.fetchParentName()).toBe('Sam')
    expect(await pin.verifyParentPin('1234')).toMatchObject({ ok: true })
  })

  it('refuses a wrong password', async () => {
    await auth.signOut()
    await expect(auth.signIn(email, 'not-the-password')).rejects.toThrow()
  })

  it('refuses to sign up the same email twice', async () => {
    await expect(
      auth.signUpParent({ email, password, parentName: 'Sam', familyName: 'Again' }),
    ).rejects.toThrow()
  })
})
