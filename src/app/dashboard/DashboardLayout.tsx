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
  /** Buttons that float over the map (e.g. "Layers"). */
  mapControls?: ReactNode
  startPanel: PanelSlot
  endPanel: PanelSlot
  statusBar: ReactNode
}>

/**
 * The map always fills the whole area. Side panels are hidden until opened,
 * then float over the map instead of squeezing it.
 */
export function DashboardLayout({ map, mapControls, startPanel, endPanel, statusBar }: DashboardLayoutProps) {
  return (
    <div className="grid h-full grid-rows-[minmax(0,1fr)_auto]">
      <div className="relative min-h-0">
        <div className="absolute inset-0">{map}</div>
        {mapControls && <div className="absolute start-3 top-3 z-10 flex gap-2">{mapControls}</div>}
        <FloatingPanel side="start" id="dashboard-start-panel" {...startPanel} />
        <FloatingPanel side="end" id="dashboard-end-panel" {...endPanel} />
      </div>
      <footer className="flex h-(--statusbar-h) items-center gap-4 border-t border-line bg-surface px-4 text-xs text-fg-muted">
        {statusBar}
      </footer>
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

  // The start panel opens below the map controls (top-16 = 12px offset + 44px button + 8px gap),
  // so the Layers toggle is never covered while focused (WCAG 2.4.11).
  const sideClasses =
    side === 'start' ? 'start-3 top-16 bottom-3 w-(--panel-start-w)' : 'end-3 inset-y-3 w-(--panel-end-w)'

  return (
    <aside
      id={id}
      aria-label={title}
      onKeyDown={handleKeyDown}
      className={`absolute z-20 flex max-w-[calc(100%-1.5rem)] flex-col rounded-panel border border-line bg-surface shadow-lg ${sideClasses}`}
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
