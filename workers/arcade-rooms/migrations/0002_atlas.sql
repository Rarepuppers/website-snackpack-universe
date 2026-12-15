-- Removing a profile removes its private save. A new link gets a new generation.
CREATE TABLE atlas_saves (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  generation TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  snapshot TEXT,
  updated INTEGER
);
