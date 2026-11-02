import { Layers, Radar, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import {
  AircraftAirspace,
  AirspaceLegend,
  airspaceReason,
  useAirspace,
  useSelectedZone,
  useZonesAt,
  useZoneSelection,
  ZoneDetails,
  zoneLabel,
  ZonesInView,
} from '../../features/airspace/index.ts'
import { DroneCheck, PointForm, UasGridLegend, useUasGrid } from '../../features/drone/index.ts'
import {
  AircraftDetails,
  aircraftLabel,
  AircraftSearchPlaceholder,
  AltitudeLegend,
  TrafficStatus,
  TrafficSummary,
  useAircraftSelection,
  useSelectedAircraft,
} from '../../features/traffic/index.ts'
import { MAP_HEX } from '../../map/palette.ts'
import { activeRegion } from '../../shared/config/region.ts'
import { Button } from '../../shared/ui/Button.tsx'
import { Switch } from '../../shared/ui/Switch.tsx'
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
  const selectedZoneId = useZoneSelection((s) => s.selectedId)
  const selectZone = useZoneSelection((s) => s.select)
  const selectedZone = useSelectedZone()
  const zonePoint = useZoneSelection((s) => s.point)
  const selectZonePoint = useZoneSelection((s) => s.selectPoint)
  const zonesAt = useZonesAt()
  const { data: airspace } = useAirspace()

  // One thing in Details at a time. Aircraft and zones are each selected from several places (map, search,
  // lists), so instead of every one clearing the other, the dashboard listens to both stores once.
  useEffect(() => {
    const stopAircraft = useAircraftSelection.subscribe((state, previous) => {
      if (state.selectedId && state.selectedId !== previous.selectedId) selectZone(null)
    })
    // A new place counts as a selection too: checking a spot replaces the aircraft in Details.
    const stopZones = useZoneSelection.subscribe((state, previous) => {
      const newZone = state.selectedId && state.selectedId !== previous.selectedId
      const newPoint = state.point && state.point !== previous.point
      if (newZone || newPoint) select(null)
    })
    return () => {
      stopAircraft()
      stopZones()
    }
  }, [select, selectZone])

  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const showAirspace = useLayerVisibility((s) => s.visible.airspace)
  const showUasGrid = useLayerVisibility((s) => s.visible.uasGrid)
  const { data: uasGrid } = useUasGrid({ enabled: showUasGrid })
  const setLayerVisible = useLayerVisibility((s) => s.setVisible)
  const view = useMapView((s) => s.bounds)

  const toggle = (id: StartPanelId) => setOpenPanel((current) => (current === id ? null : id))

  const startContent =
    openPanel === 'airspace' ? (
      <div className="flex flex-col gap-6">
        <TrafficSummary view={view} reasonFor={(aircraft) => airspaceReason(zonesAt(aircraft))} />
        <ZonesInView view={view} />
        <div className="border-t border-line pt-4">
          <PointForm onCheck={selectZonePoint} />
        </div>
      </div>
    ) : (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Switch
            label="Live traffic"
            checked={showTraffic}
            onCheckedChange={(checked) => setLayerVisible('traffic', checked)}
            className="-mx-2 w-[calc(100%+1rem)]"
          />
          <AltitudeLegend />
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <Switch
            label="Airspace"
            checked={showAirspace}
            onCheckedChange={(checked) => setLayerVisible('airspace', checked)}
            className="-mx-2 w-[calc(100%+1rem)]"
          />
          <AirspaceLegend />
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <Switch
            label="Drone ceilings (LAANC grid)"
            checked={showUasGrid}
            onCheckedChange={(checked) => setLayerVisible('uasGrid', checked)}
            className="-mx-2 w-[calc(100%+1rem)]"
          />
          {showUasGrid && <UasGridLegend effective={uasGrid?.effective ?? null} />}
        </div>
      </div>
    )

  return (
    <DashboardLayout
      map={<DashboardMap />}
      brand={
        <>
          <PlaneMark />
          <h1 className="text-sm font-semibold">Airspace Lab</h1>
          <span aria-hidden="true" className="h-4 w-px bg-line" />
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
            // The style's one accent move: an open panel's button gets a 1px line as wide as its content,
            // on the toolbar's bottom edge. No fill, so the accent stays a line.
            className="relative h-9 border-transparent bg-transparent px-2.5 font-normal text-fg-muted hover:bg-raised hover:text-fg aria-expanded:text-fg aria-expanded:after:absolute aria-expanded:after:inset-x-2.5 aria-expanded:after:-bottom-1 aria-expanded:after:h-px aria-expanded:after:bg-accent"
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
      endPanel={
        selectedId !== null
          ? {
              title: selectedAircraft ? aircraftLabel(selectedAircraft) : 'Aircraft details',
              isOpen: true,
              onClose: () => select(null),
              content: (
                <AircraftDetails extra={selectedAircraft && <AircraftAirspace position={selectedAircraft} />} />
              ),
            }
          : {
              // A map click names a place, so the panel does too; a zone picked from a list names itself.
              title: zonePoint ? 'Airspace here' : selectedZone ? zoneLabel(selectedZone) : 'Airspace details',
              isOpen: selectedZoneId !== null || zonePoint !== null,
              onClose: () => selectZone(null),
              // A place gets the drone check first (the question M5 answers), then the zones stacked over it.
              content: zonePoint ? (
                <div className="flex flex-col gap-5">
                  <DroneCheck point={zonePoint} zones={airspace?.zones ?? []} />
                  <div className="border-t border-line pt-4">
                    <ZoneDetails />
                  </div>
                </div>
              ) : (
                <ZoneDetails />
              ),
            }
      }
      corner={
        <>
          <span className="rounded-full border border-warn-line bg-warn-bg px-2.5 py-0.5 font-medium text-warn-fg">
            Not for operational use
          </span>
          <TrafficStatus />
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
