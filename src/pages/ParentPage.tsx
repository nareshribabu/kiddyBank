import { useCallback, useEffect, useState } from 'react'
import { fetchParentName, signOut } from '../auth/authApi'
import { ClayButton } from '../components/ClayButton'
import { useAction } from '../lib/useAction'
import { ParentGate } from '../pin/ParentGate'
import { useIdleTimeout } from '../pin/useIdleTimeout'
import { FinishSetupForm } from './FinishSetupForm'
import { ParentHome } from './ParentHome'

const IDLE_LOCK_MS = 5 * 60 * 1000

/** The parent view: loads the parent, asks for the PIN, then shows the home. Re-locks after 5 idle minutes. */
export function ParentPage() {
  const [name, setName] = useState<string | null | undefined>(undefined)
  const [unlocked, setUnlocked] = useState(false)
  const { run, error } = useAction()
  const lock = useCallback(() => setUnlocked(false), [])
  const loadName = useCallback(() => run(async () => setName(await fetchParentName())), [run])
  const logout = () => void run(signOut)

  useIdleTimeout(unlocked, IDLE_LOCK_MS, lock)
  useEffect(() => {
    void loadName()
  }, [loadName])

  if (error) return <p role="alert" className="p-6 text-coral-strong">{error}</p>
  if (name === undefined) return null
  if (name === null) return <FinishSetupForm onDone={loadName} />
  if (!unlocked) {
    const logoutLink = <ClayButton variant="light" onClick={logout}>Log out</ClayButton>
    return <ParentGate parentName={name} onUnlock={() => setUnlocked(true)} footer={logoutLink} />
  }
  return <ParentHome name={name} onLock={lock} onLogout={logout} />
}
