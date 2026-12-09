import { ClayButton } from '../components/ClayButton'
import { ClayCard } from '../components/ClayCard'

interface ParentHomeProps {
  name: string
  onLock: () => void
  onLogout: () => void
}

/** Placeholder for the parent view; the real dashboard arrives in a later milestone. */
export function ParentHome({ name, onLock, onLogout }: ParentHomeProps) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 md:p-10">
      <h1 className="text-3xl font-bold md:text-4xl">Hi, {name}</h1>
      <ClayCard className="flex flex-col gap-5">
        <p className="text-ink-soft">You are in the parent view. Your dashboard is built in a later milestone.</p>
        <div className="flex flex-wrap gap-3">
          <ClayButton variant="coral" onClick={onLock}>Lock</ClayButton>
          <ClayButton variant="light" onClick={onLogout}>Log out</ClayButton>
        </div>
      </ClayCard>
    </main>
  )
}
