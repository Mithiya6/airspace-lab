-- QNH-corrected height next to pressure altitude. Old rows keep NULL and aggregate falls back to altitude_m.

ALTER TABLE sightings ADD COLUMN altitude_qnh_m REAL NULL;

ALTER TABLE collection_runs ADD COLUMN altimeter_pa REAL NULL;
ALTER TABLE collection_runs ADD COLUMN altimeter_icao TEXT NULL;
