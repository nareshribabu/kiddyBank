import { supabase } from '../lib/supabase'

/** Result of one PIN attempt, as the database reports it. */
export interface PinAttempt {
  ok: boolean
  lockedForSeconds: number
  attemptsLeft: number
}

interface PinAttemptRow {
  ok: boolean
  locked_for_seconds: number
  attempts_left: number
}

function isPinAttemptRow(value: unknown): value is PinAttemptRow {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  return (
    typeof row.ok === 'boolean' &&
    typeof row.locked_for_seconds === 'number' &&
    typeof row.attempts_left === 'number'
  )
}

/** Checks the first row of an RPC reply and converts it to camel case. */
export function parsePinAttempt(data: unknown): PinAttempt {
  const row = Array.isArray(data) ? data[0] : undefined
  if (!isPinAttemptRow(row)) throw new Error('Unexpected reply from the PIN service')
  return { ok: row.ok, lockedForSeconds: row.locked_for_seconds, attemptsLeft: row.attempts_left }
}

export async function hasParentPin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('has_parent_pin')
  if (error) throw error
  return data === true
}

export async function verifyParentPin(pin: string): Promise<PinAttempt> {
  const { data, error } = await supabase.rpc('verify_parent_pin', { pin })
  if (error) throw error
  return parsePinAttempt(data)
}

/** Sets the first PIN, or changes it when the current PIN is given. */
export async function setParentPin(newPin: string, currentPin?: string): Promise<PinAttempt> {
  const { data, error } = await supabase.rpc('set_parent_pin', {
    new_pin: newPin,
    current_pin: currentPin ?? null,
  })
  if (error) throw error
  return parsePinAttempt(data)
}
