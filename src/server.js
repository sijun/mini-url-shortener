import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';
import { openDb, nowIso, addDaysIso } from './db.js';
import { createLinkSchema, parseJson } from './validate.js';

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const DB_PATH = process.env.DB_PATH || './data/shortener.db';
const DEFAULT_TTL_DAYS = process.env.DEFAULT_TTL_DAYS ? Number(process.env.DEFAULT_TTL_DAYS) : null;

const db = openDb({ dbPath: DB_PATH });

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(morgan('tiny'));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, 'public');
app.use('/assets', express.static(path.join(publicDir, 'assets')));

function isExpired(row) {
  if (!row?.expires_at) return false;
  return new Date(row.expires_at).getTime() <= Date.now();
}

function publicLink(slug) {
  return `${BASE_URL}/${slug}`;
}

function parseIntParam(value, { min, max, fallback }) {
  const n = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

app.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.post('/api/links', async (req, res, next) => {
  try {
    const body = await parseJson(req);
    const input = createLinkSchema.parse(body);

    const slug = input.slug ?? nanoid(7);
    const createdAt = nowIso();
    const expiresAt =
      input.expiresAt ??
      (DEFAULT_TTL_DAYS && Number.isFinite(DEFAULT_TTL_DAYS) ? addDaysIso(DEFAULT_TTL_DAYS) : null);

    const id = nanoid(12);

    try {
      db.prepare(
        `INSERT INTO links (id, slug, target_url, created_at, expires_at)
         VALUES (@id, @slug, @target_url, @created_at, @expires_at)`
      ).run({
        id,
        slug,
        target_url: input.url,
        created_at: createdAt,
        expires_at: expiresAt
      });
    } catch (e) {
      if (String(e?.message || '').includes('UNIQUE')) {
        return res.status(409).json({ error: 'slug already exists' });
      }
      throw e;
    }

    res.status(201).json({
      id,
      slug,
      url: input.url,
      shortUrl: publicLink(slug),
      createdAt,
      expiresAt
    });
  } catch (e) {
    if (e?.name === 'ZodError') {
      return res.status(400).json({ error: 'validation error', issues: e.issues });
    }
    next(e);
  }
});

app.get('/api/links', (req, res) => {
  const limit = parseIntParam(req.query.limit, { min: 1, max: 200, fallback: 50 });
  const offset = parseIntParam(req.query.offset, { min: 0, max: 1_000_000, fallback: 0 });
  const includeExpired = String(req.query.includeExpired || '') === '1';

  const where = includeExpired ? '' : 'WHERE (expires_at IS NULL OR expires_at > ?)';
  const params = includeExpired ? [] : [nowIso()];

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS c FROM links ${where}`)
    .get(...params);

  const rows = db
    .prepare(
      `SELECT id, slug, target_url, created_at, expires_at, click_count, last_clicked_at
         FROM links
         ${where}
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  res.json({
    total: Number(totalRow?.c || 0),
    limit,
    offset,
    items: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      url: r.target_url,
      shortUrl: publicLink(r.slug),
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      clickCount: r.click_count,
      lastClickedAt: r.last_clicked_at
    }))
  });
});

app.get('/api/links/:slug', (req, res) => {
  const slug = String(req.params.slug || '');
  const row = db.prepare('SELECT * FROM links WHERE slug = ?').get(slug);
  if (!row) return res.status(404).json({ error: 'not found' });
  if (isExpired(row)) return res.status(410).json({ error: 'expired' });

  res.json({
    id: row.id,
    slug: row.slug,
    url: row.target_url,
    shortUrl: publicLink(row.slug),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    clickCount: row.click_count,
    lastClickedAt: row.last_clicked_at
  });
});

app.get('/:slug', (req, res) => {
  const slug = String(req.params.slug || '');
  if (!slug || slug.startsWith('api') || slug === 'health') return res.status(404).send('not found');

  const row = db.prepare('SELECT * FROM links WHERE slug = ?').get(slug);
  if (!row) return res.status(404).send('not found');
  if (isExpired(row)) return res.status(410).send('expired');

  db.prepare(
    `UPDATE links
       SET click_count = click_count + 1,
           last_clicked_at = ?
     WHERE slug = ?`
  ).run(nowIso(), slug);

  res.redirect(302, row.target_url);
});

app.use((err, req, res, next) => {
  const status = Number(err?.status) || 500;
  const message = status >= 500 ? 'internal error' : String(err?.message || 'error');
  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error(err);
  }
  res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`listening on ${BASE_URL}`);
  // eslint-disable-next-line no-console
  console.log(`db: ${DB_PATH}`);
});

