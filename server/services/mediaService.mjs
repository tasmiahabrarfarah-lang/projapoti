import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SERVER_CONFIG } from '../config.mjs';
import { HttpError } from '../utils/http.mjs';

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4MB

const ALLOWED_SIGNATURES = [
  {
    ext: '.jpg',
    mime: 'image/jpeg',
    match: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  {
    ext: '.png',
    mime: 'image/png',
    match: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a,
  },
  {
    ext: '.webp',
    mime: 'image/webp',
    match: (buf) =>
      buf.length >= 12 &&
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP',
  },
];

async function uploadBufferToVercelBlob({ storedName, buffer, mime }) {
  const endpoint = `https://blob.vercel-storage.com/projapoti/${encodeURIComponent(
    storedName
  )}?access=public`;

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${SERVER_CONFIG.blobToken}`,
      'x-api-version': '13',
      'x-content-type': mime,
      'x-add-random-suffix': '1',
      'Content-Type': mime,
    },
    body: buffer,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.url !== 'string') {
    throw new HttpError(
      502,
      typeof data.error?.message === 'string'
        ? `Vercel Blob upload failed: ${data.error.message}`
        : 'Unable to upload image to Vercel Blob storage.',
      'BLOB_UPLOAD_FAILED'
    );
  }

  return {
    url: data.url,
    filename: storedName,
    mime,
    bytes: buffer.length,
    storage: 'vercel_blob',
  };
}

export async function saveUploadedImage({ base64Data, filename = 'image' }) {
  if (typeof base64Data !== 'string' || !base64Data.trim()) {
    throw new HttpError(400, 'Image payload is required.');
  }

  let cleanBase64 = base64Data.trim();
  const dataUriMatch = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(cleanBase64);
  if (dataUriMatch) {
    cleanBase64 = dataUriMatch[2];
  }

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0) {
    throw new HttpError(400, 'Uploaded image file is empty.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new HttpError(413, 'Image file exceeds the 4 MB upload limit.');
  }

  const detected = ALLOWED_SIGNATURES.find((sig) => sig.match(buffer));
  if (!detected) {
    throw new HttpError(
      400,
      'Unsupported image format. Please upload a valid JPG, PNG, or WEBP image.'
    );
  }

  const baseSafe =
    path
      .basename(String(filename || 'upload'), path.extname(String(filename || '')))
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 32)
      .toLowerCase() || 'img';
  const storedName = `${baseSafe}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${detected.ext}`;

  // Persistent cloud storage via Vercel Blob when BLOB_READ_WRITE_TOKEN is configured
  if (SERVER_CONFIG.blobToken) {
    return uploadBufferToVercelBlob({
      storedName,
      buffer,
      mime: detected.mime,
    });
  }

  // Local filesystem storage fallback for offline dev and automated tests
  fs.mkdirSync(SERVER_CONFIG.uploadsDir, { recursive: true });
  const fullPath = path.join(SERVER_CONFIG.uploadsDir, storedName);
  fs.writeFileSync(fullPath, buffer);

  return {
    url: `/api/media/${storedName}`,
    filename: storedName,
    mime: detected.mime,
    bytes: buffer.length,
    storage: 'local_disk',
  };
}

export function resolveUploadedMedia(filename) {
  if (!filename || typeof filename !== 'string') {
    throw new HttpError(404, 'Media file not found.');
  }
  const safeName = path.basename(filename);
  if (safeName !== filename || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    throw new HttpError(400, 'Invalid media filename.');
  }

  const fullPath = path.resolve(SERVER_CONFIG.uploadsDir, safeName);
  if (!fullPath.startsWith(SERVER_CONFIG.uploadsDir) || !fs.existsSync(fullPath)) {
    throw new HttpError(404, 'Media file not found.');
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mimeMap = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };

  return {
    fullPath,
    mime: mimeMap[ext] || 'application/octet-stream',
  };
}
