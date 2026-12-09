import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../auth/authApi', () => ({ signIn: vi.fn(), signUpParent: vi.fn() }))

const { signIn, signUpParent } = await import('../auth/authApi')
const { LoginPage } = await import('./LoginPage')
const { SignUpPage } = await import('./SignUpPage')

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/parent" element={<p>parent page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('LoginPage', () => {
  it('signs in with the typed email and password, then opens the parent page', async () => {
    vi.mocked(signIn).mockResolvedValue()
    renderAt('/login')

    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(signIn).toHaveBeenCalledWith('sam@example.com', 'correct-horse')
    expect(await screen.findByText('parent page')).toBeInTheDocument()
  })

  it('shows the error and stays on the page when sign in fails', async () => {
    vi.mocked(signIn).mockRejectedValue(new Error('Invalid login credentials'))
    renderAt('/login')

    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials')
    expect(screen.queryByText('parent page')).not.toBeInTheDocument()
  })
})

describe('SignUpPage', () => {
  async function fillForm(password: string) {
    await userEvent.type(screen.getByLabelText('Your name'), 'Sam')
    await userEvent.type(screen.getByLabelText('Family name'), 'The Smiths')
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com')
    await userEvent.type(screen.getByLabelText('Password'), password)
  }

  it('creates the account with every field, then opens the parent page', async () => {
    vi.mocked(signUpParent).mockResolvedValue()
    renderAt('/signup')

    await fillForm('long-enough-password')
    await userEvent.click(screen.getByRole('button', { name: 'Create family' }))

    expect(signUpParent).toHaveBeenCalledWith({
      email: 'sam@example.com',
      password: 'long-enough-password',
      parentName: 'Sam',
      familyName: 'The Smiths',
    })
    expect(await screen.findByText('parent page')).toBeInTheDocument()
  })

  it('refuses a short password without calling the server', async () => {
    renderAt('/signup')

    await fillForm('short')
    await userEvent.click(screen.getByRole('button', { name: 'Create family' }))

    expect(screen.getByLabelText('Password')).toBeInvalid()
    expect(signUpParent).not.toHaveBeenCalled()
  })

  it('shows the error when signup fails', async () => {
    vi.mocked(signUpParent).mockRejectedValue(new Error('User already registered'))
    renderAt('/signup')

    await fillForm('long-enough-password')
    await userEvent.click(screen.getByRole('button', { name: 'Create family' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('User already registered')
  })
})
