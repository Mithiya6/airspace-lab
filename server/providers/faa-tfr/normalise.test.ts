import type { Bounds } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../errors.ts'
import { tfrIdsIn, toTfrRestrictions } from './normalise.ts'

const BAY: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

// Real values from tfr.faa.gov detail files fetched 3 Nov 2026, cut to the first three outline vertices.
type Area = { id: string; name: string; lower: string; upper: string; exclude?: string; schedule: string; vertices: string }

const area = ({ id, name, lower, upper, exclude = 'INCLUDE', schedule, vertices }: Area) => `
  <TFRAreaGroup>
    <aseTFRArea>
      <AseUid><codeType>RAS</codeType><codeId>${id}</codeId></AseUid>
      <txtName>${name}</txtName>
      ${upper}
      ${lower}
      <codeExclVerUpper>${exclude}</codeExclVerUpper>
      ${schedule}
    </aseTFRArea>
    <abdMergedArea>${vertices}</abdMergedArea>
  </TFRAreaGroup>`

const limit = (side: 'Lower' | 'Upper', code: string, value: string, unit: string) =>
  `<codeDistVer${side}>${code}</codeDistVer${side}><valDistVer${side}>${value}</valDistVer${side}><uomDistVer${side}>${unit}</uomDistVer${side}>`

const vertex = (lat: string, lng: string) => `<Avx><codeDatum>WGE</codeDatum><geoLat>${lat}</geoLat><geoLong>${lng}</geoLong></Avx>`

const group = (from: string, to: string, daily?: [string, string]) =>
  `<ScheduleGroup><isTimeSeparate>${daily ? 'TRUE' : 'FALSE'}</isTimeSeparate><dateEffective>${from}</dateEffective><dateExpire>${to}</dateExpire>${
    daily ? `<startTime>${daily[0]}</startTime><endTime>${daily[1]}</endTime>` : ''
  }</ScheduleGroup>`

const detail = (city: string, notamDates: string, areas: string[]) => `\uFEFF<XNOTAM-Update version="0.1">
  <Group><Add><Not>
    <NotUid><txtNameAcctFac>FDC</txtNameAcctFac></NotUid>
    ${notamDates}
    <codeTimeZone>PST</codeTimeZone>
    <AffLocGroup><txtNameCity>${city}</txtNameCity></AffLocGroup>
    <TfrNot><codeType>99.7</codeType>${areas.join('')}</TfrNot>
  </Not></Add></Group>
</XNOTAM-Update>`

const BEALE_AREA: Area = {
  id: '1759',
  name: 'Area A',
  upper: limit('Upper', 'ALT', '180', 'FL'),
  lower: limit('Lower', 'ALT', '4100', 'FT'),
  schedule: group('2026-11-01T10:00:00', '2027-03-14T09:59:00'),
  vertices: [
    vertex('39.30098401N', '121.4375W'),
    vertex('39.29844376N', '121.4002184W'),
    vertex('39.29090073N', '121.36407744W'),
  ].join(''),
}

const BEALE = detail('Beale AFB', '<dateEffective>2026-11-01T10:00:00</dateEffective>', [area(BEALE_AREA)])

// Permanent: no dates anywhere, surface to 3,000 ft AGL.
const DISNEYLAND = detail('DISNEYLAND THEME PARK, ANAHEIM,', '', [
  area({
    id: '820',
    name: ' Area',
    upper: limit('Upper', 'HEI', '3000', 'FT'),
    lower: limit('Lower', 'HEI', '0', 'FT'),
    schedule: '',
    vertices: [
      vertex('33.85147938N', '117.92138889W'),
      vertex('33.85071796N', '117.91096393W'),
      vertex('33.84845686N', '117.90085627W'),
    ].join(''),
  }),
])

