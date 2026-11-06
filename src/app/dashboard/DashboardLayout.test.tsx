import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DashboardLayout } from './DashboardLayout.tsx'

const closedEnd = {
  title: 'Details',
  content: null,
  isOpen: false,
  onClose: vi.fn(),
} as const

describe('DashboardLayout', () => {
  it('focuses the close button when a panel opens', () => {
    const onClose = vi.fn()
    const { rerender } = render(
      <DashboardLayout
        map={<div />}
        brand={null}
        startPanel={{ title: 'Layers', content: null, isOpen: false, onClose }}
        endPanel={closedEnd}
        status={null}
      />,
    )

    rerender(
      <DashboardLayout
        map={<div />}
        brand={null}
        startPanel={{ title: 'Layers', content: null, isOpen: true, onClose }}
        endPanel={closedEnd}
        status={null}
      />,
    )

    expect(screen.getByRole('button', { name: 'Close Layers' })).toHaveFocus()
  })

  it('keeps the brand and the status bar on screen with every panel closed', () => {
    render(
      <DashboardLayout
        map={<div />}
        brand={<h1>Airspace Lab</h1>}
        startPanel={{ title: 'Layers', content: null, isOpen: false, onClose: vi.fn() }}
        endPanel={closedEnd}
        status={<span>Not for operational use</span>}
      />,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Airspace Lab' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Not for operational use')
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})
