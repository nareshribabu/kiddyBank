import { useEffect, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'

const PIN_LENGTH = 4
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

interface PinPadProps {
  title: string
  message?: string
  disabled?: boolean
  header?: ReactNode
  footer?: ReactNode
  onComplete: (pin: string) => void
}

function Key({ children, disabled, onPress, quiet }: { children: ReactNode; disabled: boolean; onPress: () => void; quiet?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPress}
      className={cx(
        'size-19 cursor-pointer rounded-full bg-card font-semibold text-ink shadow-card active:bg-lavender-soft disabled:cursor-not-allowed disabled:opacity-50',
        quiet ? 'text-sm text-ink-soft' : 'text-3xl',
      )}
    >
      {children}
    </button>
  )
}

/** Four-digit keypad. Calls onComplete with the digits as soon as the fourth is entered, then clears itself. */
export function PinPad({ title, message, disabled = false, header, footer, onComplete }: PinPadProps) {
  const [digits, setDigits] = useState('')

  function addDigit(digit: string) {
    if (disabled) return
    const next = digits + digit
    if (next.length < PIN_LENGTH) return setDigits(next)
    setDigits('')
    onComplete(next)
  }

  function deleteDigit() {
    if (!disabled) setDigits(digits.slice(0, -1))
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (/^[0-9]$/.test(event.key)) addDigit(event.key)
      if (event.key === 'Backspace') deleteDigit()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-6 p-4 text-center">
      {header}
      <h1 className="text-3xl font-bold">{title}</h1>
      <div role="img" aria-label={`${digits.length} of ${PIN_LENGTH} digits entered`} className="flex gap-4">
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <span key={index} className={cx('size-4.5 rounded-full shadow-inner', index < digits.length ? 'bg-lavender-strong' : 'bg-card')} />
        ))}
      </div>
      <p role="status" className="min-h-6 text-ink-soft">{message}</p>
      <div className="grid grid-cols-3 gap-4">
        {KEYS.map((key) => (
          <Key key={key} disabled={disabled} onPress={() => addDigit(key)}>{key}</Key>
        ))}
        <span />
        <Key disabled={disabled} onPress={() => addDigit('0')}>0</Key>
        <Key disabled={disabled} onPress={deleteDigit} quiet>Delete</Key>
      </div>
      {footer}
    </main>
  )
}
