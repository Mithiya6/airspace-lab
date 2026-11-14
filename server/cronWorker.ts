import { REGIONS } from '@common/regions.ts'
import { env } from 'cloudflare:workers'
import { createAltimeterSource } from './evidence/altimeter.ts'
import { collectEvidence } from './evidence/collect.ts'
import { lookupCells, saveRun } from './evidence/d1Collect.ts'
import { readPlainMetarSamples } from './evidence/plainMetar.ts'
import { fetchPlainLowSightings } from './evidence/plainTraffic.ts'

const bayBounds = REGIONS.sfbay.dataBounds

const getAltimeter = createAltimeterSource({
  bounds: bayBounds,
  readSamples: () => readPlainMetarSamples(bayBounds),
  cache: {
    get: (key) => env.API_CACHE.get(key),
    put: (key, value, ttlSeconds) => env.API_CACHE.put(key, value, { expirationTtl: ttlSeconds }),
  },
})

export default {
  async scheduled(controller: ScheduledController): Promise<void> {
    await collectEvidence({
      store: {
        saveRun: (run, sightings) => saveRun(env.EVIDENCE_DB, run, sightings),
      },
      bounds: bayBounds,
      runAt: controller.scheduledTime,
      getLowSightings: () => fetchPlainLowSightings(bayBounds, controller.scheduledTime),
      getAltimeter,
      lookupCells: (keys) => lookupCells(env.EVIDENCE_DB, keys),
    })
  },
}
