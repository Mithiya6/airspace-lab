# Airspace Lab — demo script (about 6 minutes)

Live: https://airspace-lab.mithiya.workers.dev

## Before the meeting

- **Timing.** The traffic is live from San Francisco, which is 12 hours behind the UAE (UTC−8 vs UTC+4).
  SFO is busy from about 07:00 to 23:00 local, which is **19:00 to 11:00 UAE time**. A Monday-morning
  meeting in the UAE falls on Sunday evening in San Francisco, which is fine.
- **Warm up.** Open the site 10 minutes early and run one drone check. It loads the shared cache, so every later
  answer comes back fast.
- **Back-up.** On Sunday evening, take a screenshot of a drone check that lists nearby aircraft, in case the sky
  is quiet during the meeting.
- **Ceiling evidence.** On Monday morning, turn on the Ceiling evidence layer and note the coverage line (aim for
  more than 90% of minutes). Pick one striking cell: a ceiling above 0 ft with several low passes, ideally on a
  helicopter route. Write down its coordinates for the point form and take a screenshot of it.

## 1. The problem (30 seconds)

> "A drone operator near an airport has to put together facts from five places: the FAA's LAANC ceiling grid, the
> controlled airspace, stadium and security restrictions, temporary flight restrictions, and the manned aircraft
> flying low near them right now. Those come from separate sources in different formats, and some of them change
> by the minute. That gap is a core UTM problem."

## 2. The live picture (1 minute)

1. Show the map: live ADS-B aircraft, coloured by altitude. Yellow means low.
2. Open **Layers**: Class B/C/D airspace, TFRs, restrictions, and the LAANC grid. Turn the grid on and zoom in
   near SFO to show the ceiling numbers.
3. Open **Airspace**: the watch list of aircraft below 1,000 ft, and which zone each one is in.

## 3. The drone check (2 minutes)

1. Click **Drone check**, then click the bay just south-east of SFO, under the arrival path.
2. Read the answer from top to bottom:
   - **"LAANC cannot auto-approve here"**: the facility map ceiling is 0 ft.
   - **"SFO Class B: ATC / LAANC authorization required"**
   - **Manned traffic nearby now**: aircraft within 2 NM and below 2,000 ft over the ground, with distance,
     direction, climbing or descending, and height. It updates every 10 seconds, and the faint ring on the map
     is the 2 NM search area.
3. Move the **height slider** to show that the answer depends on height (AGL against MSL).
4. Check **Oracle Park** (`37.7786, -122.3893`) in the Airspace panel's point form to show the stadium
   TFR, which applies during events.

> "It states facts and never gives a fly or no-fly verdict, the same way the FAA does. It also says what it can't
> see: other drones and aircraft without ADS-B."

## 4. Ceiling evidence (1 minute)

1. Open **Layers** and turn on **Ceiling evidence**. Read the legend's coverage line aloud, e.g. "Last 24 h · data
   for 1,380 of 1,440 minutes · ADS-B only".
2. Check the striking cell you picked in the point form. Read the evidence section in the drone check, e.g.
   "6 low passes by 4 manned aircraft no higher than 500 ft above the 200 ft drone ceiling; lowest about 350 ft
   above ground", and the line under it: ADS-B only, heights approximate, evidence, not a ruling.

> "The FAA sets drone ceilings near airports from expert review and a model of manned-aircraft altitudes. That
> work is internal and periodic. I built a public, continuous check: every minute it records low manned traffic,
> then shows cell by cell where real aircraft pass close to the drone ceiling. It's evidence for review, not a
> verdict. ADS-B misses aircraft without transponders, and heights come from pressure altitude, so I show the
> data window and those limits next to every number."

Don't say the FAA ceilings are wrong, or that nobody has solved this. If asked, say "no public, continuous tool
exists that I could find".

## 5. How it's built (1 minute, if they ask)

- **Backend-for-frontend (BFF) on Cloudflare Workers:** the browser only ever calls our own `/api`, and each
  source sits behind a provider adapter.
- **Shared KV cache with a stale fallback:** if the FAA is down, the map still shows chart data up to a week old.
  TFRs are never served stale; the app says "TFRs unavailable" instead.
- **Pure, tested domain logic:** `trafficNear`, `zonesAt` and `restrictionsAt`. There are 389 unit tests, plus an
  axe accessibility scan and phone layout checks in CI.
- **Ceiling evidence on the free plan:** a minute cron stores only candidate sightings to stay under D1's free
  write limit, ceilings are read from one KV value, and pass counts are worked out when the cached route is read.

## 6. What a real UTM system would add next

- **Remote ID:** drones broadcasting their own position, so drones can see other drones.
- **Strategic deconfliction:** operators file their intended volumes ahead of time, and conflicts are found before
  anyone flies.
- **Regional data:** the same design with Gulf data sources (region config + provider adapters).
