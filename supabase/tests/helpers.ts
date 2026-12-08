import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { Client } from 'pg'
import { inject } from 'vitest'

export interface Parent {
  client: SupabaseClient
  userId: string
  familyId: string
}

/** A client with no session, as an anonymous visitor would have. */
export function anonymousClient(): SupabaseClient {
  return createClient(inject('apiUrl'), inject('anonKey'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Signs up a brand new user with a real session but no family yet. */
export async function signUpUser(label: string): Promise<{ client: SupabaseClient; userId: string }> {
  const client = anonymousClient()
  const email = `${label}-${crypto.randomUUID()}@example.com`
  const { data, error } = await client.auth.signUp({ email, password: 'test-password-123' })
  if (error || !data.user) throw new Error(`sign up failed: ${error?.message}`)
  return { client, userId: data.user.id }
}

/** Signs up a brand new parent with a real session and creates their family through the app's own function. */
export async function signUpParent(label: string): Promise<Parent> {
  const { client, userId } = await signUpUser(label)
  const created = await client.rpc('create_family', {
    family_name: `${label} family`,
    parent_name: label,
  })
  if (created.error) throw new Error(`create_family failed: ${created.error.message}`)
  return { client, userId, familyId: created.data as string }
}

/** Removes test users (their parent rows and PINs go with them) and the families they created. */
export async function deleteParents(parents: Parent[]): Promise<void> {
  await withAdminDb(async (db) => {
    await db.query('delete from auth.users where id = any($1)', [parents.map((p) => p.userId)])
    await db.query('delete from public.families where id = any($1)', [parents.map((p) => p.familyId)])
  })
}

/** Direct superuser connection, used only to inspect the catalog and to clean up. Never as proof of access. */
export async function withAdminDb<T>(run: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: inject('dbUrl') })
  await db.connect()
  try {
    return await run(db)
  } finally {
    await db.end()
  }
}
