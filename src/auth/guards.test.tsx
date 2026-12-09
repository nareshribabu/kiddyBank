import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./useAuth', () => ({ useAuth: vi.fn() }))

const { useAuth } = await import('./useAuth')
const { PublicOnly, RequireSession } = await import('./guards')

type AuthValue = ReturnType<typeof useAuth>
const signedOut: AuthValue = { session: null, loading: false }
const signedIn = { session: { user: { id: 'u1' } }, loading: false } as AuthValue
const loading: AuthValue = { session: null, loading: true }

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<PublicOnly><p>login page</p></PublicOnly>} />
        <Route path="/parent" element={<RequireSession><p>parent page</p></RequireSession>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('RequireSession', () => {
  it('sends a signed-out visitor to the login page', () => {
    vi.mocked(useAuth).mockReturnValue(signedOut)
    renderAt('/parent')
    expect(screen.getByText('login page')).toBeInTheDocument()
    expect(screen.queryByText('parent page')).not.toBeInTheDocument()
  })

  it('shows the page to a signed-in user', () => {
    vi.mocked(useAuth).mockReturnValue(signedIn)
    renderAt('/parent')
    expect(screen.getByText('parent page')).toBeInTheDocument()
  })

  it('shows nothing, and does not redirect, while the session is loading', () => {
    vi.mocked(useAuth).mockReturnValue(loading)
    renderAt('/parent')
    expect(screen.queryByText('parent page')).not.toBeInTheDocument()
    expect(screen.queryByText('login page')).not.toBeInTheDocument()
  })
})

describe('PublicOnly', () => {
  it('sends a signed-in user to the parent page', () => {
    vi.mocked(useAuth).mockReturnValue(signedIn)
    renderAt('/login')
    expect(screen.getByText('parent page')).toBeInTheDocument()
  })

  it('shows the login page to a signed-out visitor', () => {
    vi.mocked(useAuth).mockReturnValue(signedOut)
    renderAt('/login')
    expect(screen.getByText('login page')).toBeInTheDocument()
  })
})
