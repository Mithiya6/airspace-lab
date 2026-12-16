-- Daily roll-up for 7 d / 30 d ceiling-evidence windows (E4).
-- day is UTC calendar date YYYY-MM-DD.

CREATE TABLE daily_cells (
  day TEXT NOT NULL,
  cell_key TEXT NOT NULL,
  passes INTEGER NOT NULL,
  surface_passes INTEGER NOT NULL,
  aircraft INTEGER NOT NULL,
  lowest_agl_m REAL NOT NULL,
  last_seen INTEGER NOT NULL,
  minutes_collected INTEGER NOT NULL,
  PRIMARY KEY (day, cell_key)
);

CREATE TABLE daily_coverage (
  day TEXT PRIMARY KEY,
  minutes_collected INTEGER NOT NULL,
  passes_qnh INTEGER NOT NULL,
  passes_pressure INTEGER NOT NULL,
  qnh_icao TEXT
);
