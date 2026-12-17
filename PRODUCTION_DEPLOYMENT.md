# Projapoti (প্রজাপতি) — Production Deployment & Operations Guide

## 1. Recommended Production Hosting Architecture

Projapoti runs a **React + Vite SPA** built into `dist/` and served directly by a **Node.js 24+ HTTP server** (`server/index.mjs`) backed by **native SQLite (`node:sqlite` + WAL mode)** and local disk media storage (`./uploads/`).

Because SQLite and uploaded images (`./uploads/`) require **persistent filesystem storage across requests and restarts**:
- **Recommended platforms**: **Railway** (with a Persistent Volume mounted at `/app/storage`), **Render** (Persistent Disk), **Fly.io** (Persistent Volume), or a **Linux VPS (Ubuntu + PM2 + Nginx/Caddy + Cloudflare)**.
- **Vercel caveat**: Standard Vercel Serverless Functions have an ephemeral filesystem and cannot persist SQLite writes or uploaded images in `./uploads/`. Only use Vercel for static hosting if you replace `server/db/` and `server/services/mediaService.mjs` with managed remote Postgres and object storage (e.g., S3 / Cloudflare R2).

---

## 2. Environment Separation & Variables

Maintain distinct `.env` files for **Development**, **Staging**, and **Production** (never commit `.env` to Git; copy from `.env.example`):

### Mandatory Backend Variables (Production)
- `NODE_ENV=production`
- `FORCE_HTTPS=true` (when behind Nginx/Caddy/Cloudflare TLS termination forwarding `X-Forwarded-Proto`)
- `PORT=4000`
- `APP_ORIGIN=https://yourdomain.com` (used for canonical callbacks, CORS, reset links, and `sitemap.xml`)
- `SESSION_SECRET=<random 64-char hex secret>` (server refuses production boot without this)
- `DATABASE_PATH=/var/lib/projapoti/projapoti.db` (or persistent volume path)
- `UPLOADS_DIR=/var/lib/projapoti/uploads`

### Initial Owner Account (Do Not Hardcode in Repo)
Run once on the production host (or pass `ADMIN_SEED_*` on first boot):
```bash
npm run admin:create -- --email owner@yourdomain.com --password "YourStrongPassword123" --name "Projapoti Owner"
```

### Optional Email & Merchant Gateways
- **SMTP**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- **bKash Tokenized Checkout**: `BKASH_BASE_URL`, `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`
- **SSLCommerz**: `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWD`, `SSLCOMMERZ_IS_SANDBOX=false`
- **Nagad / Rocket**: `NAGAD_*`, `ROCKET_*`

### Optional Public Build-Time Analytics / Search Console
- `VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX`
- `VITE_GSC_VERIFICATION=<google-site-verification-token>`

---

## 3. Production Build & Startup Steps

```bash
npm ci
npm run db:seed       # Initializes empty database & preserves existing records
npm run build         # Type-checks TypeScript & builds optimized chunks into dist/
NODE_ENV=production node server/index.mjs
```
Note: `npm run db:seed` runs idempotent catalog seeding only when empty and skips existing customer/admin/order tables. **Do not copy test transactions into production.**

---

## 4. Custom Domain, DNS & HTTPS Setup

1. Point your apex domain (`@`) A/AAAA record (or `www` CNAME) to your production server / load balancer IP.
2. Terminate HTTPS via **Caddy**, **Nginx + Certbot**, or **Cloudflare SSL (Full Strict)** proxying to `http://127.0.0.1:4000`, forwarding:
   - `X-Forwarded-For` (for rate limiting)
   - `X-Forwarded-Proto https` (for `FORCE_HTTPS=true` redirects & HSTS)
3. Verify `/api/health` returns `200 OK` (`database: "connected"`, `uploadsWritable: true`).
4. Register `https://yourdomain.com/sitemap.xml` in Google Search Console.

---

## 5. Backups & Disaster Recovery

- **Create online atomic snapshot (safe while server is running)**:
  ```bash
  npm run db:backup
  ```
  Generates `backups/projapoti-<timestamp>/projapoti.db`, copies `uploads/`, and writes SHA-256 checksum metadata (`manifest.json`).
- **Recommended schedule**: Automate daily `npm run db:backup` via cron/systemd timer and sync `backups/` off-host (e.g., encrypted S3/Backblaze B2/Google Drive) retaining 30 daily snapshots.
- **Restore & Verify**:
  ```bash
  # Stop application server before replacing live SQLite DB
  npm run db:restore -- --from backups/projapoti-2026-12-17T...
  ```
  `restore.mjs` verifies SHA-256 checksums + `PRAGMA integrity_check` before restoring and keeps `.pre-restore.bak`.

---

## 6. Ongoing Maintenance Plan
- Run `npm audit` weekly on a connected host and apply security patches promptly.
- Monitor `/api/health` uptime and review `[Projapoti API Error]` server logs.
- Periodically review Admin Activity Logs and Low-Stock alerts inside `/admin`.
