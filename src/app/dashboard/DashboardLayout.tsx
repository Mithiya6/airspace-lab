import { X } from 'lucide-react'
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '../../shared/ui/Button.tsx'

type PanelSlot = Readonly<{
  /** Accessible name of the panel, also used as its visible heading. */
  title: string
  content: ReactNode
  isOpen: boolean
  onClose: () => void
}>

type DashboardLayoutProps = Readonly<{
  map: ReactNode
  brand: ReactNode
  mapControls?: ReactNode
  startPanel: PanelSlot
  endPanel: PanelSlot
  corner: ReactNode
}>

const floating = 'rounded-panel border border-line bg-surface shadow-float'

/** The map fills the whole window; everything else floats over it. */
export function DashboardLayout({ map, brand, mapControls, startPanel, endPanel, corner }: DashboardLayoutProps) {
  return (
    <div className="relative h-full overflow-hidden">
      <div className={`absolute start-3 end-3 top-3 z-10 flex h-12 items-center gap-3 px-4 sm:end-auto ${floating}`}>
        {brand}
      </div>
      {mapControls && (
        <div
          role="group"
          aria-label="Map tools"
          className={`absolute start-3 end-3 top-17 z-10 flex gap-1 p-1 sm:end-auto sm:w-96 ${floating}`}
        >
          {mapControls}
        </div>
      )}
      {/* Keyed by title so switching panels remounts it: focus moves into the new panel. */}
      <FloatingPanel key={startPanel.title} side="start" id="dashboard-start-panel" {...startPanel} />
      <FloatingPanel side="end" id="dashboard-end-panel" {...endPanel} />
      {/* Below desktop width the map's attribution reaches the corner, so the corner sits above it. */}
      <div className="absolute start-3 end-3 bottom-16 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-fg-muted sm:end-auto lg:bottom-3">
        {corner}
      </div>
      {/* Last in the DOM so Tab reaches search and the panel buttons before the map; z-0 keeps it underneath. */}
      <div className="absolute inset-0 z-0">{map}</div>
    </div>
  )
}

type FloatingPanelProps = PanelSlot &
  Readonly<{
    side: 'start' | 'end'
    id: string
  }>

function FloatingPanel({ side, id, title, content, isOpen, onClose }: FloatingPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  // Move focus into the panel on open, and give it back to whatever opened it on close.
  useEffect(() => {
    if (!isOpen) return
    const previous = document.activeElement
    closeRef.current?.focus()
    return () => {
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [isOpen])

  if (!isOpen) return null

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') onClose()
  }

  // Phones: both panels are sheets near the bottom, in thumb reach. They sit between the toolbar
  // (12 + 48 + 8 + 52 + 12 = 132px) and the corner notice (bottom-32 = 128px), so the toolbar and
  // "Not for operational use" stay visible while a sheet is open: 100% - 132 - 128 = 100% - 16.25rem.
  // From sm up: the start panel opens below its toggle (top-33), so the toggle is never covered while
  // focused (WCAG 2.4.11); the end panel takes the top end corner.
  const sideClasses =
    side === 'start'
      ? 'z-20 sm:inset-x-auto sm:bottom-auto sm:start-3 sm:top-33 sm:max-h-[calc(100%-11.25rem)] sm:w-(--panel-start-w)'
      : // Above the start sheet: on a phone, Details opened from the Watch list covers Airspace, and closing it reveals Airspace again.
        'z-30 sm:inset-x-auto sm:bottom-auto sm:end-3 sm:top-3 sm:max-h-[calc(100%-1.5rem)] sm:w-(--panel-end-w)'

  return (
    <aside
      id={id}
      aria-label={title}
      onKeyDown={handleKeyDown}
      className={`absolute inset-x-3 bottom-32 flex max-h-[calc(100%-16.25rem)] flex-col ${floating} ${sideClasses}`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-line py-2 ps-4 pe-2">
        <h2 className="text-base font-semibold">{title}</h2>
        <Button
          ref={closeRef}
          aria-label={`Close ${title}`}
          onClick={onClose}
          className="size-11 px-0 text-fg-muted hover:text-fg"
        >
          <X aria-hidden="true" size={18} />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{content}</div>
    </aside>
  )
}
