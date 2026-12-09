import { useCallback, useState } from 'react'

/** Turns anything thrown (Supabase errors are not always Error instances) into a readable message. */
export function errorMessage(thrown: unknown): string {
  if (typeof thrown === 'object' && thrown !== null && 'message' in thrown) {
    return String((thrown as { message: unknown }).message)
  }
  return 'Something went wrong. Please try again.'
}

/** Runs one async action at a time and tracks whether it is pending and what went wrong. */
export function useAction() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setPending(true)
    setError(null)
    try {
      await action()
      return true
    } catch (thrown) {
      setError(errorMessage(thrown))
      return false
    } finally {
      setPending(false)
    }
  }, [])

  return { run, pending, error }
}
