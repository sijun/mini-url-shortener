import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

function ensureParentDir(filePath) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
}

export function openDb({ dbPath }) {
  ensureParentDir(dbPath);
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS links (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      target_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT,
      click_count INTEGER NOT NULL DEFAULT 0,
      last_clicked_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_links_created_at ON links(created_at);
    CREATE INDEX IF NOT EXISTS idx_links_expires_at ON links(expires_at);
  `);

  return db;
}

export function nowIso() {
  return new Date().toISOString();
}

export function addDaysIso(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

