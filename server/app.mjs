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
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

export function createProjapotiServer({ db } = {}) {
  const database = db || getDatabase();
  seedCatalog(database);

  const authRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 25 });
  const resetRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 8 });
  const orderRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 20 });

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

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    try {
      // Health check
      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          country: SERVER_CONFIG.countryCode,
          currency: SERVER_CONFIG.currencyCode,
        });
      }

      // =====================================================
      // CATALOG ENDPOINTS (Database-backed)
      // =====================================================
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
      // AUTHENTICATION ENDPOINTS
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
      // PROTECTED ACCOUNT & SAVED ADDRESS ENDPOINTS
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
        const addressId = decodeURIComponent(
          pathname.slice('/api/account/addresses/'.length)
        );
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
          pathname
            .slice('/api/account/addresses/'.length)
            .replace(/\/default$/, '')
        );
        const addresses = setDefaultCustomerAddress(database, customer.id, addressId);
        return sendJson(res, 200, { addresses });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/account/addresses/')) {
        const { customer } = requireAuth(req);
        const addressId = decodeURIComponent(
          pathname.slice('/api/account/addresses/'.length)
        );
        const addresses = deleteCustomerAddress(database, customer.id, addressId);
        return sendJson(res, 200, { addresses });
      }

      // =====================================================
      // PROTECTED WISHLIST ENDPOINTS
      // =====================================================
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

      // =====================================================
      // PROTECTED CART ENDPOINTS
      // =====================================================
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
      // ORDER PLACEMENT, HISTORY, TRACKING & CANCELLATION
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

      if (pathname.startsWith('/api/')) {
        throw new HttpError(404, 'API endpoint not found.', 'NOT_FOUND');
      }

      // Serve built frontend in production when dist/ exists
      if (method === 'GET' && fs.existsSync(distDir)) {
        const safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        let filePath = path.resolve(distDir, safeRel);
        if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          filePath = path.join(distDir, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff',
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.status, { error: err.message, code: err.code });
      }
      console.error('[Projapoti API Error]', err);
      return sendJson(res, 500, {
        error: 'An unexpected server error occurred. Please try again.',
        code: 'INTERNAL_ERROR',
      });
    }
  });

  return server;
}
