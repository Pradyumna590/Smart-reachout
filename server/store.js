import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { buildPgConfig, runMigrations } from './migrate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getDefaultDbPath() {
  return process.env.DB_PATH || path.join(__dirname, 'data', 'db.json');
}

export function createId(prefix = '') {
  const raw = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return prefix ? `${prefix}_${raw}` : raw;
}

export function emptyDb() {
  return {
    users: [],
    sessions: [],
    resources: [],
    crops: [],
    market: [],
    schemes: [],
    forum: [],
    questions: [],
    events: [],
    equipment: [],
  };
}

export class JsonStore {
  constructor(dbPath = getDefaultDbPath()) {
    this.kind = 'json';
    this.dbPath = dbPath;
    this.dir = path.dirname(dbPath);
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
  }

  async init() {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
  }

  async exists() {
    return fs.existsSync(this.dbPath);
  }

  async read() {
    if (!fs.existsSync(this.dbPath)) {
      return emptyDb();
    }
    const raw = fs.readFileSync(this.dbPath, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...emptyDb(), ...parsed };
  }

  async write(data) {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
    const tmpPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  async update(mutator) {
    const data = await this.read();
    const result = await mutator(data);
    await this.write(data);
    return result;
  }

  async close() {}
}

export class PostgresStore {
  constructor(databaseUrl = process.env.DATABASE_URL) {
    this.kind = 'postgres';
    this.databaseUrl = databaseUrl;
    this.pool = new pg.Pool(buildPgConfig(databaseUrl));
  }

  async init() {
    await runMigrations(this.databaseUrl);
  }

  async exists() {
    const res = await this.pool.query('SELECT 1 FROM app_state WHERE name = $1', ['main']);
    return res.rowCount > 0;
  }

  async read() {
    const res = await this.pool.query('SELECT data FROM app_state WHERE name = $1', ['main']);
    if (res.rowCount === 0) return emptyDb();
    return { ...emptyDb(), ...res.rows[0].data };
  }

  async write(data) {
    await this.pool.query(
      `INSERT INTO app_state (name, data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (name) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      ['main', JSON.stringify(data)]
    );
  }

  async update(mutator) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO app_state (name, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (name) DO NOTHING`,
        ['main', JSON.stringify(emptyDb())]
      );
      const res = await client.query('SELECT data FROM app_state WHERE name = $1 FOR UPDATE', ['main']);
      const current = { ...emptyDb(), ...(res.rows[0]?.data || {}) };
      const result = await mutator(current);
      await client.query(
        `UPDATE app_state SET data = $2::jsonb, updated_at = NOW() WHERE name = $1`,
        ['main', JSON.stringify(current)]
      );
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close() {
    await this.pool.end();
  }
}

export function createStore({ dbPath, databaseUrl } = {}) {
  const url = databaseUrl !== undefined ? databaseUrl : (dbPath ? '' : process.env.DATABASE_URL);
  if (url) {
    return new PostgresStore(url);
  }
  return new JsonStore(dbPath || getDefaultDbPath());
}

export function cleanText(value, maxLen = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function cleanUrl(value) {
  const s = cleanText(value, 500);
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
}
