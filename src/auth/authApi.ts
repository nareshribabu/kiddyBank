import { supabase } from '../lib/supabase'

export interface NewParent {
  email: string
  password: string
  parentName: string
  familyName: string
}

export async function createFamily(familyName: string, parentName: string): Promise<void> {
  const { error } = await supabase.rpc('create_family', {
    family_name: familyName,
    parent_name: parentName,
  })
  if (error) throw error
}

/** Creates the account and its family. Signup is instant, so a session must exist straight away. */
export async function signUpParent(parent: NewParent): Promise<void> {
  const { data, error } = await supabase.auth.signUp({ email: parent.email, password: parent.password })
  if (error) throw error
  if (!data.session) throw new Error('Signup did not start a session. Is email confirmation turned on?')
  await createFamily(parent.familyName, parent.parentName)
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/** The signed-in parent's display name, or null when they have not created a family yet. */
export async function fetchParentName(): Promise<string | null> {
  const { data, error } = await supabase.from('parents').select('display_name').maybeSingle()
  if (error) throw error
  return data?.display_name ?? null
}
