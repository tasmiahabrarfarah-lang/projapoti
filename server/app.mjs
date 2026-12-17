import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_CONFIG } from './config.mjs';
import { getDatabase } from './db/database.mjs';
import { seedCatalog } from './db/seed.mjs';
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
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

export function createProjapotiServer({ db } = {}) {
  const database = db || getDatabase();
  seedCatalog(database);

  const authRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 25 });
  const resetRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 8 });

  const getClientIp = (req) =>
    req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'local';

  const requireAuth = (req) => {
    const cookies = parseCookies(req);
    const token = cookies[SERVER_CONFIG.sessionCookieName];
    const auth = getAuthenticatedCustomer(database, token);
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
      // AUTHENTICATION ENDPOINTS
      // =====================================================
      if (method === 'GET' && pathname === '/api/auth/me') {
        const cookies = parseCookies(req);
        const token = cookies[SERVER_CONFIG.sessionCookieName];
        const auth = getAuthenticatedCustomer(database, token);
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
      // PROTECTED ACCOUNT ENDPOINTS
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
