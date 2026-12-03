-- Optional arcade profiles. See src/accounts.js and /privacy/arcade/.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  sub_hash TEXT NOT NULL UNIQUE,
  adj TEXT NOT NULL,
  noun TEXT NOT NULL,
  num INTEGER NOT NULL,
  avatar TEXT NOT NULL,
  badge TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_day INTEGER NOT NULL DEFAULT 0,
  days_played INTEGER NOT NULL DEFAULT 0,
  online_wins INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE stats (
  user_id TEXT NOT NULL,
  game TEXT NOT NULL,
  starts INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  last_start INTEGER NOT NULL DEFAULT 0,
  last_win INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, game)
);

CREATE TABLE unlocks (
  user_id TEXT NOT NULL,
  item TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, item)
);
