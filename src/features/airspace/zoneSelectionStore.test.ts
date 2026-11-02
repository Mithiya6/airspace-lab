import { beforeEach, describe, expect, it } from 'vitest'
import { useZoneSelection } from './zoneSelectionStore.ts'

const POINT: [number, number] = [-122.1, 37.66]

describe('useZoneSelection', () => {
  beforeEach(() => useZoneSelection.setState({ selectedId: null, point: null }))

  it('keeps the clicked point while another zone in its stack is chosen', () => {
    useZoneSelection.getState().selectAt(POINT, 'top')
    useZoneSelection.getState().selectInStack('below')

    expect(useZoneSelection.getState()).toMatchObject({ selectedId: 'below', point: POINT })
  })

  it('holds a place with no zone picked, for an empty-map click or typed coordinates', () => {
    useZoneSelection.getState().selectAt(POINT, 'top')
    useZoneSelection.getState().selectPoint([-122.2, 37.7])

    expect(useZoneSelection.getState()).toMatchObject({ selectedId: null, point: [-122.2, 37.7] })
  })

  it('forgets the point when a zone is picked by name, or the selection is cleared', () => {
    useZoneSelection.getState().selectAt(POINT, 'top')
    useZoneSelection.getState().select('from-list')
    expect(useZoneSelection.getState()).toMatchObject({ selectedId: 'from-list', point: null })

    useZoneSelection.getState().selectAt(POINT, 'top')
    useZoneSelection.getState().select(null)
    expect(useZoneSelection.getState()).toMatchObject({ selectedId: null, point: null })
  })
})
