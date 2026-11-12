import { beforeEach, describe, expect, it } from 'vitest'
import { useLayerVisibility } from './layerVisibilityStore.ts'

const STORAGE_KEY = 'airspace-lab:layers'

describe('useLayerVisibility', () => {
  beforeEach(() => {
    localStorage.clear()
    useLayerVisibility.setState({
      visible: {
        traffic: true,
        airspace: true,
        airports: true,
        privateAirfields: false,
        tfrs: true,
        restrictions: true,
        uasGrid: false,
        ceilingEvidence: false,
      },
    })
  })

  it('shows traffic by default and can hide it', () => {
    expect(useLayerVisibility.getState().visible.traffic).toBe(true)

    useLayerVisibility.getState().setVisible('traffic', false)
    expect(useLayerVisibility.getState().visible.traffic).toBe(false)
  })

  it('saves the choice to localStorage', () => {
    useLayerVisibility.getState().setVisible('traffic', false)

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({ state: { visible: { traffic: false } } })
  })

  it('restores a saved choice', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { visible: { traffic: false } }, version: 1 }))
    await useLayerVisibility.persist.rehydrate()

    expect(useLayerVisibility.getState().visible.traffic).toBe(false)
  })

  it('shows layers added after a visitor saved, like airports, by their defaults', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { visible: { traffic: false } }, version: 1 }))
    await useLayerVisibility.persist.rehydrate()

    expect(useLayerVisibility.getState().visible).toEqual({
      traffic: false,
      airspace: true,
      airports: true,
      privateAirfields: false,
      tfrs: true,
      restrictions: true,
      uasGrid: false,
      ceilingEvidence: false,
    })
  })

  it('keeps a saved private-airfields choice when reloading', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { visible: { traffic: true, privateAirfields: true } }, version: 1 }),
    )
    await useLayerVisibility.persist.rehydrate()

    expect(useLayerVisibility.getState().visible.privateAirfields).toBe(true)
    expect(useLayerVisibility.getState().visible.airports).toBe(true)
  })

  it('falls back to defaults when the saved data is broken', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { visible: { traffic: 'yes' } }, version: 1 }))
    await useLayerVisibility.persist.rehydrate()

    expect(useLayerVisibility.getState().visible.traffic).toBe(true)
  })
})
