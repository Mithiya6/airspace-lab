import { Layers, Radar, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import {
  AircraftDetails,
  aircraftLabel,
  AircraftSearchPlaceholder,
  AirspacePanel,
  AltitudeLegend,
  TrafficStatus,
  useAircraftSelection,
  useSelectedAircraft,
} from '../../features/traffic/index.ts'
import { MAP_HEX } from '../../map/palette.ts'
import { activeRegion } from '../../shared/config/region.ts'
import { Button } from '../../shared/ui/Button.tsx'
import { Switch } from '../../shared/ui/Switch.tsx'
import { ApiStatus } from '../ApiStatus.tsx'
import { DashboardLayout } from './DashboardLayout.tsx'
import { DashboardMap } from './DashboardMap.tsx'
import { useLayerVisibility } from './layerVisibilityStore.ts'
import { useMapView } from './mapViewStore.ts'

const AircraftSearch = lazy(async () => ({
  default: (await import('../../features/traffic/search.ts')).AircraftSearch,
}))

const START_PANEL_IDS = ['layers', 'airspace'] as const
type StartPanelId = (typeof START_PANEL_IDS)[number]

const START_PANELS: Record<StartPanelId, { title: string; icon: LucideIcon }> = {
  layers: { title: 'Layers', icon: Layers },
  airspace: { title: 'Airspace', icon: Radar },
}

export default function DashboardPage() {
  // One start panel at a time, and none by default: the map is the screen.
  const [openPanel, setOpenPanel] = useState<StartPanelId | null>(null)
  // Details is open exactly when something is selected — no separate "isOpen" state to keep in sync.
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const selectedAircraft = useSelectedAircraft()
  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const setLayerVisible = useLayerVisibility((s) => s.setVisible)
  const view = useMapView((s) => s.bounds)

  const toggle = (id: StartPanelId) => setOpenPanel((current) => (current === id ? null : id))

  const startContent =
    openPanel === 'airspace' ? (
      <AirspacePanel view={view} />
    ) : (
      <div className="flex flex-col gap-4">
        <Switch
          label="Live traffic"
          checked={showTraffic}
          onCheckedChange={(checked) => setLayerVisible('traffic', checked)}
          className="w-full"
        />
        <AltitudeLegend />
      </div>
    )

  return (
    <DashboardLayout
      map={<DashboardMap />}
      brand={
        <>
          <PlaneMark />
          <h1 className="text-base font-semibold">Airspace Lab</h1>
          <span aria-hidden="true" className="text-fg-muted">
            ·
          </span>
          <p className="text-fg-muted">{activeRegion.name}</p>
        </>
      }
      mapControls={[
        <Suspense key="search" fallback={<AircraftSearchPlaceholder />}>
          <AircraftSearch />
        </Suspense>,
        ...START_PANEL_IDS.map((id) => {
        const { title, icon: Icon } = START_PANELS[id]
        return (
          <Button
            key={id}
            aria-expanded={openPanel === id}
            aria-controls="dashboard-start-panel"
            onClick={() => toggle(id)}
            className="border-transparent bg-transparent text-fg-muted hover:bg-raised hover:text-fg aria-expanded:bg-raised aria-expanded:text-fg aria-expanded:shadow-[inset_0_-1px_0_var(--color-accent)]"
          >
            <Icon aria-hidden="true" size={16} />
            {title}
          </Button>
        )
      })]}
      startPanel={{
        title: openPanel ? START_PANELS[openPanel].title : '',
        isOpen: openPanel !== null,
        onClose: () => setOpenPanel(null),
        content: startContent,
      }}
      endPanel={{
        title: selectedAircraft ? aircraftLabel(selectedAircraft) : 'Aircraft details',
        isOpen: selectedId !== null,
        onClose: () => select(null),
        content: <AircraftDetails />,
      }}
      corner={
        <>
          <span className="rounded-full border border-warn-line bg-warn-bg px-2.5 py-0.5 font-semibold text-warn-fg">
            Not for operational use
          </span>
          <div className="flex gap-4 rounded-control bg-surface px-2.5 py-1">
            <TrafficStatus />
            <ApiStatus />
          </div>
        </>
      }
    />
  )
}

function PlaneMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <path
        d="M32 3C34.2 3 35 7 35 12V24L58 36V40L35 34V48L44 54V57L33.5 55L32 59L30.5 55L20 57V54L29 48V34L6 40V36L29 24V12C29 7 29.8 3 32 3Z"
        fill={MAP_HEX.aircraft}
      />
    </svg>
  )
}
