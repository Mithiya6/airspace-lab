import type { LngLat } from '@common/geo.ts'
import { Crosshair, Layers, Radar, type LucideIcon } from 'lucide-react'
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
import { EvidenceLegend, useCeilingEvidence } from '../../features/evidence/index.ts'
import { RestrictionsLegend, TfrLegend, useRestrictions, useTfrs } from '../../features/restrictions/index.ts'
import {
  AircraftDetails,
  aircraftLabel,
  AircraftSearchPlaceholder,
  AltitudeLegend,
  TrafficStatus,
  TrafficSummary,
  useAircraftSelection,
  useSelectedAircraft,
  useTraffic,
} from '../../features/traffic/index.ts'
import { MAP_HEX } from '../../map/palette.ts'
import { activeRegion } from '../../shared/config/region.ts'
import { loadState } from '../../shared/loadState.ts'
import { Button } from '../../shared/ui/Button.tsx'
import { Switch } from '../../shared/ui/Switch.tsx'
import { DashboardLayout } from './DashboardLayout.tsx'
import { DashboardMap } from './DashboardMap.tsx'
import { DataCredits } from './DataCredits.tsx'
import { useDroneCheckMode } from './droneCheckModeStore.ts'
import { useLayerVisibility } from './layerVisibilityStore.ts'
import { useMapView } from './mapViewStore.ts'

const AircraftSearch = lazy(async () => ({
  default: (await import('../../features/traffic/AircraftSearch.tsx')).AircraftSearch,
}))

const START_PANEL_IDS = ['layers', 'airspace'] as const
type StartPanelId = (typeof START_PANEL_IDS)[number]

const START_PANELS: Record<StartPanelId, { title: string; icon: LucideIcon }> = {
  layers: { title: 'Layers', icon: Layers },
  airspace: { title: 'Airspace', icon: Radar },
}

// 1px accent on the open tool, as wide as its label.
const TOOLBAR_BUTTON_CLASS =
  'relative h-9 border-transparent bg-transparent px-2.5 font-normal text-fg-muted hover:bg-raised hover:text-fg aria-expanded:text-fg aria-expanded:after:absolute aria-expanded:after:inset-x-2.5 aria-expanded:after:-bottom-1 aria-expanded:after:h-px aria-expanded:after:bg-accent aria-pressed:text-fg aria-pressed:after:absolute aria-pressed:after:inset-x-2.5 aria-pressed:after:-bottom-1 aria-pressed:after:h-px aria-pressed:after:bg-accent'

export default function DashboardPage() {
  const [openPanel, setOpenPanel] = useState<StartPanelId | null>(null)
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const selectedAircraft = useSelectedAircraft()
  const selectedZoneId = useZoneSelection((s) => s.selectedId)
  const selectZone = useZoneSelection((s) => s.select)
  const selectedZone = useSelectedZone()
  const zonePoint = useZoneSelection((s) => s.point)
  const selectZonePoint = useZoneSelection((s) => s.selectPoint)
  const zonesAt = useZonesAt()
  const airspaceZones = loadState(useAirspace(), ({ zones }) => zones)
  const traffic = loadState(useTraffic(), ({ aircraft }) => aircraft)
  const checking = useDroneCheckMode((s) => s.active)
  const setChecking = useDroneCheckMode((s) => s.setActive)

  const setDroneCheck = (active: boolean) => {
    setChecking(active)
    if (useZoneSelection.getState().point) selectZone(null)
  }
  const checkPoint = (point: LngLat) => {
    setChecking(true)
    selectZonePoint(point)
  }

  useEffect(() => {
    if (!checking) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setChecking(false)
        selectZone(null)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [checking, setChecking, selectZone])

  useEffect(() => {
    const stopAircraft = useAircraftSelection.subscribe((state, previous) => {
      if (state.selectedId && state.selectedId !== previous.selectedId) selectZone(null)
    })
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
  const showEvidence = useLayerVisibility((s) => s.visible.ceilingEvidence)
  const showTfrs = useLayerVisibility((s) => s.visible.tfrs)
  const showRestrictions = useLayerVisibility((s) => s.visible.restrictions)
  const { data: uasGrid } = useUasGrid({ enabled: showUasGrid })
  const tfrs = loadState(useTfrs({ enabled: checking || showTfrs }), ({ restrictions }) => restrictions)
  const charted = loadState(useRestrictions({ enabled: checking || showRestrictions }), ({ restrictions }) => restrictions)
  const evidence = loadState(useCeilingEvidence({ enabled: checking || showEvidence }))
  const setLayerVisible = useLayerVisibility((s) => s.setVisible)
  const view = useMapView((s) => s.bounds)

  const toggle = (id: StartPanelId) => setOpenPanel((current) => (current === id ? null : id))

  const startContent =
    openPanel === 'airspace' ? (
      <div className="flex flex-col gap-6">
        <TrafficSummary view={view} reasonFor={(aircraft) => airspaceReason(zonesAt(aircraft))} />
        <ZonesInView view={view} />
        <div className="border-t border-line pt-4">
          <PointForm onCheck={checkPoint} />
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
            label="TFRs"
            checked={showTfrs}
            onCheckedChange={(checked) => setLayerVisible('tfrs', checked)}
            className="-mx-2 w-[calc(100%+1rem)]"
          />
          {showTfrs && <TfrLegend />}
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <Switch
            label="Restrictions"
            checked={showRestrictions}
            onCheckedChange={(checked) => setLayerVisible('restrictions', checked)}
            className="-mx-2 w-[calc(100%+1rem)]"
          />
          {showRestrictions && <RestrictionsLegend />}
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
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <Switch
            label="Ceiling evidence"
            checked={showEvidence}
            onCheckedChange={(checked) => setLayerVisible('ceilingEvidence', checked)}
            className="-mx-2 w-[calc(100%+1rem)]"
          />
          {showEvidence && <EvidenceLegend />}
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
              className={TOOLBAR_BUTTON_CLASS}
            >
              <Icon aria-hidden="true" size={16} />
              <span className="sr-only sm:not-sr-only">{title}</span>
            </Button>
          )
        }),
        <Button
          key="drone-check"
          aria-pressed={checking}
          onClick={() => setDroneCheck(!checking)}
          className={TOOLBAR_BUTTON_CLASS}
        >
          <Crosshair aria-hidden="true" size={16} />
          <span className="sr-only sm:not-sr-only">Drone check</span>
        </Button>,
      ]}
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
              title: zonePoint ? formatLngLat(zonePoint) : selectedZone ? zoneLabel(selectedZone) : 'Inspect',
              isOpen: selectedZoneId !== null || zonePoint !== null,
              onClose: () => selectZone(null),
              content: checking && zonePoint ? (
                <DroneCheck point={zonePoint} zones={airspaceZones} tfrs={tfrs} charted={charted} traffic={traffic} evidence={evidence} />
              ) : (
                <ZoneDetails />
              ),
            }
      }
      status={
        <>
          <span className="shrink-0 text-warn-fg">Not for operational use</span>
          <DataCredits />
          <span className="ms-auto">
            <TrafficStatus />
          </span>
        </>
      }
    />
  )
}

const COORDINATE = new Intl.NumberFormat('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })

function formatLngLat([lng, lat]: LngLat): string {
  return `${COORDINATE.format(lat)}, ${COORDINATE.format(lng)}`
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
