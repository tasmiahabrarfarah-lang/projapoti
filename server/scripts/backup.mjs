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

export function createBackup({
  backupRoot = path.join(projectRoot, 'backups'),
  dbPath = SERVER_CONFIG.databasePath,
  uploadsDir = SERVER_CONFIG.uploadsDir,
} = {}) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Database file does not exist at ${dbPath}`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destDir = path.join(backupRoot, `projapoti-${stamp}`);
  fs.mkdirSync(destDir, { recursive: true });

  const destDb = path.join(destDir, 'projapoti.db');
  const db = new DatabaseSync(dbPath);
  try {
    // Atomic online SQLite snapshot safe under active WAL traffic
    const escapedPath = destDb.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}';`);
  } finally {
    db.close();
  }

  // Copy uploaded media files if any exist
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
    databaseSha256: sha256File(destDb),
    databaseBytes: fs.statSync(destDb).size,
    mediaFilesCopied: mediaFiles,
  };
  fs.writeFileSync(path.join(destDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  return { backupDir: destDir, ...manifest };
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const result = createBackup();
  console.log('Projapoti backup completed:', JSON.stringify(result));
}
