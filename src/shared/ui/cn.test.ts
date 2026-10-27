import { describe, expect, it } from 'vitest'
import { cn } from './cn.ts'

describe('cn', () => {
  it('keeps the last conflicting Tailwind class', () => {
    expect(cn('px-2', 'px-4')).toBe('px-4')
  })

  it('drops classes gated by a false condition', () => {
    const isError = false
    expect(cn('text-fg', isError && 'text-danger')).toBe('text-fg')
  })
})
