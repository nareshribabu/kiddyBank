import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { signUpParent } from '../auth/authApi'
import { AuthLayout } from '../auth/AuthLayout'
import { ClayButton } from '../components/ClayButton'
import { ClayInput } from '../components/ClayInput'
import { useAction } from '../lib/useAction'

const MIN_PASSWORD_LENGTH = 8

export function SignUpPage() {
  const [parentName, setParentName] = useState('')
  const [familyName, setFamilyName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { run, pending, error } = useAction()
  const navigate = useNavigate()
  const passwordTooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (password.length < MIN_PASSWORD_LENGTH) return
    const succeeded = await run(() => signUpParent({ email, password, parentName, familyName }))
    if (succeeded) navigate('/parent')
  }

  return (
    <AuthLayout title="Create your family">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <ClayInput label="Your name" autoComplete="name" required maxLength={40} value={parentName} onChange={(e) => setParentName(e.target.value)} />
        <ClayInput label="Family name" required maxLength={60} value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
        <ClayInput label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <ClayInput
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={passwordTooShort ? `Use at least ${MIN_PASSWORD_LENGTH} characters` : undefined}
        />
        {error && <p role="alert" className="text-sm text-coral-strong">{error}</p>}
        <ClayButton type="submit" disabled={pending}>Create family</ClayButton>
      </form>
      <p className="text-center text-ink-soft">
        Already have an account? <Link to="/login" className="font-semibold text-lavender-strong">Log in</Link>
      </p>
    </AuthLayout>
  )
}
