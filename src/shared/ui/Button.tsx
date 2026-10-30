import type { ComponentProps } from 'react'
import { cn } from './cn.ts'

const variants = {
  default: 'border-control bg-surface text-fg hover:bg-raised',
  primary: 'border-transparent bg-accent text-on-accent hover:bg-accent-hover',
} as const

type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof variants
}

/**
 * Shared button. Default type is "button" so it never submits a form by accident.
 * Icon-only usage still needs an accessible name (`aria-label` or visible text).
 */
export function Button({ className, variant = 'default', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-control border px-3 font-medium',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        'disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        className,
      )} 
      {...props}
    />
  )
}
