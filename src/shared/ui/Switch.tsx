import type { ComponentProps } from 'react'
import { cn } from './cn.ts'

type SwitchProps = Omit<ComponentProps<'button'>, 'onClick' | 'onChange' | 'children' | 'role' | 'type'> & {
  /** Visible text, also the accessible name — required so a switch can never be unnamed. */
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/**
 * On/off control that applies immediately. Controlled only: the parent owns `checked`,
 * so layer visibility has a single source of truth.
 * Built on <button> to get Tab, Space, Enter and `disabled` natively.
 */
export function Switch({ label, checked, onCheckedChange, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'group inline-flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-start text-fg',
        'hover:bg-raised',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className="inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-control bg-canvas p-0.5 group-aria-checked:border-accent group-aria-checked:bg-accent"
      >
        {/* translate-x is physical, so RTL needs the mirrored value. */}
        <span className="size-4 rounded-full bg-fg-muted group-aria-checked:translate-x-5 group-aria-checked:bg-on-accent motion-safe:transition-transform rtl:group-aria-checked:-translate-x-5" />
      </span>
    </button>
  )
}
