import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { SERVER_CONFIG } from '../config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, 'migrations');

let dbInstance = null;
let dbInitPromise = null;

/**
 * Splits multi-statement SQL scripts cleanly on semicolons outside quotes & line comments.
 */
export function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }

    if (!inSingle && !inDouble && ch === '-' && next === '-') {
      inLineComment = true;
      current += ch;
      continue;
    }

    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        current += "''";
        i += 1;
        continue;
      }
      inSingle = !inSingle;
      current += ch;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }

    if (ch === ';' && !inSingle && !inDouble) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function encodeTursoArg(val) {
  if (val === null || val === undefined) {
    return { type: 'null' };
  }
  if (typeof val === 'boolean') {
    return { type: 'integer', value: val ? '1' : '0' };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { type: 'null' };
    return Number.isInteger(val)
      ? { type: 'integer', value: String(val) }
      : { type: 'float', value: val };
  }
  if (Buffer.isBuffer(val)) {
    return { type: 'blob', value: val.toString('base64') };
  }
  return { type: 'text', value: String(val) };
}

function decodeTursoCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer' || cell.type === 'float') return Number(cell.value);
  if (cell.type === 'blob') return Buffer.from(cell.value || '', 'base64');
  return String(cell.value ?? '');
}

function decodeTursoRows(resultObj) {
  const cols = resultObj?.cols || [];
  const rows = resultObj?.rows || [];
  return rows.map((row) => {
    const obj = {};
    for (let i = 0; i < cols.length; i += 1) {
      obj[cols[i].name] = decodeTursoCell(row[i]);
    }
    return obj;
  });
}

class LocalSqliteDatabase {
  constructor(dbPath) {
    const isMemory = dbPath === ':memory:';
    const resolved = isMemory ? ':memory:' : path.resolve(dbPath);
    if (!isMemory) {
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
    }
    this.driver = 'sqlite';
    this.raw = new DatabaseSync(resolved);
    this.raw.exec('PRAGMA foreign_keys = ON;');
    if (!isMemory) {
      this.raw.exec('PRAGMA journal_mode = WAL;');
    }
  }

  async get(sql, ...params) {
    return this.raw.prepare(sql).get(...params);
  }

  async all(sql, ...params) {
    return this.raw.prepare(sql).all(...params);
  }

  async run(sql, ...params) {
    return this.raw.prepare(sql).run(...params);
  }

  async exec(sql) {
    this.raw.exec(sql);
  }

  async transaction(fn) {
    this.raw.exec('BEGIN IMMEDIATE;');
    try {
      const result = await fn(this);
      this.raw.exec('COMMIT;');
      return result;
    } catch (err) {
      this.raw.exec('ROLLBACK;');
      throw err;
    }
  }

  async close() {
    this.raw.close();
  }
}

class TursoPipelineClient {
  constructor({ url, authToken }) {
    const cleanUrl = url.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
    this.pipelineUrl = `${cleanUrl.replace(/^libsql:\/\//i, 'https://')}/v2/pipeline`;
    this.authToken = String(authToken).trim().replace(/^['"]|['"]$/g, '');
    this.driver = 'turso';
  }

  async #pipeline(requests, baton = null) {
    const res = await fetch(this.pipelineUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ baton, requests }),
      signal: AbortSignal.timeout(15000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Turso HTTP error (${res.status})`);
    }

    const results = data.results || [];
    for (const item of results) {
      if (item.type === 'error') {
        throw new Error(item.error?.message || 'Turso SQL execution failed.');
      }
    }
    return data;
  }

  async #execute(sql, params = [], baton = null, closeStream = true) {
    const requests = [
      {
        type: 'execute',
        stmt: {
          sql,
          args: params.map(encodeTursoArg),
        },
      },
    ];
    if (closeStream) {
      requests.push({ type: 'close' });
    }
    const data = await this.#pipeline(requests, baton);
    return {
      baton: data.baton || null,
      result: data.results?.[0]?.response?.result || {},
    };
  }

  async get(sql, ...params) {
    const { result } = await this.#execute(sql, params, null, true);
    const rows = decodeTursoRows(result);
    return rows[0];
  }

  async all(sql, ...params) {
    const { result } = await this.#execute(sql, params, null, true);
    return decodeTursoRows(result);
  }

  async run(sql, ...params) {
    const { result } = await this.#execute(sql, params, null, true);
    return {
      changes: Number(result.affected_row_count || 0),
      lastInsertRowid: result.last_insert_rowid ?? null,
    };
  }

  async exec(sql) {
    const statements = splitSqlStatements(sql);
    if (statements.length === 0) return;
    const requests = statements.map((stmtSql) => ({
      type: 'execute',
      stmt: { sql: stmtSql, args: [] },
    }));
    requests.push({ type: 'close' });
    await this.#pipeline(requests, null);
  }

  async transaction(fn) {
    const start = await this.#execute('BEGIN IMMEDIATE;', [], null, false);
    let baton = start.baton;
    const client = this;

    const tx = {
      driver: 'turso',
      async get(sql, ...params) {
        const res = await client.#execute(sql, params, baton, false);
        baton = res.baton || baton;
        return decodeTursoRows(res.result)[0];
      },
      async all(sql, ...params) {
        const res = await client.#execute(sql, params, baton, false);
        baton = res.baton || baton;
        return decodeTursoRows(res.result);
      },
      async run(sql, ...params) {
        const res = await client.#execute(sql, params, baton, false);
        baton = res.baton || baton;
        return {
          changes: Number(res.result.affected_row_count || 0),
          lastInsertRowid: res.result.last_insert_rowid ?? null,
        };
      },
      async exec(sql) {
        const stmts = splitSqlStatements(sql);
        for (const s of stmts) {
          const res = await client.#execute(s, [], baton, false);
          baton = res.baton || baton;
        }
      },
    };

    try {
      const output = await fn(tx);
      await this.#pipeline(
        [{ type: 'execute', stmt: { sql: 'COMMIT;', args: [] } }, { type: 'close' }],
        baton
      );
      return output;
    } catch (err) {
      await this.#pipeline(
        [{ type: 'execute', stmt: { sql: 'ROLLBACK;', args: [] } }, { type: 'close' }],
        baton
      ).catch(() => null);
      throw err;
    }
  }

  async close() {
    // Stateless HTTPS requests; nothing persistent to close
  }
}

export function openDatabase(dbPath) {
  if (!dbPath && SERVER_CONFIG.turso.url && SERVER_CONFIG.turso.authToken) {
    console.log('[db] Using Turso database');
    return new TursoPipelineClient({
      url: SERVER_CONFIG.turso.url,
      authToken: SERVER_CONFIG.turso.authToken,
    });
  }
  console.warn(
    '[db] Using LOCAL SQLite file (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN not both set in this environment)'
  );
  return new LocalSqliteDatabase(dbPath || SERVER_CONFIG.databasePath);
}

export async function runMigrations(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const alreadyApplied = await db.get(
      'SELECT 1 AS applied FROM schema_migrations WHERE version = ?',
      file
    );
    if (alreadyApplied) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.run(
        'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
        file,
        new Date().toISOString()
      );
    });
  }
}

export async function getDatabase() {
  if (dbInstance) return dbInstance;
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      const db = openDatabase();
      await runMigrations(db);
      dbInstance = db;
      return db;
    })();
  }
  return dbInitPromise;
}
