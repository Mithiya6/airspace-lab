import { X } from 'lucide-react'
import type { KeyboardEvent, ReactNode } from 'react'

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
  if (!isOpen) return null

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') onClose()
  }

  const sideClasses = side === 'start' ? 'start-3 w-(--panel-start-w)' : 'end-3 w-(--panel-end-w)'

  return (
    <aside
      id={id}
      aria-label={title}
      onKeyDown={handleKeyDown}
      className={`absolute inset-y-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-col rounded-panel border border-line bg-surface shadow-lg ${sideClasses}`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-line ps-4 pe-2 py-2">
        <h2 className="text-base font-semibold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="flex size-9 items-center justify-center rounded-control text-fg-muted hover:bg-raised hover:text-fg focus-visible:outline-2 focus-visible:outline-focus"
        >
          <X aria-hidden="true" size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{content}</div>
    </aside>
  )
}