describe('toTfrRestrictions', () => {
  it('reads an area: its own outline, MSL floor, flight-level ceiling and UTC period', () => {
    const [beale] = toTfrRestrictions('6/2547', BEALE)

    expect(beale).toEqual({
      id: 'tfr-6/2547-1759',
      kind: 'tfr',
      notamId: '6/2547',
      name: 'Beale AFB',
      floor: { reference: 'MSL', altitudeM: feetToMetres(4100) },
      ceiling: { reference: 'STD', altitudeM: feetToMetres(18_000), inclusive: true },
      // 09:59 UTC is 01:59 PST, as the NOTAM text says.
      schedule: { type: 'window', periods: [{ from: '2026-11-01T10:00:00Z', to: '2027-03-14T09:59:00Z', daily: null }] },
      geometry: {
        type: 'polygon',
        polygon: [
          [
            [-121.4375, 39.30098401],
            [-121.4002184, 39.29844376],
            [-121.36407744, 39.29090073],
            [-121.4375, 39.30098401],
          ],
        ],
      },
    })
  })

  it('reads height above ground as AGL, with 0 ft as the surface, and no dates as an open period', () => {
    const [disneyland] = toTfrRestrictions('4/3635', DISNEYLAND)

    expect(disneyland?.name).toBe('DISNEYLAND THEME PARK, ANAHEIM')
    expect(disneyland?.floor).toEqual({ reference: 'SFC' })
    expect(disneyland?.ceiling).toEqual({ reference: 'AGL', altitudeM: feetToMetres(3000), inclusive: true })
    expect(disneyland?.schedule).toEqual({ type: 'window', periods: [{ from: null, to: null, daily: null }] })
  })

  it('keeps separate periods and daily hours instead of one long window', () => {
    // 6/4140 (Punta Gorda air show): three afternoons. 6/4198 (Pagosa Springs): 14:00–23:59 each day.
    const airShow = detail('Punta Gorda', '', [
      area({
        ...BEALE_AREA,
        schedule: [
          group('2026-11-06T16:00:00', '2026-11-06T19:30:00'),
          group('2026-11-07T16:00:00', '2026-11-07T19:30:00'),
          group('2026-11-08T16:00:00', '2026-11-08T19:30:00'),
        ].join(''),
      }),
    ])
    const hazard = detail('PAGOSA SPRINGS', '', [
      area({
        ...BEALE_AREA,
        schedule: group('2026-11-01T14:00:00', '2026-11-07T23:59:00', ['2026-10-31T14:00:00', '2026-10-31T23:59:00']),
      }),
    ])

    const [show] = toTfrRestrictions('6/4140', airShow)
    const [daily] = toTfrRestrictions('6/4198', hazard)
    expect(show?.schedule.type === 'window' && show.schedule.periods.map((p) => p.from)).toEqual([
      '2026-11-06T16:00:00Z',
      '2026-11-07T16:00:00Z',
      '2026-11-08T16:00:00Z',
    ])
    expect(daily?.schedule).toEqual({
      type: 'window',
      periods: [{ from: '2026-11-01T14:00:00Z', to: '2026-11-07T23:59:00Z', daily: { start: '14:00', end: '23:59' } }],
    })
  })

  it('names each area when a NOTAM has several', () => {
    const twoAreas = detail('Beale AFB', '', [area(BEALE_AREA), area({ ...BEALE_AREA, id: '1761', name: 'Area B' })])

    expect(toTfrRestrictions('6/2547', twoAreas).map((r) => [r.id, r.name])).toEqual([
      ['tfr-6/2547-1759', 'Beale AFB, Area A'],
      ['tfr-6/2547-1761', 'Beale AFB, Area B'],
    ])
  })

  it.each([
    ['an unknown height reference', area({ ...BEALE_AREA, upper: limit('Upper', 'STD', '180', 'FL') })],
    ['a height that is not a number', area({ ...BEALE_AREA, upper: limit('Upper', 'ALT', 'UNL', 'FT') })],
    ['an unknown ceiling inclusion', area({ ...BEALE_AREA, exclude: 'MAYBE' })],
    ['a date with a time zone it does not normally have', area({ ...BEALE_AREA, schedule: group('2026-11-01T10:00:00-08:00', '2027-03-14T09:59:00') })],
    ['a coordinate on the wrong axis', area({ ...BEALE_AREA, vertices: BEALE_AREA.vertices.replace('121.4375W', '121.4375N') })],
    ['an area without an outline', area({ ...BEALE_AREA, vertices: '' })],
  ])('fails the whole NOTAM, never skips it, on %s', (_, badArea) => {
    expect(() => toTfrRestrictions('6/2547', detail('Beale AFB', '', [badArea]))).toThrow(UpstreamError)
  })

  it('fails on a file that is not a TFR detail', () => {
    expect(() => toTfrRestrictions('6/2547', '<html><body>Maintenance</body></html>')).toThrow(UpstreamError)
    expect(() => toTfrRestrictions('6/2547', '')).toThrow(UpstreamError)
  })
})

// Outlines as the WFS list sends them: [lng, lat], one feature per area.
const feature = (key: string, [lng, lat]: [number, number]) => ({
  type: 'Feature',
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [lng, lat],
        [lng + 0.1, lat],
        [lng + 0.1, lat + 0.1],
        [lng, lat],
      ],
    ],
  },
  properties: { NOTAM_KEY: key, TITLE: 'x', STATE: 'CA', LEGAL: 'SECURITY' },
})

describe('tfrIdsIn', () => {
  it('keeps NOTAMs whose outline touches the bounds, once each, as plain numbers', () => {
    const list = {
      type: 'FeatureCollection',
      features: [
        feature('6/1111-1-FDC-F', [-122.4, 37.7]),
        feature('6/1111-1-FDC-F', [-122.3, 37.8]),
        feature('6/2547-1-FDC-F', [-121.65, 39.13]),
        // Straddles the east edge of the region: still in.
        feature('6/2222-1-FDC-F', [-121.45, 37.5]),
      ],
    }

    expect(tfrIdsIn(list, BAY)).toEqual(['6/1111', '6/2222'])
  })

  it('fails on a list it cannot read, so a broken feed never looks like "no TFRs"', () => {
    expect(() => tfrIdsIn({ error: 'busy' }, BAY)).toThrow(UpstreamError)
    expect(() =>
      tfrIdsIn({ type: 'FeatureCollection', features: [feature('not-a-notam', [-122.4, 37.7])] }, BAY),
    ).toThrow(UpstreamError)
  })
})
