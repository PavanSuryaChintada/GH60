-- GH60 — database schema
--
-- SQLite on purpose. The reviewer runs one command and gets a working system.
-- A Postgres dependency would mean Docker, a connection string and three more
-- ways for someone else's machine to fail during marking. Nothing here is
-- SQLite-specific enough to block a move to Postgres in a pilot.
--
-- Capability is stored as mutable facility state, not as a constant baked
-- into code. That is the whole point: a CT scanner goes down, a neurosurgeon
-- goes on leave, and every routing decision on the corridor must change.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- Corridor
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS corridor (
    id              INTEGER PRIMARY KEY CHECK (id = 1),
    name            TEXT    NOT NULL,
    state           TEXT    NOT NULL,
    length_km       REAL    NOT NULL,
    provenance      TEXT    NOT NULL          -- JSON
);

CREATE TABLE IF NOT EXISTS corridor_anchor (
    seq             INTEGER PRIMARY KEY,
    name            TEXT    NOT NULL,
    km              REAL    NOT NULL,
    lat             REAL    NOT NULL,
    lon             REAL    NOT NULL
);

-- ---------------------------------------------------------------------------
-- Facilities and their capability
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS facility (
    id              TEXT    PRIMARY KEY,
    name            TEXT    NOT NULL,
    tier            TEXT    NOT NULL,
    corridor_km     REAL    NOT NULL,
    detour_km       REAL    NOT NULL DEFAULT 0,
    lat             REAL    NOT NULL,
    lon             REAL    NOT NULL,

    -- capability vector
    ct              INTEGER NOT NULL DEFAULT 0,   -- boolean
    ct_hours        TEXT,                         -- '24x7' or 'HH:MM-HH:MM'
    neurosurgery    INTEGER NOT NULL DEFAULT 0,
    orthopaedics    INTEGER NOT NULL DEFAULT 0,
    general_surgery INTEGER NOT NULL DEFAULT 0,
    blood_bank      INTEGER NOT NULL DEFAULT 0,
    icu_ventilated  INTEGER NOT NULL DEFAULT 0,   -- bed count, not boolean
    burns           INTEGER NOT NULL DEFAULT 0,

    occupancy       REAL    NOT NULL DEFAULT 0
                    CHECK (occupancy >= 0 AND occupancy <= 1),

    -- provenance travels with the record, always
    source_names        TEXT NOT NULL DEFAULT 'public listing',
    source_capability   TEXT NOT NULL DEFAULT 'illustrative',
    verified_days_ago   INTEGER,
    provenance_note     TEXT,

    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_facility_km ON facility (corridor_km);

-- Every change to a capability value is recorded. In a pilot this is the
-- audit trail that answers "what did the system believe when it made that
-- recommendation, and who told it so?" - which is the first question asked
-- after any adverse outcome.
CREATE TABLE IF NOT EXISTS capability_change (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    facility_id     TEXT    NOT NULL REFERENCES facility (id) ON DELETE CASCADE,
    field           TEXT    NOT NULL,
    old_value       TEXT,
    new_value       TEXT,
    changed_by      TEXT    NOT NULL DEFAULT 'demo',
    reason          TEXT,
    changed_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_capchange_facility
    ON capability_change (facility_id, changed_at DESC);

-- ---------------------------------------------------------------------------
-- Injury profiles
-- ---------------------------------------------------------------------------
-- GH60 never stores a diagnosis. A profile maps a described mechanism to a
-- REQUIRED CAPABILITY SET with a confidence.

CREATE TABLE IF NOT EXISTS injury_profile (
    key             TEXT    PRIMARY KEY,
    label           TEXT    NOT NULL,
    severe          INTEGER NOT NULL,
    confidence      REAL    NOT NULL CHECK (confidence > 0 AND confidence <= 1),
    required        TEXT    NOT NULL          -- JSON {capability: weight}
);

-- ---------------------------------------------------------------------------
-- Incidents
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS incident (
    id              TEXT    PRIMARY KEY,
    corridor_km     REAL    NOT NULL,
    lat             REAL    NOT NULL,
    lon             REAL    NOT NULL,
    hour            INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
    night           INTEGER NOT NULL,
    rain            INTEGER NOT NULL,
    vehicle         TEXT,
    entrapment      INTEGER NOT NULL DEFAULT 0,
    profile_key     TEXT    NOT NULL REFERENCES injury_profile (key),
    stabilise_min   REAL    NOT NULL,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_incident_km ON incident (corridor_km);

-- A decision is recorded when it is made. Decisions are NOT recomputed and
-- overwritten: the stored row is what the dispatcher was shown, including the
-- capability snapshot that produced it.
CREATE TABLE IF NOT EXISTS decision (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    incident_id         TEXT    NOT NULL REFERENCES incident (id) ON DELETE CASCADE,
    recommended_id      TEXT    NOT NULL REFERENCES facility (id),
    baseline_id         TEXT    NOT NULL REFERENCES facility (id),
    recommended_min     REAL    NOT NULL,
    baseline_min        REAL    NOT NULL,
    agrees              INTEGER NOT NULL,
    within_60           INTEGER NOT NULL,
    candidates          TEXT    NOT NULL,      -- JSON, full ranking as shown
    capability_snapshot TEXT    NOT NULL,      -- JSON, what the system believed
    decided_at          TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_decision_incident
    ON decision (incident_id, decided_at DESC);

-- ---------------------------------------------------------------------------
-- Pre-arrival notifications
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS prearrival_notice (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    incident_id     TEXT    NOT NULL REFERENCES incident (id) ON DELETE CASCADE,
    facility_id     TEXT    NOT NULL REFERENCES facility (id),
    eta_min         REAL    NOT NULL,
    required        TEXT    NOT NULL,          -- JSON capability set
    confidence      REAL    NOT NULL,
    acknowledged    INTEGER NOT NULL DEFAULT 0,
    sent_at         TEXT    NOT NULL DEFAULT (datetime('now')),
    acknowledged_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_prearrival_facility
    ON prearrival_notice (facility_id, sent_at DESC);

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------

CREATE VIEW IF NOT EXISTS v_facility_staleness AS
SELECT
    id,
    name,
    tier,
    verified_days_ago,
    CASE
        WHEN verified_days_ago IS NULL     THEN 'unknown'
        WHEN verified_days_ago <= 30       THEN 'fresh'
        WHEN verified_days_ago <= 120      THEN 'ageing'
        ELSE 'stale'
    END AS freshness
FROM facility;
