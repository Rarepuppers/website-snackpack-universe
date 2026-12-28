CREATE TABLE game_circles(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL, emblem INTEGER NOT NULL, invite TEXT UNIQUE, until_at INTEGER,
 plan TEXT DEFAULT '[]', games TEXT DEFAULT '[]', created INTEGER NOT NULL
);
CREATE INDEX circle_owner ON game_circles(owner);
CREATE TABLE circle_players(
 circle TEXT NOT NULL REFERENCES game_circles(id) ON DELETE CASCADE,
 player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 seat TEXT NOT NULL UNIQUE, approved INTEGER NOT NULL, sharing INTEGER DEFAULT 0, since TEXT NOT NULL,
 PRIMARY KEY(circle,player)
);
CREATE INDEX circle_player ON circle_players(player);
CREATE TABLE arcade_cloud(
 player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, game TEXT NOT NULL,
 data TEXT NOT NULL, rev INTEGER NOT NULL, saved INTEGER NOT NULL, PRIMARY KEY(player,game)
);
CREATE TABLE arcade_archive(
 player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, match TEXT NOT NULL REFERENCES arcade_turns(id) ON DELETE CASCADE,
 PRIMARY KEY(player,match)
);
CREATE TABLE circle_nights(
 circle TEXT NOT NULL REFERENCES game_circles(id) ON DELETE CASCADE, player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 played INTEGER NOT NULL, rounds INTEGER NOT NULL, games TEXT NOT NULL, PRIMARY KEY(circle,player,played)
);
CREATE INDEX night_date ON circle_nights(played);
CREATE TABLE circle_scores(
 player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, game TEXT NOT NULL, day TEXT NOT NULL,
 points INTEGER NOT NULL, PRIMARY KEY(player,day,game)
);
