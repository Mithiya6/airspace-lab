import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useZoneSelection } from '../../features/airspace/index.ts'
import { useAircraftSelection } from '../../features/traffic/index.ts'
import { renderWithQuery } from '../../test/render.tsx'
import DashboardPage from './DashboardPage.tsx'
import { useDroneCheckMode } from './droneCheckModeStore.ts'

// MapLibre needs WebGL, which jsdom doesn't have; these tests are about the panels around the map.
vi.mock('./DashboardMap.tsx', () => ({ DashboardMap: () => null }))

describe('DashboardPage panels', () => {
    it('opens with every panel hidden and search ready', { timeout: 10_000 }, async () => {
    renderWithQuery(<DashboardPage />)

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    // Search is lazy-loaded; the first import is slow in the test runner.
    expect(await screen.findByRole('combobox', { name: 'Search aircraft' }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Layers' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows one start panel at a time and closes it on a second click', () => {
    renderWithQuery(<DashboardPage />)
    const layers = screen.getByRole('button', { name: 'Layers' })
    const airspace = screen.getByRole('button', { name: 'Airspace' })

    fireEvent.click(layers)
    expect(screen.getByRole('complementary', { name: 'Layers' })).toBeInTheDocument()
    expect(layers).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(airspace)
    expect(screen.queryByRole('complementary', { name: 'Layers' })).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Airspace' })).toBeInTheDocument()

    fireEvent.click(airspace)
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})

describe('DashboardPage details', () => {
  afterEach(() => {
    useAircraftSelection.setState({ selectedId: null })
    useZoneSelection.setState({ selectedId: null, point: null })
    useDroneCheckMode.setState({ active: false })
  })

  it('shows a selected zone in Details, titled the way charts name it', async () => {
    renderWithQuery(<DashboardPage />)
    act(() => useZoneSelection.getState().select('hwd-d'))

    expect(await screen.findByRole('complementary', { name: 'HWD Class D' })).toBeInTheDocument()
  })

  it('replaces the zone when an aircraft is selected, so Details shows one thing', async () => {
    renderWithQuery(<DashboardPage />)
    act(() => useZoneSelection.getState().select('hwd-d'))
    act(() => useAircraftSelection.getState().select('a36659'))

    expect(await screen.findByRole('complementary', { name: 'UPS948' })).toBeInTheDocument()
    expect(useZoneSelection.getState().selectedId).toBeNull()
  })

  it('opens the drone check for a place checked in drone-check mode, replacing an aircraft in Details', async () => {
    renderWithQuery(<DashboardPage />)
    act(() => useAircraftSelection.getState().select('a36659'))
    fireEvent.click(screen.getByRole('button', { name: 'Drone check' }))
    act(() => useZoneSelection.getState().selectPoint([-122.07, 37.66]))

    const details = await screen.findByRole('complementary', { name: '37.6600, -122.0700' })
    expect(within(details).getByRole('heading', { name: 'Drone check' })).toBeInTheDocument()
    expect(useAircraftSelection.getState().selectedId).toBeNull()
  })

  it('shows only the zone stack for a zone clicked outside drone-check mode', async () => {
    renderWithQuery(<DashboardPage />)
    act(() => useZoneSelection.getState().selectAt([-122.07, 37.66], 'hwd-d'))

    const details = await screen.findByRole('complementary', { name: '37.6600, -122.0700' })
    expect(await within(details).findByText('Hayward Class D')).toBeInTheDocument()
    expect(within(details).queryByRole('heading', { name: 'Drone check' })).not.toBeInTheDocument()
  })

  it('turns drone-check mode on from the toolbar, and turning it off closes the check', async () => {
    renderWithQuery(<DashboardPage />)
    const toggle = screen.getByRole('button', { name: 'Drone check' })

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    act(() => useZoneSelection.getState().selectPoint([-122.07, 37.66]))
    expect(await screen.findByRole('complementary', { name: '37.6600, -122.0700' })).toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('complementary', { name: '37.6600, -122.0700' })).not.toBeInTheDocument()
  })

  it('leaves drone-check mode on Escape', () => {
    renderWithQuery(<DashboardPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Drone check' }))
    act(() => useZoneSelection.getState().selectPoint([-122.07, 37.66]))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(useDroneCheckMode.getState().active).toBe(false)
    expect(useZoneSelection.getState().point).toBeNull()
  })

  it('turns drone-check mode on when a point is typed in, the keyboard path to the same check', async () => {
    renderWithQuery(<DashboardPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Airspace' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Latitude' }), { target: { value: '37.66' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Longitude' }), { target: { value: '-122.07' } })
    fireEvent.click(screen.getByRole('button', { name: 'Check this point' }))

    expect(useDroneCheckMode.getState().active).toBe(true)
    const details = await screen.findByRole('complementary', { name: '37.6600, -122.0700' })
    expect(within(details).getByRole('heading', { name: 'Drone check' })).toBeInTheDocument()
  })

  it('replaces the aircraft when a zone is selected, the other way round too', async () => {
    renderWithQuery(<DashboardPage />)
    act(() => useAircraftSelection.getState().select('a36659'))
    act(() => useZoneSelection.getState().select('hwd-d'))

    expect(await screen.findByRole('complementary', { name: 'HWD Class D' })).toBeInTheDocument()
    expect(useAircraftSelection.getState().selectedId).toBeNull()
  })
})
