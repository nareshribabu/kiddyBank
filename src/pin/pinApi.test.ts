import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

const { parsePinAttempt } = await import('./pinApi')

describe('parsePinAttempt', () => {
  it('converts the database row to camel case', () => {
    const row = { ok: false, locked_for_seconds: 60, attempts_left: 0 }
    expect(parsePinAttempt([row])).toEqual({ ok: false, lockedForSeconds: 60, attemptsLeft: 0 })
  })

  it.each([[null], [[]], [[{ ok: 'yes', locked_for_seconds: 0, attempts_left: 5 }]], [[{ ok: true }]]])(
    'rejects a malformed reply: %j',
    (reply) => {
      expect(() => parsePinAttempt(reply)).toThrow('Unexpected reply')
    },
  )
})
