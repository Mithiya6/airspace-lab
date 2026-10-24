import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MapErrorBoundary } from './MapErrorBoundary.tsx'

function Broken(): never {
  throw new Error('WebGL not supported')
}

describe('MapErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders children when nothing fails', () => {
    render(
      <MapErrorBoundary>
        <p>map here</p>
      </MapErrorBoundary>,
    )

    expect(screen.getByText('map here')).toBeInTheDocument()
  })

  it('shows an accessible fallback instead of crashing when the map throws', () => {
    // React logs caught render errors; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <MapErrorBoundary>
        <Broken />
      </MapErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('The map couldn’t load.')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
  })
})
