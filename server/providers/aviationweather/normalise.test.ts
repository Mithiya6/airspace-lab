import { feetToMetres, hectopascalsToPa, knotsToMps, statuteMilesToMetres } from '@common/units.ts'
import { describe, expect, it } from 'vitest'
import { toMetarList } from './normalise.ts'

const koak = {
  icaoId: 'KOAK',
  obsTime: 1794466380,
  rawOb: 'METAR KOAK 120653Z 07005KT 10SM FEW027 11/09 A2993 RMK AO2 SLP133 T01110094',
  lat: 37.7178,
  lon: -122.233,
  wdir: 70,
  wspd: 5,
  visib: '10+',
  altim: 1013.6,
  temp: 11.1,
  dewp: 9.4,
  clouds: [{ cover: 'FEW', base: 2700 }],
  fltCat: 'VFR',
}

function first(item: unknown) {
  return toMetarList([item])[0]
}

describe('toMetarList', () => {
  it('normalises a real Oakland observation into SI units', () => {
    const metar = first(koak)

    expect(metar).toMatchObject({
      icao: 'KOAK',
      observedAt: new Date(1794466380 * 1000).toISOString(),
      position: [-122.233, 37.7178],
      windDirDeg: 70,
      visibilityAtLeast: true,
      temperatureC: 11.1,
      dewpointC: 9.4,
      flightCategory: 'VFR',
      raw: koak.rawOb,
    })
    expect(metar?.windSpeedMs).toBeCloseTo(knotsToMps(5))
    expect(metar?.visibilityM).toBeCloseTo(statuteMilesToMetres(10))
    expect(metar?.altimeterPa).toBeCloseTo(hectopascalsToPa(1013.6))
    expect(metar?.clouds[0]).toEqual({ cover: 'FEW', baseM: feetToMetres(2700) })
  })

  it('maps direction 360 to north and keeps a zero wind as calm', () => {
    const north = first({ ...koak, wdir: 360, wspd: 8 })
    expect(north?.windDirDeg).toBe(0)
    expect(north?.windSpeedMs).toBeCloseTo(knotsToMps(8))

    const calm = first({ ...koak, wdir: 0, wspd: 0 })
    expect(calm?.windDirDeg).toBe(0)
    expect(calm?.windSpeedMs).toBe(0)
  })

  it('maps VRB to a variable wind', () => {
    const metar = first({
      ...koak,
      icaoId: 'KPAO',
      wdir: 'VRB',
      wspd: 3,
      rawOb: 'METAR KPAO 120247Z VRB03KT 10SM SKC 13/11 A2996',
    })

    expect(metar?.windDirDeg).toBe('variable')
    expect(metar?.windSpeedMs).toBeCloseTo(knotsToMps(3))
  })

  it('keeps an observation whose optional fields are missing', () => {
    const metar = first({
      icaoId: 'KC83',
      obsTime: 1794468000,
      rawOb: 'METAR KC83 120720Z AUTO',
      lat: 37.8276,
      lon: -121.6244,
    })

    expect(metar).toMatchObject({
      windDirDeg: null,
      windSpeedMs: null,
      windGustMs: null,
      visibilityM: null,
      visibilityAtLeast: false,
      altimeterPa: null,
      temperatureC: null,
      dewpointC: null,
      clouds: [],
      verticalVisibilityM: null,
      weather: null,
      flightCategory: null,
    })
  })

  it('keeps a real Half Moon Bay observation that did not report a flight category', () => {
    const metar = first({
      icaoId: 'KHAF',
      obsTime: 1794448500,
      rawOb: 'METAR KHAF 120155Z AUTO 00000KT 5SM BR 16/15 A2996 RMK AO2',
      lat: 37.5136,
      lon: -122.4996,
      wdir: 0,
      wspd: 0,
      visib: 5,
      altim: 1014.6,
      temp: 16,
      dewp: 15,
      wxString: 'BR',
    })

    expect(metar?.flightCategory).toBeNull()
    expect(metar?.weather).toBe('BR')
    expect(metar?.visibilityAtLeast).toBe(false)
    expect(metar?.visibilityM).toBeCloseTo(statuteMilesToMetres(5))
  })

  it('normalises a real fog SPECI, including obscured sky and vertical visibility', () => {
    const metar = first({
      icaoId: 'KHIO',
      obsTime: 1794468420,
      rawOb: 'SPECI KHIO 120727Z 00000KT 1/2SM R13R/1800V2200FT FG VV002 11/11 A2991 RMK AO2 T01060106 $',
      lat: 45.5476,
      lon: -122.9557,
      wdir: 0,
      wspd: 0,
      visib: 0.5,
      altim: 1013,
      temp: 10.6,
      dewp: 10.6,
      clouds: [{ cover: 'OVX', base: 200 }],
      vertVis: 2,
      wxString: 'FG',
      fltCat: 'LIFR',
    })

    expect(metar).toMatchObject({
      weather: 'FG',
      flightCategory: 'LIFR',
      visibilityAtLeast: false,
      clouds: [{ cover: 'OVX', baseM: feetToMetres(200) }],
    })
    expect(metar?.visibilityM).toBeCloseTo(statuteMilesToMetres(0.5))
    expect(metar?.verticalVisibilityM).toBeCloseTo(feetToMetres(200))
  })

  it('drops an observation that cannot be used and keeps the rest', () => {
    const metars = toMetarList([koak, { ...koak, icaoId: 'NO' }, { ...koak, visib: 'M1/4' }])

    expect(metars.map((metar) => metar.icao)).toEqual(['KOAK'])
  })
})
