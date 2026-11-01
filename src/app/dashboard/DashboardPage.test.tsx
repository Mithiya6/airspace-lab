import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithQuery } from '../../test/render.tsx'
import DashboardPage from './DashboardPage.tsx'

// MapLibre needs WebGL, which jsdom doesn't have; these tests are about the panels around the map.
vi.mock('./DashboardMap.tsx', () => ({ DashboardMap: () => null }))

describe('DashboardPage panels', () => {
  it('opens with every panel hidden and search ready', async () => {
    renderWithQuery(<DashboardPage />)

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    // Search is lazy-loaded; the first import is slow in the test runner.
    expect(await screen.findByRole('combobox', { name: 'Search aircraft' }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Layers' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows one start panel at a time and closes it on a second click', () => {
    renderWithQuery(<DashboardPage />)
    const layers = screen.getByRole('button', { name: 'Layers' })
    const airspace = screen.getByRole('button', { name: 'Airspace' })

    fireEvent.click(layers)
    expect(screen.getByRole('complementary', { name: 'Layers' })).toBeInTheDocument()
    expect(layers).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(airspace)
    expect(screen.queryByRole('complementary', { name: 'Layers' })).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Airspace' })).toBeInTheDocument()

    fireEvent.click(airspace)
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})
