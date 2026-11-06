import type { Bounds } from '@common/geo.ts'
import { describe, expect, it, vi } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { createFaaTfrProvider, TFR_LIST_URL, tfrDetailUrl } from './index.ts'

// Wide enough to hold Beale AFB, so the real outlines below can be used.
const NORTHERN_CALIFORNIA: Bounds = [
  [-123.5, 37],
  [-120.5, 40],
]

const square = ([lng, lat]: [number, number]) => [
  [
    [lng, lat],
    [lng + 0.05, lat],
    [lng + 0.05, lat + 0.05],
    [lng, lat],
  ],
]

// The first vertex of each outline as the list sent it on 3 Nov 2026: Beale AFB (in) and Disneyland (out).
const LIST = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', geometry: { type: 'Polygon', coordinates: square([-121.65169634, 39.13396987]) }, properties: { NOTAM_KEY: '6/2547-1-FDC-F' } },
    { type: 'Feature', geometry: { type: 'Polygon', coordinates: square([-117.98138937, 33.8013743]) }, properties: { NOTAM_KEY: '4/3635-1-FDC-F' } },
  ],
}

// 6/2547 cut to one area and three vertices.
const BEALE_XML = `<XNOTAM-Update><Group><Add><Not>
  <dateEffective>2026-11-01T10:00:00</dateEffective><dateExpire>2027-03-14T09:59:00</dateExpire>
  <AffLocGroup><txtNameCity>Beale AFB</txtNameCity></AffLocGroup>
  <TfrNot><TFRAreaGroup>
    <aseTFRArea>
      <AseUid><codeId>1759</codeId></AseUid><txtName>Area A</txtName>
      <codeDistVerUpper>ALT</codeDistVerUpper><valDistVerUpper>180</valDistVerUpper><uomDistVerUpper>FL</uomDistVerUpper>
      <codeDistVerLower>ALT</codeDistVerLower><valDistVerLower>4100</valDistVerLower><uomDistVerLower>FT</uomDistVerLower>
      <codeExclVerUpper>INCLUDE</codeExclVerUpper>
      <ScheduleGroup><isTimeSeparate>FALSE</isTimeSeparate><dateEffective>2026-11-01T10:00:00</dateEffective><dateExpire>2027-03-14T09:59:00</dateExpire></ScheduleGroup>
    </aseTFRArea>
    <abdMergedArea>
      <Avx><geoLat>39.30098401N</geoLat><geoLong>121.4375W</geoLong></Avx>
      <Avx><geoLat>39.29844376N</geoLat><geoLong>121.4002184W</geoLong></Avx>
      <Avx><geoLat>39.29090073N</geoLat><geoLong>121.36407744W</geoLong></Avx>
    </abdMergedArea>
  </TFRAreaGroup></TfrNot>
</Not></Add></Group></XNOTAM-Update>`

type Override = { list?: () => Response | Promise<Response>; detail?: () => Response | Promise<Response> }

function fakeFetch({ list, detail }: Override = {}) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = String(input)
    if (url === TFR_LIST_URL) return list?.() ?? Response.json(LIST)
    if (url === tfrDetailUrl('6/2547')) return detail?.() ?? new Response(BEALE_XML)
    throw new Error(`unexpected url ${url}`)
  })
}

describe('tfrDetailUrl', () => {
  it('names the detail file after the NOTAM number', () => {
    expect(tfrDetailUrl('6/2547')).toBe('https://tfr.faa.gov/download/detail_6_2547.xml')
  })
})

describe('createFaaTfrProvider', () => {
  it('fetches the details of TFRs in the bounds only', async () => {
    const fetch = fakeFetch()
    const snapshot = await createFaaTfrProvider({ fetch }).getRestrictions(NORTHERN_CALIFORNIA)

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(snapshot.source).toBe('faa-tfr')
    expect(snapshot.restrictions.map((r) => r.id)).toEqual(['tfr-6/2547-1759'])
  })

  it('answers with an empty list, after one request, when no TFR is in the bounds', async () => {
    const fetch = fakeFetch()
    const bay: Bounds = [
      [-123.2, 36.9],
      [-121.4, 38.4],
    ]

    expect((await createFaaTfrProvider({ fetch }).getRestrictions(bay)).restrictions).toEqual([])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('reuses an answer for 15 minutes, then asks again', async () => {
    let time = 0
    const fetch = fakeFetch()
    const provider = createFaaTfrProvider({ fetch, now: () => time })

    await provider.getRestrictions(NORTHERN_CALIFORNIA)
    time = 14 * 60 * 1000
    await provider.getRestrictions(NORTHERN_CALIFORNIA)
    expect(fetch).toHaveBeenCalledTimes(2)

    time = 16 * 60 * 1000
    await provider.getRestrictions(NORTHERN_CALIFORNIA)
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it.each([
    ['the list fails', { list: () => new Response('busy', { status: 503 }) }],
    ['the list is not JSON', { list: () => new Response('<html>maintenance</html>') }],
    ['a detail file is missing', { detail: () => new Response('not found', { status: 404 }) }],
    ['a detail file times out', { detail: () => Promise.reject(new DOMException('timed out', 'TimeoutError')) }],
    ['a detail file is not a TFR', { detail: () => new Response('<html>maintenance</html>') }],
  ])('fails as a whole when %s, so the app says "TFRs unavailable"', async (_label, override: Override) => {
    const provider = createFaaTfrProvider({ fetch: fakeFetch(override) })
    await expect(provider.getRestrictions(NORTHERN_CALIFORNIA)).rejects.toBeInstanceOf(UpstreamError)
  })

  it('fails rather than fetch a suspicious number of details', async () => {
    const many = Array.from({ length: 26 }, (_, i) => ({
      ...LIST.features[0],
      properties: { NOTAM_KEY: `6/${String(1000 + i)}-1-FDC-F` },
    }))
    const fetch = fakeFetch({ list: () => Response.json({ type: 'FeatureCollection', features: many }) })

    await expect(createFaaTfrProvider({ fetch }).getRestrictions(NORTHERN_CALIFORNIA)).rejects.toBeInstanceOf(UpstreamError)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
