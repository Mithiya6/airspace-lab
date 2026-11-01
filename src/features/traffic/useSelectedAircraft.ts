import type { Aircraft } from '@common/aircraft.ts'
import { useAircraftSelection } from './selectionStore.ts'
import { useTraffic } from './useTraffic.ts'

export function useSelectedAircraft(): Aircraft | undefined {
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const { data } = useTraffic()
  return data?.aircraft.find((a) => a.icao24 === selectedId)
}
