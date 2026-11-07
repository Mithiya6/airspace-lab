-- Ceiling evidence. sightings has one index, on observed_at: another index would double D1 writes.

CREATE TABLE cells (
  cell_key TEXT PRIMARY KEY,
  west REAL NOT NULL,
  south REAL NOT NULL,
  ceiling_agl_m REAL NOT NULL,
  ground_msl_m REAL NOT NULL
);

CREATE TABLE sightings (
  observed_at INTEGER NOT NULL,
  cell_key TEXT NOT NULL,
  icao24 TEXT NOT NULL,
  altitude_m REAL NOT NULL
);

CREATE INDEX sightings_observed_at ON sightings (observed_at);

CREATE TABLE collection_runs (
  run_at INTEGER PRIMARY KEY,
  ok INTEGER NOT NULL CHECK (ok IN (0, 1)),
  aircraft INTEGER NOT NULL,
  stored INTEGER NOT NULL,
  error TEXT
);
