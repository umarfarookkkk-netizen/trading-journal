PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS journals (
    name TEXT PRIMARY KEY CHECK (name IN ('sample','USD','INR')),
    currency TEXT NOT NULL CHECK(currency IN ('USD','INR')),
    revision INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO journals(name,currency) VALUES
    ('sample','USD'), ('USD','USD'), ('INR','INR');

CREATE TABLE IF NOT EXISTS trades (
    journal TEXT NOT NULL REFERENCES journals(name),
    id TEXT NOT NULL,
    closed TEXT NOT NULL,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL CHECK (side IN ('Long','Short')),
    qty INTEGER NOT NULL CHECK (qty > 0),
    entry REAL NOT NULL,
    exit REAL NOT NULL,
    point REAL NOT NULL CHECK(point>0),
    fees REAL NOT NULL CHECK(fees>=0),
    risk REAL CHECK(risk>0),
    strategy TEXT NOT NULL,
    plan TEXT NOT NULL CHECK(plan IN ('Followed','Broken','Unrated')),
    mood TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (journal,id)
);
CREATE INDEX IF NOT EXISTS by_close ON trades(journal,closed,id);
CREATE INDEX IF NOT EXISTS by_strategy ON trades(journal,strategy);
