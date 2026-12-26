import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_CONFIG } from './config.mjs';
import { getDatabase } from './db/database.mjs';
import { seedCatalog } from './db/seed.mjs';
import {
  US_STATES,
  createCustomerAddress,
  deleteCustomerAddress,
  listCustomerAddresses,
  listDeliveryZones,
  setDefaultCustomerAddress,
  updateCustomerAddress,
} from './services/addressService.mjs';
import { getAdminAnalytics } from './services/adminAnalyticsService.mjs';
import {
  createStaffAdmin,
  deleteAdminSession,
  getAuthenticatedAdmin,
  hasAdminPermission,
  listAdminActivityLogs,
  listAdmins,
  loginAdmin,
  requestAdminPasswordReset,
  resetAdminPasswordWithToken,
  seedAdminFromEnvIfConfigured,
  updateStaffAdminPermissions,
} from './services/adminAuthService.mjs';
import {
  archiveOrDeleteProduct,
  bulkOperateProducts,
  createAdminProduct,
  deleteOrDeactivateCategory,
  listAdminProducts,
  updateAdminProduct,
  upsertAdminCategory,
  upsertAdminCollection,
} from './services/adminCatalogService.mjs';
import {
  deleteAnnouncement,
  deletePromotionalBanner,
  getAdminCmsState,
  getPublicStorefrontConfig,
  listAdminDeliveryZones,
  resetInformationalStoreSettings,
  updateBusinessSettings,
  updateFeaturedCollectionsSetting,
  updateHeroSettings,
  updateStorefrontSettingsBundle,
  upsertAnnouncement,
  upsertDeliveryZone,
  upsertPromotionalBanner,
} from './services/adminCmsService.mjs';
import {
  getAdminCustomerDetails,
  listAdminCustomers,
  updateCustomerStatus,
} from './services/adminCustomerService.mjs';
import {
  adjustProductInventory,
  getInventoryOverview,
  listInventoryMovements,
} from './services/adminInventoryService.mjs';
import {
  getAdminOrderByNumber,
  listAdminOrders,
  updateAdminOrderStatus,
} from './services/adminOrderService.mjs';
import {
  changeCustomerPassword,
  deleteSession,
  getAuthenticatedCustomer,
  loginCustomer,
  registerCustomer,
  requestPasswordReset,
  resetPasswordWithToken,
  updateCustomerProfile,
} from './services/authService.mjs';
import {
  getProductBySlugFromDb,
  listCategories,
  listCollections,
  listProducts,
} from './services/catalogService.mjs';
import { subscribeNewsletter, submitContactMessage } from './services/communityService.mjs';
import {
  addCustomerCartItem,
  addCustomerWishlistItem,
  clearCustomerCart,
  getCustomerCart,
  getCustomerWishlist,
  removeCustomerCartItem,
  removeCustomerWishlistItem,
  syncGuestStateToCustomer,
  updateCustomerCartItem,
} from './services/customerStoreService.mjs';
import { resolveUploadedMedia, saveUploadedImage } from './services/mediaService.mjs';
import {
  cancelCustomerOrder,
  getAuthorizedOrder,
  handleGatewayCallback,
  listCustomerOrders,
  placeOrder,
  previewOrderPricing,
} from './services/orderService.mjs';
import { getPaymentCapabilities } from './services/paymentService.mjs';
import {
  buildSecurityHeaders,
  createRateLimiter,
  HttpError,
  parseCookies,
  readJsonBody,
  sendJson,
  serializeSessionCookie,
} from './utils/http.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

