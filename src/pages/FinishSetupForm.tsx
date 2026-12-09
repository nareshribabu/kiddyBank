import { useState, type FormEvent } from 'react'
import { createFamily } from '../auth/authApi'
import { AuthLayout } from '../auth/AuthLayout'
import { ClayButton } from '../components/ClayButton'
import { ClayInput } from '../components/ClayInput'
import { useAction } from '../lib/useAction'

/** For an account whose signup was interrupted before its family was created. */
export function FinishSetupForm({ onDone }: { onDone: () => void }) {
  const [parentName, setParentName] = useState('')
  const [familyName, setFamilyName] = useState('')
  const { run, pending, error } = useAction()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const succeeded = await run(() => createFamily(familyName, parentName))
    if (succeeded) onDone()
  }

  return (
    <AuthLayout title="Finish setting up">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <ClayInput label="Your name" required maxLength={40} value={parentName} onChange={(e) => setParentName(e.target.value)} />
        <ClayInput label="Family name" required maxLength={60} value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
        {error && <p role="alert" className="text-sm text-coral-strong">{error}</p>}
        <ClayButton type="submit" disabled={pending}>Create family</ClayButton>
      </form>
    </AuthLayout>
  )
}
