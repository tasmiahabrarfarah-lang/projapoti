import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_CONFIG } from './config.mjs';
import { getDatabase } from './db/database.mjs';
import { seedCatalog } from './db/seed.mjs';
import {
  BANGLADESH_DIVISIONS,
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
  updateBusinessSettings,
  updateFeaturedCollectionsSetting,
  updateHeroSettings,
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
import { subscribeNewsletter, submitContactMessage } from './services/communityService.mjs';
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
  readFormOrJsonBody,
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
  const database = db || getDatabase();
  seedCatalog(database);
  void seedAdminFromEnvIfConfigured(database).catch((err) => {
    console.warn('[Projapoti] Admin env seed skipped:', err.message);
  });

  const authRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 25 });
  const resetRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 8 });
  const orderRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 20 });
  const newsletterRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 15 });
  const contactRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 10 });

  const getClientIp = (req) =>
    req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'local';

  const getOptionalAuth = (req) => {
    const cookies = parseCookies(req);
    const token = cookies[SERVER_CONFIG.sessionCookieName];
    return getAuthenticatedCustomer(database, token);
  };

  const requireAuth = (req) => {
    const auth = getOptionalAuth(req);
    if (!auth) {
      throw new HttpError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED');
    }
    return auth;
  };

  const getOptionalAdminAuth = (req) => {
    const cookies = parseCookies(req);
    const token = cookies[SERVER_CONFIG.adminSessionCookieName];
    return getAuthenticatedAdmin(database, token);
  };

  const requireAdmin = (req, permissionKey = null) => {
    const auth = getOptionalAdminAuth(req);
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

    // Optional HTTPS enforcement behind TLS reverse proxy in production
    if (
      SERVER_CONFIG.isProduction &&
      SERVER_CONFIG.forceHttps &&
      req.headers['x-forwarded-proto'] === 'http'
    ) {
      const targetUrl = `${SERVER_CONFIG.appOrigin.replace(/^http:/, 'https:')}${req.url || '/'}`;
      res.writeHead(301, { Location: targetUrl });
      res.end();
      return;
    }

    // Strict CORS preflight for configured origin only
    const reqOrigin = req.headers.origin;
    const corsOriginAllowed = Boolean(reqOrigin && reqOrigin === SERVER_CONFIG.appOrigin);
    if (method === 'OPTIONS' && pathname.startsWith('/api/')) {
      res.writeHead(corsOriginAllowed ? 204 : 403, {
        ...(corsOriginAllowed
          ? {
              'Access-Control-Allow-Origin': SERVER_CONFIG.appOrigin,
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
      res.setHeader('Access-Control-Allow-Origin', SERVER_CONFIG.appOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }

    try {
      // Health & Readiness check
      if (method === 'GET' && pathname === '/api/health') {
        database.prepare('SELECT 1 AS ok').get();
        let uploadsWritable = true;
        try {
          fs.mkdirSync(SERVER_CONFIG.uploadsDir, { recursive: true });
          fs.accessSync(SERVER_CONFIG.uploadsDir, fs.constants.W_OK);
        } catch {
          uploadsWritable = false;
        }
        return sendJson(res, 200, {
          ok: true,
          environment: SERVER_CONFIG.nodeEnv,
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
        const cats = listCategories(database);
        const cols = listCollections(database);
        const prods = listProducts(database, {});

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

      // Serve uploaded media safely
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
        const result = subscribeNewsletter(database, body);
        return sendJson(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/contact') {
        contactRateLimit(`contact:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const result = submitContactMessage(database, body);
        return sendJson(res, 201, result);
      }

      // =====================================================
      // PUBLIC STOREFRONT & CATALOG ENDPOINTS
      // =====================================================
      if (method === 'GET' && pathname === '/api/catalog/storefront') {
        return sendJson(res, 200, getPublicStorefrontConfig(database));
      }

      if (method === 'GET' && pathname === '/api/catalog/categories') {
        const categories = listCategories(database);
        return sendJson(res, 200, { categories });
      }

      if (method === 'GET' && pathname === '/api/catalog/collections') {
        const collections = listCollections(database);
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
        const products = listProducts(database, filters);
        return sendJson(res, 200, { products, total: products.length });
      }

      if (method === 'GET' && pathname.startsWith('/api/catalog/products/')) {
        const slug = decodeURIComponent(pathname.slice('/api/catalog/products/'.length));
        const product = getProductBySlugFromDb(database, slug);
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
          divisions: BANGLADESH_DIVISIONS,
          deliveryZones: listDeliveryZones(database),
          paymentMethods: getPaymentCapabilities(),
        });
      }

      if (method === 'POST' && pathname === '/api/checkout/preview') {
        const auth = getOptionalAuth(req);
        const body = await readJsonBody(req);
        let items = body.items;
        if (auth && (!Array.isArray(items) || items.length === 0)) {
          items = getCustomerCart(database, auth.customer.id);
        }
        const preview = previewOrderPricing(database, {
          items,
          deliveryZoneId: body.deliveryZoneId,
        });
        return sendJson(res, 200, preview);
      }

      // =====================================================
      // CUSTOMER AUTHENTICATION ENDPOINTS
      // =====================================================
      if (method === 'GET' && pathname === '/api/auth/me') {
        const auth = getOptionalAuth(req);
        return sendJson(res, 200, { customer: auth ? auth.customer : null });
      }

      if (method === 'POST' && pathname === '/api/auth/register') {
        authRateLimit(`register:${getClientIp(req)}`);
        const body = await readJsonBody(req);
        const { customer, session } = await registerCustomer(database, body);
        const syncResult = syncGuestStateToCustomer(database, customer.id, {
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
        const syncResult = syncGuestStateToCustomer(database, customer.id, {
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
        deleteSession(database, token);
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
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        const updatedCustomer = updateCustomerProfile(database, customer.id, body);
        return sendJson(res, 200, { customer: updatedCustomer });
      }

      if (method === 'POST' && pathname === '/api/account/change-password') {
        const { customer, sessionId } = requireAuth(req);
        const body = await readJsonBody(req);
        await changeCustomerPassword(database, customer.id, sessionId, body);
        return sendJson(res, 200, {
          ok: true,
          message: 'Your password has been updated successfully.',
        });
      }

      if (method === 'GET' && pathname === '/api/account/addresses') {
        const { customer } = requireAuth(req);
        return sendJson(res, 200, { addresses: listCustomerAddresses(database, customer.id) });
      }

      if (method === 'POST' && pathname === '/api/account/addresses') {
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        const addresses = createCustomerAddress(database, customer.id, body);
        return sendJson(res, 201, { addresses });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/account/addresses/')) {
        const { customer } = requireAuth(req);
        const addressId = decodeURIComponent(pathname.slice('/api/account/addresses/'.length));
        const body = await readJsonBody(req);
        const addresses = updateCustomerAddress(database, customer.id, addressId, body);
        return sendJson(res, 200, { addresses });
      }

      if (
        method === 'POST' &&
        pathname.startsWith('/api/account/addresses/') &&
        pathname.endsWith('/default')
      ) {
        const { customer } = requireAuth(req);
        const addressId = decodeURIComponent(
          pathname.slice('/api/account/addresses/'.length).replace(/\/default$/, '')
        );
        const addresses = setDefaultCustomerAddress(database, customer.id, addressId);
        return sendJson(res, 200, { addresses });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/account/addresses/')) {
        const { customer } = requireAuth(req);
        const addressId = decodeURIComponent(pathname.slice('/api/account/addresses/'.length));
        const addresses = deleteCustomerAddress(database, customer.id, addressId);
        return sendJson(res, 200, { addresses });
      }

      if (method === 'GET' && pathname === '/api/wishlist') {
        const { customer } = requireAuth(req);
        return sendJson(res, 200, { wishlist: getCustomerWishlist(database, customer.id) });
      }

      if (method === 'POST' && pathname === '/api/wishlist') {
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const wishlist = addCustomerWishlistItem(
          database,
          customer.id,
          body.productId,
          body.selectedVariations
        );
        return sendJson(res, 200, { wishlist });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/wishlist/')) {
        const { customer } = requireAuth(req);
        const productId = decodeURIComponent(pathname.slice('/api/wishlist/'.length));
        const wishlist = removeCustomerWishlistItem(database, customer.id, productId);
        return sendJson(res, 200, { wishlist });
      }

      if (method === 'GET' && pathname === '/api/cart') {
        const { customer } = requireAuth(req);
        return sendJson(res, 200, { cart: getCustomerCart(database, customer.id) });
      }

      if (method === 'POST' && pathname === '/api/cart/items') {
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const cart = addCustomerCartItem(database, customer.id, body);
        return sendJson(res, 200, { cart });
      }

      if (method === 'PATCH' && pathname === '/api/cart/items') {
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const cart = updateCustomerCartItem(database, customer.id, body);
        return sendJson(res, 200, { cart });
      }

      if (method === 'DELETE' && pathname === '/api/cart/items') {
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        if (typeof body.productId !== 'string') {
          throw new HttpError(400, 'productId is required.');
        }
        const cart = removeCustomerCartItem(database, customer.id, body);
        return sendJson(res, 200, { cart });
      }

      if (method === 'DELETE' && pathname === '/api/cart') {
        const { customer } = requireAuth(req);
        const cart = clearCustomerCart(database, customer.id);
        return sendJson(res, 200, { cart });
      }

      if (method === 'POST' && pathname === '/api/cart/sync') {
        const { customer } = requireAuth(req);
        const body = await readJsonBody(req);
        const synced = syncGuestStateToCustomer(database, customer.id, body);
        return sendJson(res, 200, synced);
      }

      // =====================================================
      // CUSTOMER ORDER PLACEMENT, HISTORY, TRACKING & CANCELLATION
      // =====================================================
      if (method === 'POST' && pathname === '/api/orders') {
        orderRateLimit(`place:${getClientIp(req)}`);
        const auth = getOptionalAuth(req);
        const body = await readJsonBody(req);
        const result = await placeOrder(database, {
          customer: auth ? auth.customer : null,
          payload: body,
        });
        return sendJson(res, result.deduplicated ? 200 : 201, result);
      }

      if (method === 'GET' && pathname === '/api/orders') {
        const { customer } = requireAuth(req);
        const sp = urlObj.searchParams;
        const result = listCustomerOrders(database, customer.id, {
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
        const auth = getOptionalAuth(req);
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
        const auth = getOptionalAuth(req);
        const orderNumber = decodeURIComponent(pathname.slice('/api/orders/'.length));
        const guestToken =
          urlObj.searchParams.get('token') ||
          req.headers['x-guest-order-token']?.toString() ||
          '';
        const order = getAuthorizedOrder(database, {
          orderNumber,
          customer: auth ? auth.customer : null,
          guestToken,
        });
        return sendJson(res, 200, { order });
      }

      // =====================================================
      // PAYMENT GATEWAY CALLBACKS (Server-Side Verification)
      // =====================================================
      if (method === 'GET' && pathname === '/api/payments/bkash/callback') {
        const params = Object.fromEntries(urlObj.searchParams.entries());
        const order = await handleGatewayCallback(database, { provider: 'bkash', params });
        res.writeHead(302, {
          Location: `${SERVER_CONFIG.appOrigin}/order-confirmation/${encodeURIComponent(
            order.orderNumber
          )}`,
        });
        res.end();
        return;
      }

      if (
        (method === 'GET' || method === 'POST') &&
        (pathname === '/api/payments/sslcommerz/callback' ||
          pathname === '/api/payments/sslcommerz/ipn')
      ) {
        const bodyParams = method === 'POST' ? await readFormOrJsonBody(req) : {};
        const params = {
          ...Object.fromEntries(urlObj.searchParams.entries()),
          ...bodyParams,
        };
        const order = await handleGatewayCallback(database, { provider: 'sslcommerz', params });
        if (pathname.endsWith('/ipn')) {
          return sendJson(res, 200, { ok: true, paymentStatus: order.paymentStatus });
        }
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
        const auth = getOptionalAdminAuth(req);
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
        deleteAdminSession(database, cookies[SERVER_CONFIG.adminSessionCookieName]);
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
      // PROTECTED ADMIN MEDIA UPLOAD
      // =====================================================
      if (method === 'POST' && pathname === '/api/admin/media/upload') {
        requireAdmin(req);
        // Allow up to ~6MB JSON body for base64 image upload
        const body = await readJsonBody(req, 6 * 1024 * 1024);
        const uploaded = saveUploadedImage({
          base64Data: body.base64Data,
          filename: body.filename,
        });
        return sendJson(res, 201, uploaded);
      }

      // =====================================================
      // PROTECTED ADMIN ANALYTICS & OVERVIEW
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/analytics') {
        requireAdmin(req);
        const sp = urlObj.searchParams;
        const analytics = getAdminAnalytics(database, {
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
        requireAdmin(req, 'products');
        const sp = urlObj.searchParams;
        const data = listAdminProducts(database, {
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
        const { admin } = requireAdmin(req, 'products');
        const body = await readJsonBody(req);
        const resBulk = bulkOperateProducts(database, admin, body);
        return sendJson(res, 200, resBulk);
      }

      if (method === 'POST' && pathname === '/api/admin/products') {
        const { admin } = requireAdmin(req, 'products');
        const body = await readJsonBody(req);
        const product = createAdminProduct(database, admin, body);
        return sendJson(res, 201, { product });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/products/')) {
        const { admin } = requireAdmin(req, 'products');
        const productId = decodeURIComponent(pathname.slice('/api/admin/products/'.length));
        const body = await readJsonBody(req);
        const product = updateAdminProduct(database, admin, productId, body);
        return sendJson(res, 200, { product });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/products/')) {
        const { admin } = requireAdmin(req, 'products');
        const productId = decodeURIComponent(pathname.slice('/api/admin/products/'.length));
        const hardDelete = urlObj.searchParams.get('hard') === 'true';
        const result = archiveOrDeleteProduct(database, admin, productId, { hardDelete });
        return sendJson(res, 200, result);
      }

      // =====================================================
      // PROTECTED ADMIN CATEGORIES & COLLECTIONS
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/categories') {
        requireAdmin(req, 'categories');
        return sendJson(res, 200, {
          categories: listCategories(database, { includeInactive: true }),
          collections: listCollections(database, { includeInactive: true }),
        });
      }

      if (method === 'POST' && pathname === '/api/admin/categories') {
        const { admin } = requireAdmin(req, 'categories');
        const body = await readJsonBody(req);
        const categories = upsertAdminCategory(database, admin, body);
        return sendJson(res, 201, { categories });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/categories/')) {
        const { admin } = requireAdmin(req, 'categories');
        const categoryId = decodeURIComponent(pathname.slice('/api/admin/categories/'.length));
        const body = await readJsonBody(req);
        const categories = upsertAdminCategory(database, admin, body, categoryId);
        return sendJson(res, 200, { categories });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/categories/')) {
        const { admin } = requireAdmin(req, 'categories');
        const categoryId = decodeURIComponent(pathname.slice('/api/admin/categories/'.length));
        const result = deleteOrDeactivateCategory(database, admin, categoryId);
        return sendJson(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/admin/collections') {
        const { admin } = requireAdmin(req, 'categories');
        const body = await readJsonBody(req);
        const collections = upsertAdminCollection(database, admin, body);
        return sendJson(res, 201, { collections });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/collections/')) {
        const { admin } = requireAdmin(req, 'categories');
        const collectionId = decodeURIComponent(pathname.slice('/api/admin/collections/'.length));
        const body = await readJsonBody(req);
        const collections = upsertAdminCollection(database, admin, body, collectionId);
        return sendJson(res, 200, { collections });
      }

      // =====================================================
      // PROTECTED ADMIN INVENTORY MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/inventory') {
        requireAdmin(req, 'inventory');
        const sp = urlObj.searchParams;
        const overview = getInventoryOverview(database, {
          filter: sp.get('filter') || 'all',
          q: sp.get('q') || '',
        });
        return sendJson(res, 200, overview);
      }

      if (method === 'GET' && pathname === '/api/admin/inventory/movements') {
        requireAdmin(req, 'inventory');
        const sp = urlObj.searchParams;
        const movements = listInventoryMovements(database, {
          productId: sp.get('productId') || 'all',
          limit: Number(sp.get('limit') || 60),
        });
        return sendJson(res, 200, { movements });
      }

      if (method === 'POST' && pathname.startsWith('/api/admin/inventory/')) {
        const { admin } = requireAdmin(req, 'inventory');
        const productId = decodeURIComponent(pathname.slice('/api/admin/inventory/'.length));
        const body = await readJsonBody(req);
        const product = adjustProductInventory(database, admin, productId, body);
        return sendJson(res, 200, { product });
      }

      // =====================================================
      // PROTECTED ADMIN ORDER MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/orders') {
        requireAdmin(req, 'orders');
        const sp = urlObj.searchParams;
        const data = listAdminOrders(database, {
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
        const { admin } = requireAdmin(req, 'orders');
        const orderNumber = decodeURIComponent(
          pathname.slice('/api/admin/orders/'.length).replace(/\/status$/, '')
        );
        const body = await readJsonBody(req);
        const resUpdate = await updateAdminOrderStatus(database, admin, orderNumber, body);
        return sendJson(res, 200, resUpdate);
      }

      if (method === 'GET' && pathname.startsWith('/api/admin/orders/')) {
        requireAdmin(req, 'orders');
        const orderNumber = decodeURIComponent(pathname.slice('/api/admin/orders/'.length));
        const order = getAdminOrderByNumber(database, orderNumber);
        return sendJson(res, 200, { order });
      }

      // =====================================================
      // PROTECTED ADMIN CUSTOMER MANAGEMENT
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/customers') {
        requireAdmin(req, 'customers');
        const sp = urlObj.searchParams;
        const customers = listAdminCustomers(database, {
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
        const { admin } = requireAdmin(req, 'customers');
        const customerId = decodeURIComponent(
          pathname.slice('/api/admin/customers/'.length).replace(/\/status$/, '')
        );
        const body = await readJsonBody(req);
        const customer = updateCustomerStatus(database, admin, customerId, body.status);
        return sendJson(res, 200, { customer });
      }

      if (method === 'GET' && pathname.startsWith('/api/admin/customers/')) {
        requireAdmin(req, 'customers');
        const customerId = decodeURIComponent(pathname.slice('/api/admin/customers/'.length));
        const details = getAdminCustomerDetails(database, customerId);
        return sendJson(res, 200, details);
      }

      // =====================================================
      // PROTECTED ADMIN PROMOTIONS, CMS, DELIVERY & SETTINGS
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/cms') {
        requireAdmin(req, 'promotions');
        return sendJson(res, 200, getAdminCmsState(database));
      }

      if (method === 'POST' && pathname === '/api/admin/cms/announcements') {
        const { admin } = requireAdmin(req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(res, 201, upsertAnnouncement(database, admin, body));
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/cms/announcements/')) {
        const { admin } = requireAdmin(req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/announcements/'.length));
        const body = await readJsonBody(req);
        return sendJson(res, 200, upsertAnnouncement(database, admin, body, id));
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/cms/announcements/')) {
        const { admin } = requireAdmin(req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/announcements/'.length));
        return sendJson(res, 200, deleteAnnouncement(database, admin, id));
      }

      if (method === 'POST' && pathname === '/api/admin/cms/banners') {
        const { admin } = requireAdmin(req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(res, 201, upsertPromotionalBanner(database, admin, body));
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/cms/banners/')) {
        const { admin } = requireAdmin(req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/banners/'.length));
        const body = await readJsonBody(req);
        return sendJson(res, 200, upsertPromotionalBanner(database, admin, body, id));
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/cms/banners/')) {
        const { admin } = requireAdmin(req, 'promotions');
        const id = decodeURIComponent(pathname.slice('/api/admin/cms/banners/'.length));
        return sendJson(res, 200, deletePromotionalBanner(database, admin, id));
      }

      if (method === 'PUT' && pathname === '/api/admin/cms/hero') {
        const { admin } = requireAdmin(req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(res, 200, updateHeroSettings(database, admin, body));
      }

      if (method === 'PUT' && pathname === '/api/admin/cms/featured-collections') {
        const { admin } = requireAdmin(req, 'promotions');
        const body = await readJsonBody(req);
        return sendJson(
          res,
          200,
          updateFeaturedCollectionsSetting(database, admin, body.featuredCollections)
        );
      }

      if (method === 'PUT' && pathname === '/api/admin/settings/business') {
        const { admin } = requireAdmin(req, 'settings');
        const body = await readJsonBody(req);
        return sendJson(res, 200, updateBusinessSettings(database, admin, body));
      }

      if (method === 'GET' && pathname === '/api/admin/delivery-zones') {
        requireAdmin(req, 'delivery');
        return sendJson(res, 200, { zones: listAdminDeliveryZones(database) });
      }

      if (method === 'POST' && pathname === '/api/admin/delivery-zones') {
        const { admin } = requireAdmin(req, 'delivery');
        const body = await readJsonBody(req);
        return sendJson(res, 201, { zones: upsertDeliveryZone(database, admin, body) });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/delivery-zones/')) {
        const { admin } = requireAdmin(req, 'delivery');
        const id = decodeURIComponent(pathname.slice('/api/admin/delivery-zones/'.length));
        const body = await readJsonBody(req);
        return sendJson(res, 200, { zones: upsertDeliveryZone(database, admin, body, id) });
      }

      // =====================================================
      // PROTECTED ADMIN TEAM & ACTIVITY LOG (Super Admin)
      // =====================================================
      if (method === 'GET' && pathname === '/api/admin/staff') {
        requireAdmin(req, 'admins');
        return sendJson(res, 200, { admins: listAdmins(database) });
      }

      if (method === 'POST' && pathname === '/api/admin/staff') {
        const { admin } = requireAdmin(req, 'admins');
        const body = await readJsonBody(req);
        const created = await createStaffAdmin(database, admin, body);
        return sendJson(res, 201, { admin: created });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/staff/')) {
        const { admin } = requireAdmin(req, 'admins');
        const targetId = decodeURIComponent(pathname.slice('/api/admin/staff/'.length));
        const body = await readJsonBody(req);
        const updated = updateStaffAdminPermissions(database, admin, targetId, body);
        return sendJson(res, 200, { admin: updated });
      }

      if (method === 'GET' && pathname === '/api/admin/activity-logs') {
        requireAdmin(req);
        const sp = urlObj.searchParams;
        const logs = listAdminActivityLogs(database, {
          entity: sp.get('entity') || 'all',
          limit: Number(sp.get('limit') || 60),
        });
        return sendJson(res, 200, { logs });
      }

      if (pathname.startsWith('/api/')) {
        throw new HttpError(404, 'API endpoint not found.', 'NOT_FOUND');
      }

      // Serve built frontend in production when dist/ exists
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
      // Avoid dumping request payloads or secrets in logs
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
