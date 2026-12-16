-- Which airfield (ident) is near this cell centre, if any. Filled at seed; used to split surface vs other passes.

ALTER TABLE cells ADD COLUMN near_airport TEXT NULL;
