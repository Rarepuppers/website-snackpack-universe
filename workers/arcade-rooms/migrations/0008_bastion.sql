CREATE TABLE bastion_saves (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  previous TEXT,
  updated INTEGER NOT NULL
);
