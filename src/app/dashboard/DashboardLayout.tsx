import { X } from 'lucide-react'
import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { Button } from '../../shared/ui/Button.tsx'
import { cn } from '../../shared/ui/cn.ts'

type PanelSlot = Readonly<{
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
  status: ReactNode
}>

const overlay = 'rounded-panel border border-line bg-surface shadow-float'
const panelBody = 'min-h-0 flex-1 overflow-y-auto px-4 py-3.5'

export function DashboardLayout({ map, brand, mapControls, startPanel, endPanel, status }: DashboardLayoutProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas">
      <header className="z-10 flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-1.5">
        <div className="flex shrink-0 items-center gap-2.5">{brand}</div>
        {mapControls ? (
          <div
            role="group"
            aria-label="Map tools"
            className="flex min-w-0 flex-1 flex-wrap items-center gap-1 max-sm:w-full max-sm:basis-full"
          >
            {mapControls}
          </div>
        ) : null}
      </header>

      <div className="relative flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-0">{map}</div>
          <Panel
            key={startPanel.title}
            id="dashboard-start-panel"
            className={`absolute inset-x-3 bottom-3 z-20 flex max-h-[min(70%,24rem)] flex-col sm:inset-x-auto sm:bottom-auto sm:start-3 sm:top-3 sm:max-h-[calc(100%-1.5rem)] sm:w-(--panel-start-w) ${overlay}`}
            {...startPanel}
          />
        </div>
        <Panel
          id="dashboard-end-panel"
          className={cn(
            'flex flex-col bg-surface',
            'max-sm:absolute max-sm:inset-x-3 max-sm:bottom-3 max-sm:z-30 max-sm:max-h-[min(70%,24rem)] max-sm:rounded-panel max-sm:border max-sm:border-line max-sm:shadow-float',
            'sm:w-(--panel-end-w) sm:shrink-0 sm:border-s sm:border-line',
          )}
          {...endPanel}
        />
      </div>

      <footer className="flex h-8 shrink-0 items-center gap-3 overflow-hidden border-t border-line bg-surface px-3 text-xs text-fg-muted">
        {status}
      </footer>
    </div>
  )
}

function Panel({
  id,
  title,
  content,
  isOpen,
  onClose,
  className,
}: PanelSlot & Readonly<{ id: string; className: string }>) {
  const closeRef = usePanelFocus(isOpen)

  if (!isOpen) return null

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') onClose()
  }

  return (
    <aside id={id} aria-label={title} onKeyDown={handleKeyDown} className={className}>
      <PanelHeader title={title} closeRef={closeRef} onClose={onClose} />
      {/* tabIndex so a tall panel body stays keyboard-scrollable (axe scrollable-region-focusable). */}
      <div className={panelBody} tabIndex={0}>
        {content}
      </div>
    </aside>
  )
}

function PanelHeader({
  title,
  closeRef,
  onClose,
}: Readonly<{
  title: string
  closeRef: RefObject<HTMLButtonElement | null>
  onClose: () => void
}>) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-line ps-4 pe-1.5">
      <h2 className="truncate font-mono text-sm font-medium">{title}</h2>
      <Button
        ref={closeRef}
        aria-label={`Close ${title}`}
        onClick={onClose}
        className="size-8 min-w-8 border-transparent bg-transparent px-0 text-fg-muted hover:bg-raised hover:text-fg"
      >
        <X aria-hidden="true" size={16} />
      </Button>
    </div>
  )
}

function usePanelFocus(isOpen: boolean) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const previous = document.activeElement
    closeRef.current?.focus()
    return () => {
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [isOpen])

  return closeRef
}
