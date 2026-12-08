import { afterAll, describe, expect, it } from 'vitest'
import {
  anonymousClient,
  deleteParents,
  signUpParent,
  signUpUser,
  withAdminDb,
  type Parent,
} from './helpers.ts'

interface PinResult {
  ok: boolean
  locked_for_seconds: number
  attempts_left: number
}

const created: Parent[] = []

async function freshParent(label: string): Promise<Parent> {
  const parent = await signUpParent(label)
  created.push(parent)
  return parent
}

async function verify(parent: Parent, pin: string): Promise<PinResult> {
  const { data, error } = await parent.client.rpc('verify_parent_pin', { pin })
  if (error) throw new Error(`verify_parent_pin failed: ${error.message}`)
  return data[0]
}

async function setPin(parent: Parent, newPin: string, currentPin?: string): Promise<PinResult> {
  const { data, error } = await parent.client.rpc('set_parent_pin', {
    new_pin: newPin,
    current_pin: currentPin ?? null,
  })
  if (error) throw new Error(`set_parent_pin failed: ${error.message}`)
  return data[0]
}

async function wrongTries(parent: Parent, count: number): Promise<PinResult> {
  let last!: PinResult
  for (let i = 0; i < count; i++) last = await verify(parent, '0000')
  return last
}

/** Ends an active lockout without waiting a real minute. */
async function expireLock(parent: Parent): Promise<void> {
  await withAdminDb((db) =>
    db.query(
      "update private.parent_pins set locked_until = now() - interval '1 second' where user_id = $1",
      [parent.userId],
    ),
  )
}

afterAll(async () => {
  await deleteParents(created)
})

describe('setting the first PIN', () => {
  it('needs no current PIN, and has_parent_pin reflects it', async () => {
    const parent = await freshParent('first')
    expect((await parent.client.rpc('has_parent_pin')).data).toBe(false)

    expect((await setPin(parent, '1234')).ok).toBe(true)
    expect((await parent.client.rpc('has_parent_pin')).data).toBe(true)
  })

  it.each(['abc', '123', '12345', '12a4', ''])('rejects the invalid PIN "%s"', async (badPin) => {
    const parent = await freshParent('invalid')
    const { error } = await parent.client.rpc('set_parent_pin', { new_pin: badPin })
    expect(error?.message).toContain('pin must be 4 digits')
  })

  it('is refused for a user who has no family', async () => {
    const { client } = await signUpUser('nofamily')
    const { error } = await client.rpc('set_parent_pin', { new_pin: '1234' })
    expect(error?.message).toContain('only a parent can set a pin')
  })
})

describe('verifying a PIN', () => {
  it('accepts the right PIN and rejects a wrong one', async () => {
    const parent = await freshParent('verify')
    await setPin(parent, '1234')

    expect((await verify(parent, '1234')).ok).toBe(true)
    expect((await verify(parent, '9999')).ok).toBe(false)
  })

  it('counts down the tries left on each wrong PIN', async () => {
    const parent = await freshParent('countdown')
    await setPin(parent, '1234')

    expect((await verify(parent, '0000')).attempts_left).toBe(4)
    expect((await verify(parent, '0000')).attempts_left).toBe(3)
  })

  it('locks for a minute after 5 wrong tries, even for the right PIN', async () => {
    const parent = await freshParent('lockout')
    await setPin(parent, '1234')

    const fifth = await wrongTries(parent, 5)
    expect(fifth).toMatchObject({ ok: false, locked_for_seconds: 60, attempts_left: 0 })

    const whileLocked = await verify(parent, '1234')
    expect(whileLocked.ok).toBe(false)
    expect(whileLocked.locked_for_seconds).toBeGreaterThan(0)
  })

  it('works again once the lock has expired', async () => {
    const parent = await freshParent('expiry')
    await setPin(parent, '1234')
    await wrongTries(parent, 5)

    await expireLock(parent)
    expect((await verify(parent, '1234')).ok).toBe(true)
  })

  it('resets the wrong-try count after a correct PIN', async () => {
    const parent = await freshParent('reset')
    await setPin(parent, '1234')
    await wrongTries(parent, 3)

    await verify(parent, '1234')
    expect((await verify(parent, '0000')).attempts_left).toBe(4)
  })

  it('fails when no PIN has been set', async () => {
    const parent = await freshParent('nopin')
    const { error } = await parent.client.rpc('verify_parent_pin', { pin: '1234' })
    expect(error?.message).toContain('no pin set')
  })
})

describe('changing the PIN', () => {
  it('works with the current PIN, and the old PIN stops working', async () => {
    const parent = await freshParent('change')
    await setPin(parent, '1234')

    expect((await setPin(parent, '5678', '1234')).ok).toBe(true)
    expect((await verify(parent, '5678')).ok).toBe(true)
    expect((await verify(parent, '1234')).ok).toBe(false)
  })

  it('is refused with a wrong or missing current PIN', async () => {
    const parent = await freshParent('changewrong')
    await setPin(parent, '1234')

    expect((await setPin(parent, '5678', '0000')).ok).toBe(false)
    expect((await setPin(parent, '5678')).ok).toBe(false)
    expect((await verify(parent, '1234')).ok).toBe(true)
  })

  it('cannot be used to guess the PIN without limit', async () => {
    const parent = await freshParent('changeguess')
    await setPin(parent, '1234')

    let last!: PinResult
    for (let i = 0; i < 5; i++) last = await setPin(parent, '5678', '0000')
    expect(last.locked_for_seconds).toBe(60)

    const rightPinWhileLocked = await setPin(parent, '5678', '1234')
    expect(rightPinWhileLocked.ok).toBe(false)
    expect((await verify(parent, '1234')).ok).toBe(false)
  })
})

describe('PIN secrecy and isolation', () => {
  it('stores only a bcrypt hash, never the PIN', async () => {
    const parent = await freshParent('hash')
    await setPin(parent, '1234')

    const hash = await withAdminDb(async (db) => {
      const result = await db.query('select pin_hash from private.parent_pins where user_id = $1', [
        parent.userId,
      ])
      return result.rows[0].pin_hash as string
    })
    expect(hash).toMatch(/^\$2[aby]\$/)
    expect(hash).not.toContain('1234')
  })

  it('cannot be read through the API', async () => {
    const parent = await freshParent('noread')
    await setPin(parent, '1234')

    const { data, error } = await parent.client.schema('private').from('parent_pins').select('*')
    expect(error).not.toBeNull()
    expect(data).toBeNull()
  })

  it("another parent's tries and PIN do not affect mine", async () => {
    const alice = await freshParent('alice-pin')
    const bob = await freshParent('bob-pin')
    await setPin(alice, '1234')
    await setPin(bob, '5678')

    expect((await verify(bob, '1234')).ok).toBe(false)
    await wrongTries(bob, 5)

    expect((await verify(alice, '1234')).ok).toBe(true)
  })
})

describe('an anonymous visitor cannot use PIN functions', () => {
  it.each([
    ['has_parent_pin', {}],
    ['verify_parent_pin', { pin: '1234' }],
    ['set_parent_pin', { new_pin: '1234' }],
  ])('%s is refused with permission denied', async (name, args) => {
    const { error } = await anonymousClient().rpc(name, args)
    expect(error?.code).toBe('42501')
  })
})
