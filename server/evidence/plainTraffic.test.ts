import { COLLECT_MAX_MSL_M, toSightings } from '@common/ceilingMath.ts'
import type { Bounds } from '@common/geoMath.ts'
import { describe, expect, it } from 'vitest'
import { UpstreamError } from '../providers/errors.ts'
import { createAdsbLolProvider } from '../providers/adsblol/index.ts'
import { fetchPlainLowSightings, plainLowSightings } from './plainTraffic.ts'

const BAY_AREA: Bounds = [
  [-123.2, 36.9],
  [-121.4, 38.4],
]

const recorded = {
  now: 1_793_100_404_002,
  ac: [
    { hex: 'a36659', lat: 37.7, lon: -122.2, alt_baro: 1000, seen_pos: 0 },
    { hex: 'a3665a', lat: 37.7, lon: -122.2, alt_baro: 3000, seen_pos: 0 },
    { hex: 'a36662', lat: 37.7, lon: -122.2, alt_baro: -28, seen_pos: 0 },
    { hex: 'a36661', lat: BAY_AREA[0][1], lon: BAY_AREA[0][0], alt_baro: 500, seen_pos: 0 },
    { hex: 'a3665b', lat: 37.7, lon: -122.2, alt_baro: 3001, seen_pos: 0 },
    { hex: 'a3665c', lat: 37.7, lon: -122.2, alt_baro: 'ground', seen_pos: 0 },
    { hex: 'a3665d', lat: 37.7, lon: -122.2, seen_pos: 0 },
    { hex: 'a36663', lat: 37.7, lon: -122.2, alt_baro: '1000', seen_pos: 0 },
    { hex: 'a3665e', lat: null, lon: -122.2, alt_baro: 500, seen_pos: 0 },
    { hex: 'a3665f', lat: 37.7, lon: -100, alt_baro: 500, seen_pos: 0 },
    { hex: 'a36660', lat: 37.7, lon: -122.2, alt_baro: 800, seen_pos: 61 },
    { hex: 'nothex', lat: 37.7, lon: -122.2, alt_baro: 800, seen_pos: 0 },
    { hex: 42 },
  ],
}

const goodBody = { now: recorded.now, ac: recorded.ac }
const observedAt = 1_700_000_000_000

describe('plainLowSightings', () => {
  it('keeps the same sightings as getLowTraffic + toSightings on a recorded snapshot', async () => {
    const provider = createAdsbLolProvider({ fetch: () => Promise.resolve(Response.json(recorded)) })
    const low = await provider.getLowTraffic(BAY_AREA, COLLECT_MAX_MSL_M)

    expect(plainLowSightings(recorded.ac, BAY_AREA, observedAt)).toEqual(toSightings(low, BAY_AREA, observedAt))
  })

  it('skips a malformed item inside a valid ac array without throwing', async () => {
    const body = {
      now: recorded.now,
      ac: [...recorded.ac, { hex: 'a36670', lat: 'bad', lon: -122.2, alt_baro: 400 }],
    }
    const result = await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => Promise.resolve(Response.json(body)),
    })
    expect(result.sightings.map((s) => s.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
  })

  it('throws UpstreamError when the body shape is wrong', async () => {
    await expect(
      fetchPlainLowSightings(BAY_AREA, 1, { fetch: () => Promise.resolve(Response.json({ hello: 'world' })) }),
    ).rejects.toBeInstanceOf(UpstreamError)
  })
})

