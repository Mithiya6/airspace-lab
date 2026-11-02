import type { AirspaceZone } from '@common/airspace.ts'
import { useAirspace } from './useAirspace.ts'
import { useZoneSelection } from './zoneSelectionStore.ts'

export function useSelectedZone(): AirspaceZone | undefined {
  const selectedId = useZoneSelection((s) => s.selectedId)
  const { data } = useAirspace()
  return data?.zones.find((z) => z.id === selectedId)
}
