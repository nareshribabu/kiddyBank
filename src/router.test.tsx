import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthState } from './auth/authContext'

vi.mock('./auth/authApi', () => ({ signIn: vi.fn(), signUpParent: vi.fn(), createFamily: vi.fn() }))
vi.mock('./pages/ParentPage', () => ({ ParentPage: () => <p>parent page</p> }))

const { AuthContext } = await import('./auth/authContext')
const { signUpParent } = await import('./auth/authApi')
const { routes } = await import('./router')

const signedInState = { session: { user: { id: 'u1' } }, loading: false } as AuthState
let signInAsSupabaseWould: () => void

function Harness() {
  const [state, setState] = useState<AuthState>({ session: null, loading: false })
  const [router] = useState(() => createMemoryRouter(routes, { initialEntries: ['/signup'] }))

  useEffect(() => {
    signInAsSupabaseWould = () => setState(signedInState)
  }, [])

  return (
    <AuthContext value={state}>
      <RouterProvider router={router} />
    </AuthContext>
  )
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('signing up', () => {
  it('does not open the parent page until the family has been created', async () => {
    let finishCreatingFamily!: () => void
    const familyCreated = new Promise<void>((resolve) => (finishCreatingFamily = resolve))
    vi.mocked(signUpParent).mockImplementation(async () => {
      act(() => signInAsSupabaseWould())
      await familyCreated
    })
    const user = userEvent.setup()
    render(<Harness />)

    await user.type(screen.getByLabelText('Your name'), 'Sam')
    await user.type(screen.getByLabelText('Family name'), 'The Smiths')
    await user.type(screen.getByLabelText('Email'), 'sam@example.com')
    await user.type(screen.getByLabelText('Password'), 'long-enough-password')
    await user.click(screen.getByRole('button', { name: 'Create family' }))

    expect(screen.queryByText('parent page')).not.toBeInTheDocument()

    await act(async () => finishCreatingFamily())
    expect(await screen.findByText('parent page')).toBeInTheDocument()
  })
})