describe('fetchPlainLowSightings retry', () => {
  it('retries after 429 then succeeds', async () => {
    const waits: number[] = []
    let calls = 0
    const result = await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => {
        calls += 1
        if (calls === 1) return Promise.resolve(new Response('busy', { status: 429 }))
        return Promise.resolve(Response.json(goodBody))
      },
      sleep: async (ms) => {
        waits.push(ms)
      },
      jitterMs: () => 0,
    })
    expect(calls).toBe(2)
    expect(waits).toEqual([3000])
    expect(result.sightings.map((s) => s.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
    expect(result.sightings.every((s) => s.observedAt === observedAt)).toBe(true)
  })

  it('retries after timeout/network (status 0) then succeeds', async () => {
    let calls = 0
    const result = await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => {
        calls += 1
        if (calls === 1) return Promise.reject(new Error('network'))
        return Promise.resolve(Response.json(goodBody))
      },
      sleep: async () => {},
      jitterMs: () => 0,
    })
    expect(calls).toBe(2)
    expect(result.sightings.map((s) => s.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
  })

  it('retries when the body read rejects after headers, then succeeds', async () => {
    let calls = 0
    const stalled = new Response('unused', { status: 200 })
    Object.defineProperty(stalled, 'text', {
      value: () => Promise.reject(new DOMException('The operation was aborted.', 'AbortError')),
    })
    const result = await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => {
        calls += 1
        if (calls === 1) return Promise.resolve(stalled)
        return Promise.resolve(Response.json(goodBody))
      },
      sleep: async () => {},
      jitterMs: () => 0,
    })
    expect(calls).toBe(2)
    expect(result.sightings.map((s) => s.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
  })

  it('rejects with the second error when both attempts fail', async () => {
    let calls = 0
    const waits: number[] = []
    await expect(
      fetchPlainLowSightings(BAY_AREA, observedAt, {
        fetch: () => {
          calls += 1
          return Promise.resolve(new Response(`fail-${calls}`, { status: 503 }))
        },
        sleep: async (ms) => {
          waits.push(ms)
        },
        jitterMs: () => 100,
      }),
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      status: 503,
      message: 'adsb.lol responded 503',
    })
    expect(calls).toBe(2)
    expect(waits).toEqual([3100])
  })

  it('does not retry when the first success has a bad body shape', async () => {
    let calls = 0
    await expect(
      fetchPlainLowSightings(BAY_AREA, observedAt, {
        fetch: () => {
          calls += 1
          return Promise.resolve(Response.json({ hello: 'world' }))
        },
        sleep: async () => {
          throw new Error('sleep should not run')
        },
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof UpstreamError && err.status === undefined && err.message.includes('unexpected shape'),
    )
    expect(calls).toBe(1)
  })

  it('waits Retry-After seconds when 429 and Retry-After is ≤ 10', async () => {
    const waits: number[] = []
    let calls = 0
    await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => {
        calls += 1
        if (calls === 1) {
          return Promise.resolve(new Response('busy', { status: 429, headers: { 'Retry-After': '2' } }))
        }
        return Promise.resolve(Response.json(goodBody))
      },
      sleep: async (ms) => {
        waits.push(ms)
      },
      jitterMs: () => 999,
    })
    expect(calls).toBe(2)
    expect(waits).toEqual([2000])
  })

  it('waits at least 1 s when Retry-After is 0', async () => {
    const waits: number[] = []
    let calls = 0
    await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => {
        calls += 1
        if (calls === 1) {
          return Promise.resolve(new Response('busy', { status: 429, headers: { 'Retry-After': '0' } }))
        }
        return Promise.resolve(Response.json(goodBody))
      },
      sleep: async (ms) => {
        waits.push(ms)
      },
      jitterMs: () => 999,
    })
    expect(calls).toBe(2)
    expect(waits).toEqual([1000])
  })

  it('retries after 5xx then succeeds', async () => {
    let calls = 0
    const result = await fetchPlainLowSightings(BAY_AREA, observedAt, {
      fetch: () => {
        calls += 1
        if (calls === 1) return Promise.resolve(new Response('down', { status: 503 }))
        return Promise.resolve(Response.json(goodBody))
      },
      sleep: async () => {},
      jitterMs: () => 0,
    })
    expect(calls).toBe(2)
    expect(result.sightings.map((s) => s.icao24)).toEqual(['a36659', 'a3665a', 'a36662', 'a36661'])
  })

  it('does not retry when 429 Retry-After is > 10', async () => {
    let calls = 0
    await expect(
      fetchPlainLowSightings(BAY_AREA, observedAt, {
        fetch: () => {
          calls += 1
          return Promise.resolve(new Response('busy', { status: 429, headers: { 'Retry-After': '120' } }))
        },
        sleep: async () => {
          throw new Error('sleep should not run')
        },
      }),
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      status: 429,
      retryAfterSec: 120,
    })
    expect(calls).toBe(1)
  })
})
