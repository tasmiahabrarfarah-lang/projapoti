# Projapoti — Production Deployment & Operations Guide

## 1. Production Hosting Architecture (Vercel + Render + Turso + Vercel Blob + Brevo)

Projapoti runs a split cloud architecture designed for Washington, D.C. & US nationwide e-commerce:
- **Frontend**: Static React + Vite SPA deployed on **Vercel** (`vercel.json` handles SPA route rewrites).
- **Backend API**: Node.js 24 HTTP server (`server/index.mjs`) deployed on **Render**.
- **Database**: **Turso** managed cloud SQLite accessed via Turso HTTP Pipeline API (`/v2/pipeline`) using `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (falls back to `node:sqlite` at `DATABASE_PATH` for local development).
- **Media Storage**: **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) for admin product & promotional image uploads (falls back to `./uploads` locally).
- **Transactional Email**: **Brevo SMTP** (`smtp-relay.brevo.com:587` with `STARTTLS`) for password resets and order confirmations.
- **Payments**: **Pay on Pickup / Local Delivery** out of the box, plus **Stripe Checkout** (`USD`) via `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.

---

## 2. Environment Variables

### Render Backend Service Variables
- `NODE_ENV=production`
- `FORCE_HTTPS=true`
- `CROSS_ORIGIN_COOKIES=true` (automatically enabled in production over HTTPS, setting `SameSite=None; Secure` cookies across Vercel ↔ Render)
- `APP_ORIGIN=https://your-vercel-app.vercel.app` (exact frontend origin without trailing slash; comma-separate multiple origins if needed for a custom domain)
- `SESSION_SECRET=<64+ char random hex secret>`
- `TURSO_DATABASE_URL=libsql://your-db-org.turso.io` (or `https://...`)
- `TURSO_AUTH_TOKEN=<turso-database-token>`
- `BLOB_READ_WRITE_TOKEN=<vercel-blob-read-write-token>`
- `COUNTRY_CODE=US`
- `CURRENCY_CODE=USD`
- `CURRENCY_SYMBOL=$`
- `SMTP_HOST=smtp-relay.brevo.com`
- `SMTP_PORT=587`
- `SMTP_SECURE=false`
- `SMTP_USER=<your-brevo-smtp-login>`
- `SMTP_PASS=<your-brevo-smtp-key>`
- `SMTP_FROM="Projapoti Boutique <verified-sender@yourdomain.com>"`
- `STRIPE_SECRET_KEY=sk_live_...` (optional; enables live card payments in USD)
- `STRIPE_WEBHOOK_SECRET=whsec_...` (optional; verifies Stripe webhooks)
- Optional initial owner seed on first boot: `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` (remove or keep safe after creation)

### Vercel Frontend Project Variables
- `VITE_API_BASE_URL=https://your-render-service.onrender.com` (exact Render URL, no trailing slash)
- Optional: `VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX`, `VITE_GSC_VERIFICATION=<token>`

---

## 3. Database Initialization, Seeding & Admin Setup

1. **Seed catalog & US delivery zones into Turso** (from local machine with `.env` pointing to Turso, or Render Shell):
   ```bash
   npm run db:seed            # Seeds tables when empty
   npm run db:seed -- --force # Resets catalog/delivery zones/settings to current USD US seed values
   ```
   *(If your database previously held BDT sample data, run `npm run db:seed -- --force` once to refresh catalog prices to USD and delivery zones to Washington DMV / US Standard / US Express.)*
2. **Create initial Owner / Super Admin**:
   ```bash
   npm run admin:create -- --email owner@yourdomain.com --password "YourStrongPassword123" --name "Projapoti Owner"
   ```

---

## 4. Deployment Commands

### Render Web Service
- **Build Command**: `npm ci && npm run build`
- **Start Command**: `node server/index.mjs`
- **Health Check Path**: `/api/health`

### Vercel Static Frontend
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

---

## 5. Verification Checklist After Deploy
1. Visit `https://your-render-service.onrender.com/api/health` and confirm `200 OK` (`database: "connected"`, `databaseMode: "turso"`, `mediaStorage: "vercel_blob"`).
2. Open your Vercel URL and confirm `/shop` loads products in `$` USD.
3. Log in or register an account and refresh the page to confirm cross-origin session cookies persist.
4. Log in to `/admin`, test uploading an image (verify returned URL is hosted on `*.public.blob.vercel-storage.com`), and test password reset email delivery via Brevo.

---

## 6. Backups & Maintenance
- Run `npm run db:backup` locally or against Turso to save a verified checksummed snapshot in `backups/` (`turso-snapshot.json` when using Turso, or `projapoti.db` locally).
- For production Turso databases, also use Turso's native point-in-time recovery.
- Run `npm audit` regularly and monitor `/api/health` uptime.
