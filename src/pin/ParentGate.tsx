import { useEffect, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { useAction } from '../lib/useAction'
import { hasParentPin, setParentPin, verifyParentPin, type PinAttempt } from './pinApi'
import { PinPad } from './PinPad'
import { useSecondsUntil } from './useSecondsUntil'

type Mode = 'loading' | 'enter' | 'create' | 'confirm'

const TITLES: Record<Mode, string> = {
  loading: 'One moment',
  enter: 'Enter your parent PIN',
  create: 'Choose a parent PIN',
  confirm: 'Enter it once more',
}

interface ParentGateProps {
  parentName: string
  onUnlock: () => void
  footer?: React.ReactNode
}

/** Asks the parent to choose a PIN the first time, and to enter it every time after. */
export function ParentGate({ parentName, onUnlock, footer }: ParentGateProps) {
  const [mode, setMode] = useState<Mode>('loading')
  const [firstEntry, setFirstEntry] = useState('')
  const [notice, setNotice] = useState('')
  const [lockedUntil, setLockedUntil] = useState<number | null>(null)
  const { run, pending, error } = useAction()
  const secondsLeft = useSecondsUntil(lockedUntil)

  useEffect(() => {
    run(async () => setMode((await hasParentPin()) ? 'enter' : 'create'))
  }, [run])

  function handleAttempt(attempt: PinAttempt) {
    if (attempt.ok) return onUnlock()
    if (attempt.lockedForSeconds > 0) {
      setNotice('')
      return setLockedUntil(Date.now() + attempt.lockedForSeconds * 1000)
    }
    setNotice('Not quite. Try again.')
  }

  function handleComplete(pin: string) {
    if (mode === 'enter') return void run(async () => handleAttempt(await verifyParentPin(pin)))
    if (mode === 'create') {
      setFirstEntry(pin)
      setNotice('')
      return setMode('confirm')
    }
    if (pin !== firstEntry) {
      setNotice("Those did not match. Let's start again.")
      return setMode('create')
    }
    void run(async () => handleAttempt(await setParentPin(pin)))
  }

  const message =
    secondsLeft > 0 ? `Let's take a short break. Try again in ${secondsLeft} seconds.` : (error ?? notice)

  return (
    <PinPad
      title={TITLES[mode]}
      message={message}
      disabled={mode === 'loading' || pending || secondsLeft > 0}
      header={<Avatar name={parentName} className="size-22" />}
      footer={footer}
      onComplete={handleComplete}
    />
  )
}
