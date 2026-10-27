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
        startPanel={{ title: 'Layers', content: null, isOpen: false, onClose }}
        endPanel={closedEnd}
        statusBar={null}
      />,
    )

    rerender(
      <DashboardLayout
        map={<div />}
        startPanel={{ title: 'Layers', content: null, isOpen: true, onClose }}
        endPanel={closedEnd}
        statusBar={null}
      />,
    )

    expect(screen.getByRole('button', { name: 'Close Layers' })).toHaveFocus()
  })
})
