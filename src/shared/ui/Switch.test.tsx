import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from './Switch.tsx'

describe('Switch', () => {
  it('exposes its name and checked state', () => {
    const { rerender } = render(<Switch label="Live traffic" checked={false} onCheckedChange={vi.fn()} />)
    const toggle = screen.getByRole('switch', { name: 'Live traffic' })
    expect(toggle).not.toBeChecked()

    rerender(<Switch label="Live traffic" checked onCheckedChange={vi.fn()} />)
    expect(toggle).toBeChecked()
  })

  it('reports the next value on click', () => {
    const onCheckedChange = vi.fn()
    render(<Switch label="Live traffic" checked onCheckedChange={onCheckedChange} />)

    fireEvent.click(screen.getByRole('switch', { name: 'Live traffic' }))
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('stays controlled: does not flip unless the parent updates checked', () => {
    const onCheckedChange = vi.fn()
    render(<Switch label="Live traffic" checked={false} onCheckedChange={onCheckedChange} />)
    const toggle = screen.getByRole('switch', { name: 'Live traffic' })

    fireEvent.click(toggle)
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
    expect(toggle).not.toBeChecked()
  })

  it('ignores clicks when disabled', () => {
    const onCheckedChange = vi.fn()
    render(<Switch label="Live traffic" checked={false} onCheckedChange={onCheckedChange} disabled />)

    fireEvent.click(screen.getByRole('switch', { name: 'Live traffic' }))
    expect(onCheckedChange).not.toHaveBeenCalled()
  })
})
