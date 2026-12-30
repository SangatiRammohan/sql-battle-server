CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL, password_hash TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE, token_version INT NOT NULL DEFAULT 0,
  xp INT NOT NULL DEFAULT 0, unlocked_level INT NOT NULL DEFAULT 1,
  streak INT NOT NULL DEFAULT 0, last_active DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS guide_done BOOLEAN NOT NULL DEFAULT FALSE; -- has seen the first guide
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS blocked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS temp_until TIMESTAMPTZ; -- set while the player has a temporary password from an admin
CREATE UNIQUE INDEX IF NOT EXISTS users_name ON users (lower(username));
-- Questions are made new for each play and removed after a while.
CREATE TABLE IF NOT EXISTS questions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  world INT NOT NULL, pattern TEXT NOT NULL, skill TEXT NOT NULL, topic TEXT NOT NULL, prompt TEXT NOT NULL, hint TEXT NOT NULL,
  tables JSONB NOT NULL, hidden JSONB NOT NULL, answer_sql TEXT NOT NULL, ordered BOOLEAN NOT NULL, fixed_cols BOOLEAN NOT NULL,
  tiles JSONB NOT NULL, expected JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS questions_age ON questions (created_at);
CREATE TABLE IF NOT EXISTS patterns_off (pattern TEXT PRIMARY KEY, reason TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS runs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('level', 'practice', 'skip')), level INT,
  question_ids BIGINT[] NOT NULL, pos INT NOT NULL DEFAULT 0,
  mistakes INT NOT NULL DEFAULT 0, hints INT NOT NULL DEFAULT 0, hinted BOOLEAN NOT NULL DEFAULT FALSE, shown BOOLEAN NOT NULL DEFAULT FALSE,
  done BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS runs_user ON runs (user_id, done);
CREATE TABLE IF NOT EXISTS progress (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, level INT NOT NULL,
  stars INT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, level)
);
CREATE TABLE IF NOT EXISTS matches (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, band TEXT NOT NULL, mode TEXT NOT NULL,
  player1 BIGINT REFERENCES users(id) ON DELETE SET NULL, player2 BIGINT REFERENCES users(id) ON DELETE SET NULL,
  score1 INT NOT NULL, score2 INT NOT NULL, winner BIGINT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL, rounds JSONB NOT NULL, finished_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS solo BOOLEAN NOT NULL DEFAULT FALSE; -- against the computer, player2 is empty
CREATE INDEX IF NOT EXISTS matches_p1 ON matches (player1); CREATE INDEX IF NOT EXISTS matches_p2 ON matches (player2);
CREATE TABLE IF NOT EXISTS attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, question_id BIGINT REFERENCES questions(id) ON DELETE SET NULL, pattern TEXT NOT NULL,
  place TEXT NOT NULL, sql TEXT NOT NULL, result TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_user ON attempts (user_id, created_at);
CREATE TABLE IF NOT EXISTS xp_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INT NOT NULL, reason TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xp_events_week ON xp_events (created_at, user_id);
CREATE TABLE IF NOT EXISTS reports (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, question_id BIGINT NOT NULL REFERENCES questions(id), pattern TEXT NOT NULL,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL, reason TEXT NOT NULL, open BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS reports_once ON reports (question_id, user_id);
CREATE INDEX IF NOT EXISTS reports_open ON reports (pattern) WHERE open;
ALTER TABLE users ADD COLUMN IF NOT EXISTS city TEXT, ADD COLUMN IF NOT EXISTS region TEXT, ADD COLUMN IF NOT EXISTS country TEXT, -- only when the player agreed
  ADD COLUMN IF NOT EXISTS location_answer TEXT; -- 'yes' or 'no', so the game asks only once
CREATE INDEX IF NOT EXISTS attempts_age ON attempts (created_at);
-- What admins changed. Small: only a few lines are ever written.
CREATE TABLE IF NOT EXISTS admin_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, admin TEXT NOT NULL, type TEXT NOT NULL, data JSONB NOT NULL DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE matches ADD COLUMN IF NOT EXISTS random BOOLEAN NOT NULL DEFAULT FALSE; -- found by "Random player"
-- "Don't match me again". Works both ways, and only for random battles.
CREATE TABLE IF NOT EXISTS avoids (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, other_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (user_id, other_id)
);
CREATE INDEX IF NOT EXISTS avoids_other ON avoids (other_id);
