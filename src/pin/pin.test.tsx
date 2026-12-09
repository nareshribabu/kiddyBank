import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./pinApi', () => ({ hasParentPin: vi.fn(), verifyParentPin: vi.fn(), setParentPin: vi.fn() }))

const { hasParentPin, verifyParentPin, setParentPin } = await import('./pinApi')
const { PinPad } = await import('./PinPad')
const { ParentGate } = await import('./ParentGate')

const accepted = { ok: true, lockedForSeconds: 0, attemptsLeft: 5 }
const rejected = { ok: false, lockedForSeconds: 0, attemptsLeft: 4 }

async function typePin(user: ReturnType<typeof userEvent.setup>, pin: string) {
  for (const digit of pin) await user.click(screen.getByRole('button', { name: digit }))
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('PinPad', () => {
  it('calls onComplete with the digits once the fourth is pressed', async () => {
    const onComplete = vi.fn()
    const user = userEvent.setup()
    render(<PinPad title="PIN" onComplete={onComplete} />)

    await typePin(user, '123')
    expect(onComplete).not.toHaveBeenCalled()
    await typePin(user, '4')
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('1234')
  })

  it('removes the last digit with Delete', async () => {
    const onComplete = vi.fn()
    const user = userEvent.setup()
    render(<PinPad title="PIN" onComplete={onComplete} />)

    await typePin(user, '12')
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await typePin(user, '345')
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('1345')
  })

  it('accepts the physical keyboard', async () => {
    const onComplete = vi.fn()
    const user = userEvent.setup()
    render(<PinPad title="PIN" onComplete={onComplete} />)

    await user.keyboard('9876')
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('9876')
  })

  it('ignores every key while disabled', async () => {
    const onComplete = vi.fn()
    const user = userEvent.setup()
    render(<PinPad title="PIN" disabled onComplete={onComplete} />)

    await user.keyboard('1234')
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled()
    expect(onComplete).not.toHaveBeenCalled()
  })
})

describe('ParentGate when a PIN exists', () => {
  beforeEach(() => {
    vi.mocked(hasParentPin).mockResolvedValue(true)
  })

  it('unlocks on the right PIN', async () => {
    vi.mocked(verifyParentPin).mockResolvedValue(accepted)
    const onUnlock = vi.fn()
    const user = userEvent.setup()
    render(<ParentGate parentName="Sam" onUnlock={onUnlock} />)

    await screen.findByRole('heading', { name: 'Enter your parent PIN' })
    await typePin(user, '1234')

    expect(verifyParentPin).toHaveBeenCalledWith('1234')
    expect(onUnlock).toHaveBeenCalledOnce()
  })

  it('stays locked and says so gently on a wrong PIN', async () => {
    vi.mocked(verifyParentPin).mockResolvedValue(rejected)
    const onUnlock = vi.fn()
    const user = userEvent.setup()
    render(<ParentGate parentName="Sam" onUnlock={onUnlock} />)

    await screen.findByRole('heading', { name: 'Enter your parent PIN' })
    await typePin(user, '0000')

    expect(await screen.findByText('Not quite. Try again.')).toBeInTheDocument()
    expect(onUnlock).not.toHaveBeenCalled()
  })

  it('shows a countdown and disables the pad while locked, then re-enables it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.mocked(verifyParentPin).mockResolvedValue({ ok: false, lockedForSeconds: 60, attemptsLeft: 0 })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<ParentGate parentName="Sam" onUnlock={vi.fn()} />)

    await screen.findByRole('heading', { name: 'Enter your parent PIN' })
    await typePin(user, '0000')

    expect(await screen.findByText(/Try again in 60 seconds/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled()

    await act(() => vi.advanceTimersByTimeAsync(61_000))
    expect(screen.queryByText(/Try again in/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1' })).toBeEnabled()
  })
})

describe('ParentGate on first use', () => {
  beforeEach(() => {
    vi.mocked(hasParentPin).mockResolvedValue(false)
  })

  it('asks for the PIN twice, then saves it and unlocks', async () => {
    vi.mocked(setParentPin).mockResolvedValue(accepted)
    const onUnlock = vi.fn()
    const user = userEvent.setup()
    render(<ParentGate parentName="Sam" onUnlock={onUnlock} />)

    await screen.findByRole('heading', { name: 'Choose a parent PIN' })
    await typePin(user, '1234')
    await screen.findByRole('heading', { name: 'Enter it once more' })
    await typePin(user, '1234')

    expect(setParentPin).toHaveBeenCalledExactlyOnceWith('1234')
    expect(onUnlock).toHaveBeenCalledOnce()
  })

  it('starts over without saving when the two entries differ', async () => {
    const user = userEvent.setup()
    render(<ParentGate parentName="Sam" onUnlock={vi.fn()} />)

    await screen.findByRole('heading', { name: 'Choose a parent PIN' })
    await typePin(user, '1234')
    await screen.findByRole('heading', { name: 'Enter it once more' })
    await typePin(user, '4321')

    expect(await screen.findByRole('heading', { name: 'Choose a parent PIN' })).toBeInTheDocument()
    expect(screen.getByText("Those did not match. Let's start again.")).toBeInTheDocument()
    expect(setParentPin).not.toHaveBeenCalled()
  })
})

describe('ParentGate when the PIN service cannot be reached', () => {
  it('shows the error and keeps the pad disabled', async () => {
    vi.mocked(hasParentPin).mockRejectedValue(new Error('Network down'))
    render(<ParentGate parentName="Sam" onUnlock={vi.fn()} />)

    expect(await screen.findByText('Network down')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled()
  })
})

afterEach(() => {
  vi.useRealTimers()
})
