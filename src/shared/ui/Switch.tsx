import type { ComponentProps } from 'react'
import { cn } from './cn.ts'

type SwitchProps = Omit<ComponentProps<'button'>, 'onClick' | 'onChange' | 'children' | 'role' | 'type'> & {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

// The whole row is the hit area (44px tall); the track itself stays small and neutral, so the map's
// colours are the only colour on screen. On is the ink colour, not the accent.
export function Switch({ label, checked, onCheckedChange, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'group inline-flex min-h-11 items-center justify-between gap-3 rounded-control px-2 text-start font-medium text-fg',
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
        className="inline-flex h-4.5 w-8 shrink-0 items-center rounded-full border border-control bg-raised p-0.5 group-aria-checked:border-fg group-aria-checked:bg-fg"
      >
        {/* translate-x is physical, so RTL needs the mirrored value. */}
        <span className="size-3 rounded-full bg-fg-muted group-aria-checked:translate-x-3.5 group-aria-checked:bg-canvas motion-safe:transition-transform rtl:group-aria-checked:-translate-x-3.5" />
      </span>
    </button>
  )
}
