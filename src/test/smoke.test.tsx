import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import Showcase from '../Showcase'

it('renders the showcase title', () => {
  render(<Showcase />)
  expect(screen.getByRole('heading', { name: 'Kiddy Bank design system' })).toBeInTheDocument()
})
