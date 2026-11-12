import type { Airport } from '@common/airports.ts'
import { useAirportSelection } from './airportSelectionStore.ts'
import { useAirports } from './useAirports.ts'

export function useSelectedAirport(): Airport | undefined {
  const selectedId = useAirportSelection((s) => s.selectedId)
  const { data } = useAirports({ enabled: selectedId !== null })
  return data?.airports.find((airport) => airport.id === selectedId)
}
