import { fireEvent, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../../test/msw/server.ts'
import { renderWithQuery } from '../../test/render.tsx'
import { useZoneSelection } from './zoneSelectionStore.ts'
import { ZonesInView } from './ZonesInView.tsx'

describe('ZonesInView', () => {
  afterEach(() => useZoneSelection.setState({ selectedId: null }))

  it('lists each airport’s zone with its height range and selects it on click', async () => {
    renderWithQuery(<ZonesInView view={null} />)

    const row = within(await screen.findByRole('list')).getByRole('button')
    expect(row).toHaveTextContent('HWD Class DSurface – 1,500 ft MSL · part-time')

    fireEvent.click(row)
    expect(useZoneSelection.getState().selectedId).toBe('hwd-d')
  })

  it('says so when nothing is in view', async () => {
    renderWithQuery(
      <ZonesInView
        view={[
          [-120, 36],
          [-119.9, 36.1],
        ]}
      />,
    )

    expect(await screen.findByText('No Class B, C or D airspace in view.')).toBeInTheDocument()
  })

  it('says so when airspace could not load', async () => {
    server.use(http.get('*/api/airspace', () => new HttpResponse(null, { status: 502 })))
    renderWithQuery(<ZonesInView view={null} />)

    expect(await screen.findByText('Airspace unavailable')).toBeInTheDocument()
  })
})
