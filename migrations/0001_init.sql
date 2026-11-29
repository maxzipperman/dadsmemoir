CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'owner',
  url TEXT,
  url_key TEXT UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  site_name TEXT,
  shared_by TEXT,
  post_text TEXT,
  story_url TEXT,
  body_text TEXT,
  summary TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX idx_articles_created ON articles(created_at DESC);

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL REFERENCES articles(id),
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX idx_comments_article ON comments(article_id, created_at);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'owner',
  seed_kind TEXT NOT NULL CHECK (seed_kind IN ('prompt','article','gap','open')),
  seed_ref TEXT,
  opening_question TEXT NOT NULL,
  no_pushback INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  ended_at TEXT,
  story_id TEXT
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  role TEXT NOT NULL CHECK (role IN ('partner','him')),
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  seq INTEGER NOT NULL
);
CREATE INDEX idx_messages_conv ON messages(conversation_id, seq);

CREATE TABLE stories (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'owner',
  title TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  conversation_id TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','final')),
  needs_review INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE themes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  merged_into TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE item_themes (
  theme_id TEXT NOT NULL REFERENCES themes(id),
  item_kind TEXT NOT NULL CHECK (item_kind IN ('article','story')),
  item_id TEXT NOT NULL,
  PRIMARY KEY (theme_id, item_kind, item_id)
);

CREATE TABLE syntheses (
  id TEXT PRIMARY KEY,
  theme_id TEXT NOT NULL REFERENCES themes(id),
  version INTEGER NOT NULL,
  body_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (theme_id, version)
);

CREATE TABLE chapters (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'owner',
  title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  draft_text TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE chapter_items (
  chapter_id TEXT NOT NULL REFERENCES chapters(id),
  position INTEGER NOT NULL,
  item_kind TEXT NOT NULL CHECK (item_kind IN ('story','synthesis')),
  item_id TEXT NOT NULL,
  PRIMARY KEY (chapter_id, position)
);

CREATE TABLE chapter_versions (
  id TEXT PRIMARY KEY,
  chapter_id TEXT NOT NULL REFERENCES chapters(id),
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE prompts (
  id INTEGER PRIMARY KEY,
  category TEXT NOT NULL,
  prompt_text TEXT NOT NULL
);

CREATE TABLE profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  text TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE ai_usage (
  id TEXT PRIMARY KEY,
  month TEXT NOT NULL,
  tier TEXT NOT NULL,
  purpose TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_usage_month ON ai_usage(month);

CREATE TABLE login_codes (
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  renewed_at TEXT NOT NULL
);

CREATE VIRTUAL TABLE search_index USING fts5(kind, item_id UNINDEXED, title, body);
