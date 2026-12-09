import type { ReactNode } from 'react'
import piggyHead from '../assets/mascot/piggy_head.webp'
import { ClayCard } from '../components/ClayCard'

interface AuthLayoutProps {
  title: string
  children: ReactNode
}

/** Centered card with the mascot, shared by signup and login. */
export function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-4">
      <img src={piggyHead} alt="" className="size-24" />
      <h1 className="text-3xl font-bold">{title}</h1>
      <ClayCard className="flex w-full flex-col gap-5">{children}</ClayCard>
    </main>
  )
}
