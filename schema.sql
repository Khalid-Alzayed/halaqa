-- جداول قاعدة البيانات: نفّذها مرة وحدة من D1 Console
CREATE TABLE IF NOT EXISTS docs (
  path    TEXT PRIMARY KEY,
  parent  TEXT NOT NULL,
  date    TEXT,
  data    TEXT NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_docs_parent_date ON docs(parent, date);
CREATE TABLE IF NOT EXISTS auth (
  token_hash TEXT PRIMARY KEY,
  tid        TEXT NOT NULL,
  admin      INTEGER NOT NULL DEFAULT 0,
  created    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_tid ON auth(tid);
