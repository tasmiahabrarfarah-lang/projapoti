import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { SERVER_CONFIG } from '../config.mjs';
import { openDatabase } from '../db/database.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');

function sha256Buffer(buffer) {
  const hash = crypto.createHash('sha256');
  hash.update(buffer);
  return hash.digest('hex');
}

function sha256File(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

export async function createBackup({
  backupRoot = path.join(projectRoot, 'backups'),
  dbPath,
  uploadsDir = SERVER_CONFIG.uploadsDir,
} = {}) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destDir = path.join(backupRoot, `projapoti-${stamp}`);
  fs.mkdirSync(destDir, { recursive: true });

  const resolvedDbPath = dbPath || SERVER_CONFIG.databasePath;
  const usingTurso = !dbPath && Boolean(SERVER_CONFIG.turso.url && SERVER_CONFIG.turso.authToken);
  let manifestDbInfo = {};

  if (usingTurso) {
    const db = openDatabase();
    try {
      const tables = await db.all(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC;`
      );
      const snapshot = {
        mode: 'turso_json_snapshot',
        exportedAt: new Date().toISOString(),
        tables: {},
      };
      for (const t of tables) {
        snapshot.tables[t.name] = await db.all(`SELECT * FROM "${t.name.replace(/"/g, '""')}";`);
      }
      const destJson = path.join(destDir, 'turso-snapshot.json');
      const payload = JSON.stringify(snapshot, null, 2);
      fs.writeFileSync(destJson, payload, 'utf8');
      manifestDbInfo = {
        mode: 'turso',
        snapshotFile: 'turso-snapshot.json',
        databaseSha256: sha256File(destJson),
        databaseBytes: fs.statSync(destJson).size,
        tableCount: tables.length,
      };
    } finally {
      await db.close();
    }
  } else {
    if (!fs.existsSync(resolvedDbPath)) {
      throw new Error(`Database file does not exist at ${resolvedDbPath}`);
    }
    const destDb = path.join(destDir, 'projapoti.db');
    const db = new DatabaseSync(resolvedDbPath);
    try {
      // Atomic online SQLite snapshot safe under active WAL traffic
      const escapedPath = destDb.replace(/'/g, "''");
      db.exec(`VACUUM INTO '${escapedPath}';`);
    } finally {
      db.close();
    }
    manifestDbInfo = {
      mode: 'local_sqlite',
      snapshotFile: 'projapoti.db',
      databaseSha256: sha256File(destDb),
      databaseBytes: fs.statSync(destDb).size,
    };
  }

  // Copy local uploaded media files if any exist (Vercel Blob assets live in Blob storage)
  const destUploads = path.join(destDir, 'uploads');
  let mediaFiles = 0;
  if (fs.existsSync(uploadsDir)) {
    fs.mkdirSync(destUploads, { recursive: true });
    for (const file of fs.readdirSync(uploadsDir)) {
      const src = path.join(uploadsDir, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(destUploads, file));
        mediaFiles += 1;
      }
    }
  }

  const manifest = {
    createdAt: new Date().toISOString(),
    ...manifestDbInfo,
    mediaFilesCopied: mediaFiles,
  };
  fs.writeFileSync(path.join(destDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  return { backupDir: destDir, ...manifest };
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const result = await createBackup();
  console.log('Projapoti backup completed:', JSON.stringify(result));
}
