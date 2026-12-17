import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { SERVER_CONFIG } from '../config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

export function restoreBackup({
  backupDir,
  targetDbPath = SERVER_CONFIG.databasePath,
  targetUploadsDir = SERVER_CONFIG.uploadsDir,
} = {}) {
  if (!backupDir) {
    throw new Error('Specify --from <backup-directory>');
  }
  const resolvedBackup = path.resolve(projectRoot, backupDir);
  const srcTursoJson = path.join(resolvedBackup, 'turso-snapshot.json');
  const srcDb = path.join(resolvedBackup, 'projapoti.db');

  if (!fs.existsSync(srcDb) && fs.existsSync(srcTursoJson)) {
    throw new Error(
      `Found Turso JSON snapshot at ${srcTursoJson}. For Turso production databases, use Turso point-in-time recovery (turso db recover) or replay the verified snapshot intentionally.`
    );
  }
  if (!fs.existsSync(srcDb)) {
    throw new Error(`No projapoti.db found inside ${resolvedBackup}`);
  }

  const manifestPath = path.join(resolvedBackup, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.databaseSha256 && sha256File(srcDb) !== manifest.databaseSha256) {
      throw new Error('Backup checksum verification failed (manifest mismatch).');
    }
  }

  // Run SQLite integrity check before overwriting target database
  const checkDb = new DatabaseSync(srcDb, { readOnly: true });
  try {
    const integrity = checkDb.prepare('PRAGMA integrity_check;').get();
    if (!integrity || integrity.integrity_check !== 'ok') {
      throw new Error('SQLite integrity_check failed on backup snapshot.');
    }
  } finally {
    checkDb.close();
  }

  fs.mkdirSync(path.dirname(targetDbPath), { recursive: true });
  if (fs.existsSync(targetDbPath)) {
    fs.copyFileSync(targetDbPath, `${targetDbPath}.pre-restore.bak`);
  }
  fs.copyFileSync(srcDb, targetDbPath);

  const srcUploads = path.join(resolvedBackup, 'uploads');
  let restoredMedia = 0;
  if (fs.existsSync(srcUploads)) {
    fs.mkdirSync(targetUploadsDir, { recursive: true });
    for (const file of fs.readdirSync(srcUploads)) {
      const src = path.join(srcUploads, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(targetUploadsDir, file));
        restoredMedia += 1;
      }
    }
  }

  return { restoredFrom: resolvedBackup, targetDbPath, restoredMedia };
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const idx = process.argv.indexOf('--from');
  const fromDir = idx !== -1 ? process.argv[idx + 1] : '';
  const result = restoreBackup({ backupDir: fromDir });
  console.log('Projapoti restore completed:', JSON.stringify(result));
}
