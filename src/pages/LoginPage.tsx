import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { signIn } from '../auth/authApi'
import { AuthLayout } from '../auth/AuthLayout'
import { ClayButton } from '../components/ClayButton'
import { ClayInput } from '../components/ClayInput'
import { useAction } from '../lib/useAction'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { run, pending, error } = useAction()
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const succeeded = await run(() => signIn(email, password))
    if (succeeded) navigate('/parent')
  }

  return (
    <AuthLayout title="Welcome back">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <ClayInput label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <ClayInput label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="text-sm text-coral-strong">{error}</p>}
        <ClayButton type="submit" disabled={pending}>Log in</ClayButton>
      </form>
      <p className="text-center text-ink-soft">
        New here? <Link to="/signup" className="font-semibold text-lavender-strong">Create your family</Link>
      </p>
    </AuthLayout>
  )
}