export function createProjapotiServer({ db } = {}) {
  let resolvedDb = db || null;

  const initPromise = (async () => {
    if (!resolvedDb) {
      resolvedDb = await getDatabase();
    }
    await seedCatalog(resolvedDb);
    try {
      await seedAdminFromEnvIfConfigured(resolvedDb);
    } catch (err) {
      console.warn('[Projapoti] Admin env seed skipped:', err.message);
    }
    return resolvedDb;
  })();

  const authRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 25 });
  const resetRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 8 });
  const orderRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 20 });
  const newsletterRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 15 });
  const contactRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 10 });

  const getClientIp = (req) =>
    req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'local';

  const getOptionalAuth = async (database, req) => {
    const cookies = parseCookies(req);
    const token = cookies[SERVER_CONFIG.sessionCookieName];
    return getAuthenticatedCustomer(database, token);
  };

  const requireAuth = async (database, req) => {
    const auth = await getOptionalAuth(database, req);
    if (!auth) {
      throw new HttpError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED');
    }
    return auth;
  };

  const getOptionalAdminAuth = async (database, req) => {
    const cookies = parseCookies(req);
    const token = cookies[SERVER_CONFIG.adminSessionCookieName];
    return getAuthenticatedAdmin(database, token);
  };

  const requireAdmin = async (database, req, permissionKey = null) => {
    const auth = await getOptionalAdminAuth(database, req);
    if (!auth) {
      throw new HttpError(401, 'Administrator authentication required.', 'ADMIN_UNAUTHORIZED');
    }
    if (permissionKey && !hasAdminPermission(auth.admin, permissionKey)) {
      throw new HttpError(
        403,
        `You do not have permission to access "${permissionKey}".`,
        'ADMIN_FORBIDDEN'
      );
    }
    return auth;
  };

  const isNoIndexRoute = (pathname) =>
    pathname.startsWith('/admin') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/order-confirmation') ||
    pathname === '/cart' ||
    pathname === '/wishlist' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password';

  const xmlEscape = (str) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    if (
      SERVER_CONFIG.isProduction &&
      SERVER_CONFIG.forceHttps &&
      req.headers['x-forwarded-proto'] === 'http'
    ) {
      const host = req.headers.host;
      const targetUrl = host
        ? `https://${host}${req.url || '/'}`
        : `${SERVER_CONFIG.appOrigin.replace(/^http:/, 'https:')}${req.url || '/'}`;
      res.writeHead(301, { Location: targetUrl });
      res.end();
      return;
    }

    const reqOrigin = req.headers.origin ? String(req.headers.origin).trim().replace(/\/+$/, '') : '';
    const allowedOrigins = SERVER_CONFIG.allowedOrigins || [SERVER_CONFIG.appOrigin];
    const corsOriginAllowed = Boolean(reqOrigin && allowedOrigins.includes(reqOrigin));
    if (method === 'OPTIONS' && pathname.startsWith('/api/')) {
      res.writeHead(corsOriginAllowed ? 204 : 403, {
        ...(corsOriginAllowed
          ? {
              'Access-Control-Allow-Origin': reqOrigin,
              'Access-Control-Allow-Credentials': 'true',
              'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
              'Access-Control-Allow-Headers': 'Content-Type,X-Guest-Order-Token',
              Vary: 'Origin',
            }
          : {}),
        ...buildSecurityHeaders({ noStore: true }),
      });
      res.end();
      return;
    }

    if (corsOriginAllowed && pathname.startsWith('/api/')) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }

    try {
      const database = await initPromise;

      // Health & Readiness check
      if (method === 'GET' && pathname === '/api/health') {
        await database.get('SELECT 1 AS ok');
        let uploadsWritable = true;
        if (!SERVER_CONFIG.blobToken) {
          try {
            fs.mkdirSync(SERVER_CONFIG.uploadsDir, { recursive: true });
            fs.accessSync(SERVER_CONFIG.uploadsDir, fs.constants.W_OK);
          } catch {
            uploadsWritable = false;
          }
        }
        return sendJson(res, 200, {
          ok: true,
          environment: SERVER_CONFIG.nodeEnv,
          databaseDriver: database.driver || 'sqlite',
          mediaStorage: SERVER_CONFIG.blobToken ? 'vercel_blob' : 'local_disk',
          smtpConfigured: Boolean(SERVER_CONFIG.smtp.host && SERVER_CONFIG.smtp.user),
          country: SERVER_CONFIG.countryCode,
          currency: SERVER_CONFIG.currencyCode,
          database: 'connected',
          uploadsWritable,
          uptimeSeconds: Math.floor(process.uptime()),
        });
      }

      // Dynamic robots.txt for SEO
      if (method === 'GET' && pathname === '/robots.txt') {
        const robots = [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /account',
          'Disallow: /checkout',
          'Disallow: /cart',
          'Disallow: /wishlist',
          'Disallow: /orders',
          'Disallow: /order-confirmation',
          'Disallow: /login',
          'Disallow: /register',
          'Disallow: /forgot-password',
          'Disallow: /reset-password',
          'Disallow: /api/',
          `Sitemap: ${SERVER_CONFIG.appOrigin}/sitemap.xml`,
          '',
        ].join('\n');
        res.writeHead(200, {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
          ...buildSecurityHeaders(),
        });
        res.end(robots);
        return;
      }

      // Dynamic XML Sitemap from active database catalog
      if (method === 'GET' && pathname === '/sitemap.xml') {
        const origin = SERVER_CONFIG.appOrigin.replace(/\/+$/, '');
        const cats = await listCategories(database);
        const cols = await listCollections(database);
        const prods = await listProducts(database, {});

        const staticUrls = [
          { loc: `${origin}/`, priority: '1.0', changefreq: 'daily' },
          { loc: `${origin}/shop`, priority: '0.9', changefreq: 'daily' },
          { loc: `${origin}/new-arrivals`, priority: '0.8', changefreq: 'daily' },
          { loc: `${origin}/bestsellers`, priority: '0.8', changefreq: 'daily' },
          { loc: `${origin}/trending`, priority: '0.8', changefreq: 'daily' },
          { loc: `${origin}/about`, priority: '0.6', changefreq: 'monthly' },
          { loc: `${origin}/contact`, priority: '0.6', changefreq: 'monthly' },
          { loc: `${origin}/info/faqs`, priority: '0.5', changefreq: 'monthly' },
          { loc: `${origin}/info/shipping`, priority: '0.5', changefreq: 'monthly' },
          { loc: `${origin}/info/returns`, priority: '0.5', changefreq: 'monthly' },
          { loc: `${origin}/info/privacy`, priority: '0.4', changefreq: 'yearly' },
          { loc: `${origin}/info/terms`, priority: '0.4', changefreq: 'yearly' },
        ];
        const catUrls = cats.map((c) => ({
          loc: `${origin}/category/${encodeURIComponent(c.slug)}`,
          priority: '0.8',
          changefreq: 'weekly',
        }));
        const colUrls = cols.map((c) => ({
          loc: `${origin}/collections/${encodeURIComponent(c.slug)}`,
          priority: '0.7',
          changefreq: 'weekly',
        }));
        const prodUrls = prods.map((p) => ({
          loc: `${origin}/product/${encodeURIComponent(p.slug)}`,
          lastmod: (p.updatedAt || p.createdAt || '').slice(0, 10),
          priority: '0.8',
          changefreq: 'weekly',
        }));

        const allEntries = [...staticUrls, ...catUrls, ...colUrls, ...prodUrls]
          .map(
            (u) =>
              `  <url>\n    <loc>${xmlEscape(u.loc)}</loc>${
                u.lastmod ? `\n    <lastmod>${xmlEscape(u.lastmod)}</lastmod>` : ''
              }\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
          )
          .join('\n');

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allEntries}\n</urlset>`;
        res.writeHead(200, {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=1800',
          ...buildSecurityHeaders(),
        });
        res.end(xml);
        return;
      }

      // Serve locally uploaded media safely when Vercel Blob is not configured
      if (method === 'GET' && pathname.startsWith('/api/media/')) {
        const filename = decodeURIComponent(pathname.slice('/api/media/'.length));
        const { fullPath, mime } = resolveUploadedMedia(filename);
        res.writeHead(200, {
          'Content-Type': mime,
          'Cache-Control': 'public, max-age=31536000, immutable',
          ...buildSecurityHeaders(),
        });
        fs.createReadStream(fullPath).pipe(res);
        return;
      }

      // Public Newsletter & Contact Persistence
      if (method === 'POST' && pathname === '/api/newsletter/subscribe') {
        newsletterRateLimit(`newsletter:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const result = await subscribeNewsletter(database, body);
        return sendJson(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/contact') {
        contactRateLimit(`contact:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const result = await submitContactMessage(database, body);
        return sendJson(res, 201, result);
      }

      // =====================================================
      // PUBLIC STOREFRONT & CATALOG ENDPOINTS
      // =====================================================
      if (method === 'GET' && pathname === '/api/catalog/storefront') {
        return sendJson(res, 200, await getPublicStorefrontConfig(database));
      }

      if (method === 'GET' && pathname === '/api/catalog/categories') {
        const categories = await listCategories(database);
        return sendJson(res, 200, { categories });
      }

      if (method === 'GET' && pathname === '/api/catalog/collections') {
        const collections = await listCollections(database);
        return sendJson(res, 200, { collections });
      }

      if (method === 'GET' && pathname === '/api/catalog/products') {
        const sp = urlObj.searchParams;
        const filters = {
          category: sp.get('category') || undefined,
          subcategory: sp.get('subcategory') || undefined,
          collection: sp.get('collection') || undefined,
          brand: sp.get('brand') || undefined,
          color: sp.get('color') || undefined,
          productType: sp.get('productType') || undefined,
          q: sp.get('q') || undefined,
          minPrice: sp.has('minPrice') ? Number(sp.get('minPrice')) : undefined,
          maxPrice: sp.has('maxPrice') ? Number(sp.get('maxPrice')) : undefined,
          featured: sp.get('featured') === 'true' ? true : undefined,
          bestseller: sp.get('bestseller') === 'true' ? true : undefined,
          newArrival: sp.get('newArrival') === 'true' ? true : undefined,
          trending: sp.get('trending') === 'true' ? true : undefined,
        };
        const products = await listProducts(database, filters);
        return sendJson(res, 200, { products, total: products.length });
      }

      if (method === 'GET' && pathname.startsWith('/api/catalog/products/')) {
        const slug = decodeURIComponent(pathname.slice('/api/catalog/products/'.length));
        const product = await getProductBySlugFromDb(database, slug);
        if (!product) {
          throw new HttpError(404, 'Product not found.', 'NOT_FOUND');
        }
        return sendJson(res, 200, { product });
      }

      // =====================================================
      // CHECKOUT CONFIG & SERVER PRICING PREVIEW
      // =====================================================
      if (method === 'GET' && pathname === '/api/checkout/config') {
        return sendJson(res, 200, {
          countryCode: SERVER_CONFIG.countryCode,
          currencyCode: SERVER_CONFIG.currencyCode,
          currencySymbol: SERVER_CONFIG.currencySymbol,
          divisions: US_STATES,
          deliveryZones: await listDeliveryZones(database),
          paymentMethods: getPaymentCapabilities(),
        });
      }

      if (method === 'POST' && pathname === '/api/checkout/preview') {
        const auth = await getOptionalAuth(database, req);
        const body = await readJsonBody(req);
        let items = body.items;
        if (auth && (!Array.isArray(items) || items.length === 0)) {
          items = await getCustomerCart(database, auth.customer.id);
        }
        const preview = await previewOrderPricing(database, {
          items,
          deliveryZoneId: body.deliveryZoneId,
        });
        return sendJson(res, 200, preview);
      }

      // =====================================================
      // CUSTOMER AUTHENTICATION ENDPOINTS
      // =====================================================
      if (method === 'GET' && pathname === '/api/auth/me') {
        const auth = await getOptionalAuth(database, req);
        return sendJson(res, 200, { customer: auth ? auth.customer : null });
      }

      if (method === 'POST' && pathname === '/api/auth/register') {
        authRateLimit(`register:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const { customer, session } = await registerCustomer(database, body);
        const syncResult = await syncGuestStateToCustomer(database, customer.id, {
          guestCart: body.guestCart,
          guestWishlistIds: body.guestWishlistIds,
        });

        return sendJson(
          res,
          201,
          {
            customer,
            wishlist: syncResult.wishlist,
            cart: syncResult.cart,
          },
          {
            'Set-Cookie': serializeSessionCookie(session.signedToken, session.maxAgeSeconds),
          }
        );
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        authRateLimit(`login:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const { customer, session } = await loginCustomer(database, body);
        const syncResult = await syncGuestStateToCustomer(database, customer.id, {
          guestCart: body.guestCart,
          guestWishlistIds: body.guestWishlistIds,
        });

        return sendJson(
          res,
          200,
          {
            customer,
            wishlist: syncResult.wishlist,
            cart: syncResult.cart,
          },
          {
            'Set-Cookie': serializeSessionCookie(session.signedToken, session.maxAgeSeconds),
          }
        );
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        const cookies = parseCookies(req);
        const token = cookies[SERVER_CONFIG.sessionCookieName];
        await deleteSession(database, token);
        return sendJson(
          res,
          200,
          { ok: true },
          {
            'Set-Cookie': serializeSessionCookie('', 0),
          }
        );
      }

      if (method === 'POST' && pathname === '/api/auth/forgot-password') {
        resetRateLimit(`forgot:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const result = await requestPasswordReset(database, body);
        return sendJson(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/auth/reset-password') {
        resetRateLimit(`reset:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        await resetPasswordWithToken(database, body);
        return sendJson(
          res,
          200,
          {
            ok: true,
            message: 'Your password has been updated. You can now log in with your new password.',
          },
          {
            'Set-Cookie': serializeSessionCookie('', 0),
          }
        );
      }

      // =====================================================
      // PROTECTED CUSTOMER ACCOUNT, ADDRESS, WISHLIST & CART
      // =====================================================
      if (method === 'PATCH' && pathname === '/api/account/profile') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        const updatedCustomer = await updateCustomerProfile(database, customer.id, body);
        return sendJson(res, 200, { customer: updatedCustomer });
      }

      if (method === 'POST' && pathname === '/api/account/change-password') {
        const { customer, sessionId } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        await changeCustomerPassword(database, customer.id, sessionId, body);
        return sendJson(res, 200, {
          ok: true,
          message: 'Your password has been updated successfully.',
        });
      }

      if (method === 'GET' && pathname === '/api/account/addresses') {
        const { customer } = await requireAuth(database, req);
        return sendJson(res, 200, { addresses: await listCustomerAddresses(database, customer.id) });
      }

      if (method === 'POST' && pathname === '/api/account/addresses') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        const addresses = await createCustomerAddress(database, customer.id, body);
        return sendJson(res, 201, { addresses });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/account/addresses/')) {
        const { customer } = await requireAuth(database, req);
        const addressId = decodeURIComponent(pathname.slice('/api/account/addresses/'.length));
        const body = await readJsonBody(req);
        const addresses = await updateCustomerAddress(database, customer.id, addressId, body);
        return sendJson(res, 200, { addresses });
      }

      if (
        method === 'POST' &&
        pathname.startsWith('/api/account/addresses/') &&
        pathname.endsWith('/default')
      ) {
        const { customer } = await requireAuth(database, req);
        const addressId = decodeURIComponent(
          pathname.slice('/api/account/addresses/'.length).replace(/\/default$/, '')
        );
        const addresses = await setDefaultCustomerAddress(database, customer.id, addressId);
        return sendJson(res, 200, { addresses });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/account/addresses/')) {
        const { customer } = await requireAuth(database, req);
        const addressId = decodeURIComponent(pathname.slice('/api/account/addresses/'.length));
        const addresses = await deleteCustomerAddress(database, customer.id, addressId);
        return sendJson(res, 200, { addresses });
      }

      if (method === 'GET' && pathname === '/api/wishlist') {
        const { customer } = await requireAuth(database, req);
        return sendJson(res, 200, { wishlist: await getCustomerWishlist(database, customer.id) });
      }

      if (method === 'POST' && pathname === '/api/wishlist') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const wishlist = await addCustomerWishlistItem(
          database,
          customer.id,
          body.productId,
          body.selectedVariations
        );
        return sendJson(res, 200, { wishlist });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/wishlist/')) {
        const { customer } = await requireAuth(database, req);
        const productId = decodeURIComponent(pathname.slice('/api/wishlist/'.length));
        const wishlist = await removeCustomerWishlistItem(database, customer.id, productId);
        return sendJson(res, 200, { wishlist });
      }

      if (method === 'GET' && pathname === '/api/cart') {
        const { customer } = await requireAuth(database, req);
        return sendJson(res, 200, { cart: await getCustomerCart(database, customer.id) });
      }

      if (method === 'POST' && pathname === '/api/cart/items') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const cart = await addCustomerCartItem(database, customer.id, body);
        return sendJson(res, 200, { cart });
      }

      if (method === 'PATCH' && pathname === '/api/cart/items') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const cart = await updateCustomerCartItem(database, customer.id, body);
        return sendJson(res, 200, { cart });
      }

      if (method === 'DELETE' && pathname === '/api/cart/items') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const cart = await removeCustomerCartItem(database, customer.id, body);
        return sendJson(res, 200, { cart });
      }

      if (method === 'DELETE' && pathname === '/api/cart') {
        const { customer } = await requireAuth(database, req);
        const cart = await clearCustomerCart(database, customer.id);
        return sendJson(res, 200, { cart });
      }

      if (method === 'POST' && pathname === '/api/cart/sync') {
        const { customer } = await requireAuth(database, req);
        const body = await readJsonBody(req);
        const synced = await syncGuestStateToCustomer(database, customer.id, body);
        return sendJson(res, 200, synced);
      }

      // =====================================================
      // CUSTOMER ORDER PLACEMENT, HISTORY, TRACKING & CANCELLATION
      // =====================================================
      if (method === 'POST' && pathname === '/api/orders') {
        orderRateLimit(`place:${getClientIp(req)}`);
        const auth = await getOptionalAuth(database, req);
        const body = await readJsonBody(req);
        const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0] || 'http';
        const host = req.headers.host || 'localhost:4000';
        const requestOrigin = `${proto}://${host}`;
        const result = await placeOrder(database, {
          customer: auth ? auth.customer : null,
          payload: body,
          requestOrigin,
        });
        return sendJson(res, result.deduplicated ? 200 : 201, result);
      }

      if (method === 'GET' && pathname === '/api/orders') {
        const { customer } = await requireAuth(database, req);
        const sp = urlObj.searchParams;
        const result = await listCustomerOrders(database, customer.id, {
          status: sp.get('status') || 'all',
          page: Number(sp.get('page') || 1),
          limit: Number(sp.get('limit') || 10),
        });
        return sendJson(res, 200, result);
      }

      if (
        method === 'POST' &&
        pathname.startsWith('/api/orders/') &&
        pathname.endsWith('/cancel')
      ) {
        const auth = await getOptionalAuth(database, req);
        const orderNumber = decodeURIComponent(
          pathname.slice('/api/orders/'.length).replace(/\/cancel$/, '')
        );
        const body = await readJsonBody(req);
        const result = await cancelCustomerOrder(database, {
          orderNumber,
          customer: auth ? auth.customer : null,
          guestToken: body.guestToken || urlObj.searchParams.get('token') || '',
          reason: body.reason || '',
        });
        return sendJson(res, 200, result);
      }

      if (method === 'GET' && pathname.startsWith('/api/orders/')) {
        const auth = await getOptionalAuth(database, req);
        const orderNumber = decodeURIComponent(pathname.slice('/api/orders/'.length));
        const guestToken =
          urlObj.searchParams.get('token') ||
          req.headers['x-guest-order-token']?.toString() ||
          '';
        const order = await getAuthorizedOrder(database, {
          orderNumber,
          customer: auth ? auth.customer : null,
          guestToken,
        });
        return sendJson(res, 200, { order });
      }

      // =====================================================
      // STRIPE CHECKOUT CALLBACK (Server-Side Verification)
      // =====================================================
      if (method === 'GET' && pathname === '/api/payments/stripe/callback') {
        const params = Object.fromEntries(urlObj.searchParams.entries());
        const order = await handleGatewayCallback(database, { provider: 'stripe', params });
        res.writeHead(302, {
          Location: `${SERVER_CONFIG.appOrigin}/order-confirmation/${encodeURIComponent(
            order.orderNumber
          )}`,
        });
        res.end();
        return;
      }

      // =====================================================
      // ADMIN AUTHENTICATION (No public registration)
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/auth/me') {
        const auth = await getOptionalAdminAuth(database, req);
        return sendJson(res, 200, { admin: auth ? auth.admin : null });
      }

      if (method === 'POST' && pathname === '/api/admin/auth/login') {
        authRateLimit(`admin-login:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const { admin, session } = await loginAdmin(database, body);
        return sendJson(
          res,
          200,
          { admin },
          {
            'Set-Cookie': serializeSessionCookie(
              session.signedToken,
              session.maxAgeSeconds,
              SERVER_CONFIG.adminSessionCookieName
            ),
          }
        );
      }

      if (method === 'POST' && pathname === '/api/admin/auth/logout') {
        const cookies = parseCookies(req);
        await deleteAdminSession(database, cookies[SERVER_CONFIG.adminSessionCookieName]);
        return sendJson(
          res,
          200,
          { ok: true },
          {
            'Set-Cookie': serializeSessionCookie('', 0, SERVER_CONFIG.adminSessionCookieName),
          }
        );
      }

      if (method === 'POST' && pathname === '/api/admin/auth/forgot-password') {
        resetRateLimit(`admin-forgot:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const result = await requestAdminPasswordReset(database, body);
        return sendJson(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/admin/auth/reset-password') {
        resetRateLimit(`admin-reset:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        await resetAdminPasswordWithToken(database, body);
        return sendJson(res, 200, {
          ok: true,
          message: 'Administrator password updated. Please log in.',
        });
      }

      // =====================================================
      // PROTECTED ADMIN MEDIA UPLOAD (Vercel Blob / Local Disk)
      // =====================================================
      if (method === 'POST' && pathname === '/api/admin/media/upload') {
        await requireAdmin(database, req);
        const body = await readJsonBody(req, 6 * 1024 * 1024);
        const uploaded = await saveUploadedImage({
          base64Data: body.base64Data,
          filename: body.filename,
        });
        return sendJson(res, 201, uploaded);
      }

      // =====================================================
      // PROTECTED ADMIN ANALYTICS & OVERVIEW
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/analytics') {
        await requireAdmin(database, req);
        const sp = urlObj.searchParams;
        const analytics = await getAdminAnalytics(database, {
          range: sp.get('range') || '30d',
          dateFrom: sp.get('dateFrom') || '',
          dateTo: sp.get('dateTo') || '',
        });
        return sendJson(res, 200, analytics);
      }

      // =====================================================
      // PROTECTED ADMIN PRODUCT MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/products') {
        await requireAdmin(database, req, 'products');
        const sp = urlObj.searchParams;
        const data = await listAdminProducts(database, {
          q: sp.get('q') || '',
          category: sp.get('category') || 'all',
          brand: sp.get('brand') || 'all',
          stockStatus: sp.get('stockStatus') || 'all',
          activeStatus: sp.get('activeStatus') || 'active_all',
          sortBy: sp.get('sortBy') || 'updated_desc',
          page: Number(sp.get('page') || 1),
          limit: Number(sp.get('limit') || 15),
        });
        return sendJson(res, 200, data);
      }

      if (method === 'POST' && pathname === '/api/admin/products/bulk') {
        const { admin } = await requireAdmin(database, req, 'products');
        const body = await readJsonBody(req);
        const resBulk = await bulkOperateProducts(database, admin, body);
        return sendJson(res, 200, resBulk);
      }

      if (method === 'POST' && pathname === '/api/admin/products') {
        const { admin } = await requireAdmin(database, req, 'products');
        const body = await readJsonBody(req);
        const product = await createAdminProduct(database, admin, body);
        return sendJson(res, 201, { product });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/products/')) {
        const { admin } = await requireAdmin(database, req, 'products');
        const productId = decodeURIComponent(pathname.slice('/api/admin/products/'.length));
        const body = await readJsonBody(req);
        const product = await updateAdminProduct(database, admin, productId, body);
        return sendJson(res, 200, { product });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/products/')) {
        const { admin } = await requireAdmin(database, req, 'products');
        const productId = decodeURIComponent(pathname.slice('/api/admin/products/'.length));
        const hardDelete = urlObj.searchParams.get('hard') === 'true';
        const result = await archiveOrDeleteProduct(database, admin, productId, { hardDelete });
        return sendJson(res, 200, result);
      }

      // =====================================================
      // PROTECTED ADMIN CATEGORIES & COLLECTIONS
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/categories') {
        await requireAdmin(database, req, 'categories');
        return sendJson(res, 200, {
          categories: await listCategories(database, { includeInactive: true }),
          collections: await listCollections(database, { includeInactive: true }),
        });
      }

      if (method === 'POST' && pathname === '/api/admin/categories') {
        const { admin } = await requireAdmin(database, req, 'categories');
        const body = await readJsonBody(req);
        const categories = await upsertAdminCategory(database, admin, body);
        return sendJson(res, 201, { categories });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/categories/')) {
        const { admin } = await requireAdmin(database, req, 'categories');
        const categoryId = decodeURIComponent(pathname.slice('/api/admin/categories/'.length));
        const body = await readJsonBody(req);
        const categories = await upsertAdminCategory(database, admin, body, categoryId);
        return sendJson(res, 200, { categories });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/categories/')) {
        const { admin } = await requireAdmin(database, req, 'categories');
        const categoryId = decodeURIComponent(pathname.slice('/api/admin/categories/'.length));
        const resDel = await deleteOrDeactivateCategory(database, admin, categoryId);
        return sendJson(res, 200, resDel);
      }

      if (method === 'POST' && pathname === '/api/admin/collections') {
        const { admin } = await requireAdmin(database, req, 'categories');
        const body = await readJsonBody(req);
        const collections = await upsertAdminCollection(database, admin, body);
        return sendJson(res, 201, { collections });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/collections/')) {
        const { admin } = await requireAdmin(database, req, 'categories');
        const collectionId = decodeURIComponent(pathname.slice('/api/admin/collections/'.length));
        const body = await readJsonBody(req);
        const collections = await upsertAdminCollection(database, admin, body, collectionId);
        return sendJson(res, 200, { collections });
      }

      // =====================================================
      // PROTECTED ADMIN INVENTORY MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/inventory') {
        await requireAdmin(database, req, 'inventory');
        const sp = urlObj.searchParams;
        const overview = await getInventoryOverview(database, {
          filter: sp.get('filter') || 'all',
          q: sp.get('q') || '',
        });
        return sendJson(res, 200, overview);
      }

      if (method === 'GET' && pathname === '/api/admin/inventory/movements') {
        await requireAdmin(database, req, 'inventory');
        const sp = urlObj.searchParams;
        const movements = await listInventoryMovements(database, {
          productId: sp.get('productId') || 'all',
          limit: Number(sp.get('limit') || 60),
        });
        return sendJson(res, 200, { movements });
      }

      if (method === 'POST' && pathname.startsWith('/api/admin/inventory/')) {
        const { admin } = await requireAdmin(database, req, 'inventory');
        const productId = decodeURIComponent(pathname.slice('/api/admin/inventory/'.length));
        const body = await readJsonBody(req);
        const product = await adjustProductInventory(database, admin, productId, body);
        return sendJson(res, 200, { product });
      }

      // =====================================================
      // PROTECTED ADMIN ORDER MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/orders') {
        await requireAdmin(database, req, 'orders');
        const sp = urlObj.searchParams;
        const data = await listAdminOrders(database, {
          q: sp.get('q') || '',
          orderStatus: sp.get('orderStatus') || 'all',
          paymentStatus: sp.get('paymentStatus') || 'all',
          paymentMethod: sp.get('paymentMethod') || 'all',
          dateFrom: sp.get('dateFrom') || '',
          dateTo: sp.get('dateTo') || '',
          sortBy: sp.get('sortBy') || 'date_desc',
          page: Number(sp.get('page') || 1),
          limit: Number(sp.get('limit') || 15),
        });
        return sendJson(res, 200, data);
      }

      if (
        method === 'PATCH' &&
        pathname.startsWith('/api/admin/orders/') &&
        pathname.endsWith('/status')
      ) {
        const { admin } = await requireAdmin(database, req, 'orders');
        const orderNumber = decodeURIComponent(
          pathname.slice('/api/admin/orders/'.length).replace(/\/status$/, '')
        );
        const body = await readJsonBody(req);
        const resUpdate = await updateAdminOrderStatus(database, admin, orderNumber, body);
        return sendJson(res, 200, resUpdate);
      }

      if (method === 'GET' && pathname.startsWith('/api/admin/orders/')) {
        await requireAdmin(database, req, 'orders');
        const orderNumber = decodeURIComponent(pathname.slice('/api/admin/orders/'.length));
        const order = await getAdminOrderByNumber(database, orderNumber);
        return sendJson(res, 200, { order });
      }

      // =====================================================
      // PROTECTED ADMIN CUSTOMER MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/customers') {
        await requireAdmin(database, req, 'customers');
        const sp = urlObj.searchParams;
        const customers = await listAdminCustomers(database, {
          q: sp.get('q') || '',
          status: sp.get('status') || 'all',
        });
        return sendJson(res, 200, { customers });
      }

      if (
        method === 'PATCH' &&
        pathname.startsWith('/api/admin/customers/') &&
        pathname.endsWith('/status')
      ) {
        const { admin } = await requireAdmin(database, req, 'customers');
        const customerId = decodeURIComponent(
          pathname.slice('/api/admin/customers/'.length).replace(/\/status$/, '')
        );
        const body = await readJsonBody(req);
        const customer = await updateCustomerStatus(database, admin, customerId, body.status);
        return sendJson(res, 200, { customer });
      }

      if (method === 'GET' && pathname.startsWith('/api/admin/customers/')) {
        await requireAdmin(database, req, 'customers');
        const customerId = decodeURIComponent(pathname.slice('/api/admin/customers/'.length));
        const details = await getAdminCustomerDetails(database, customerId);
        return sendJson(res, 200, details);
      }

      // =====================================================
      // PROTECTED ADMIN PROMOTIONS, CMS, DELIVERY & SETTINGS
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/cms') {
        await requireAdmin(database, req, 'promotions');
        return sendJson(res, 200, await getAdminCmsState(database));
      }

      if (method === 'POST' && pathname === '/api/admin/cms/announcements') {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(res, 201, await upsertAnnouncement(database, admin, body));
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/cms/announcements/')) {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/announcements/'.length));
        const body = await readJsonBody(req);
        return sendJson(res, 200, await upsertAnnouncement(database, admin, body, id));
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/cms/announcements/')) {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/announcements/'.length));
        return sendJson(res, 200, await deleteAnnouncement(database, admin, id));
      }

      if (method === 'POST' && pathname === '/api/admin/cms/banners') {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(res, 201, await upsertPromotionalBanner(database, admin, body));
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/cms/banners/')) {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/banners/'.length));
        const body = await readJsonBody(req);
        return sendJson(res, 200, await upsertPromotionalBanner(database, admin, body, id));
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/cms/banners/')) {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/banners/'.length));
        return sendJson(res, 200, await deletePromotionalBanner(database, admin, id));
      }

      if (method === 'PUT' && pathname === '/api/admin/cms/hero') {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(res, 200, await updateHeroSettings(database, admin, body));
      }

      if (method === 'PUT' && pathname === '/api/admin/cms/featured-collections') {
        const { admin } = await requireAdmin(database, req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(
          res,
          200,
          await updateFeaturedCollectionsSetting(database, admin, body.featuredCollections)
        );
      }

      if (method === 'PUT' && pathname === '/api/admin/settings/business') {
        const { admin } = await requireAdmin(database, req, 'settings');
        const body = await readJsonBody(req);
        return sendJson(res, 200, await updateBusinessSettings(database, admin, body));
      }

      if (method === 'GET' && pathname === '/api/admin/settings/storefront') {
        await requireAdmin(database, req, 'settings');
        return sendJson(res, 200, await getAdminCmsState(database));
      }

      if (method === 'PUT' && pathname === '/api/admin/settings/storefront') {
        const { admin } = await requireAdmin(database, req, 'settings');
        const body = await readJsonBody(req);
        return sendJson(res, 200, await updateStorefrontSettingsBundle(database, admin, body));
      }

      if (method === 'POST' && pathname === '/api/admin/settings/reset') {
        const { admin } = await requireAdmin(database, req, 'settings');
        return sendJson(res, 200, await resetInformationalStoreSettings(database, admin));
      }

      if (method === 'GET' && pathname === '/api/admin/delivery-zones') {
        await requireAdmin(database, req, 'delivery');
        return sendJson(res, 200, { zones: await listAdminDeliveryZones(database) });
      }

      if (method === 'POST' && pathname === '/api/admin/delivery-zones') {
        const { admin } = await requireAdmin(database, req, 'delivery');
        const body = await readJsonBody(req);
        return sendJson(res, 201, { zones: await upsertDeliveryZone(database, admin, body) });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/delivery-zones/')) {
        const { admin } = await requireAdmin(database, req, 'delivery');
        const id = decodeURIComponent(pathname.slice('/api/admin/delivery-zones/'.length));
        const body = await readJsonBody(req);
        return sendJson(res, 200, { zones: await upsertDeliveryZone(database, admin, body, id) });
      }

      // =====================================================
      // PROTECTED ADMIN TEAM & ACTIVITY LOG (Super Admin)
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/staff') {
        await requireAdmin(database, req, 'admins');
        return sendJson(res, 200, { admins: await listAdmins(database) });
      }

      if (method === 'POST' && pathname === '/api/admin/staff') {
        const { admin } = await requireAdmin(database, req, 'admins');
        const body = await readJsonBody(req);
        const created = await createStaffAdmin(database, admin, body);
        return sendJson(res, 201, { admin: created });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/staff/')) {
        const { admin } = await requireAdmin(database, req, 'admins');
        const targetId = decodeURIComponent(pathname.slice('/api/admin/staff/'.length));
        const body = await readJsonBody(req);
        const updated = await updateStaffAdminPermissions(database, admin, targetId, body);
        return sendJson(res, 200, { admin: updated });
      }

      if (method === 'GET' && pathname === '/api/admin/activity-logs') {
        await requireAdmin(database, req);
        const sp = urlObj.searchParams;
        const logs = await listAdminActivityLogs(database, {
          entity: sp.get('entity') || 'all',
          limit: Number(sp.get('limit') || 60),
        });
        return sendJson(res, 200, { logs });
      }

      if (pathname.startsWith('/api/')) {
        throw new HttpError(404, 'API endpoint not found.', 'NOT_FOUND');
      }

      if (method === 'GET' && fs.existsSync(distDir)) {
        const safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        let filePath = path.resolve(distDir, safeRel);
        const isSpaFallback =
          !filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory();
        if (isSpaFallback) {
          filePath = path.join(distDir, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        const isHashedAsset = pathname.startsWith('/assets/');
        const cacheHeader = isSpaFallback || ext === '.html'
          ? 'no-cache'
          : isHashedAsset
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=86400';

        const extraHeaders = {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': cacheHeader,
          ...buildSecurityHeaders(),
        };
        if (isSpaFallback && isNoIndexRoute(pathname)) {
          extraHeaders['X-Robots-Tag'] = 'noindex, nofollow';
        }
        res.writeHead(200, extraHeaders);
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.message, code: err.code });
      }
      console.error('[Projapoti API Error]', {
        method,
        pathname,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      return sendJson(res, 500, {
        error: 'An unexpected server error occurred. Please try again.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  return server;
}
