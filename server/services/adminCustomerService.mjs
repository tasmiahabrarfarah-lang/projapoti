import { HttpError } from '../utils/http.mjs';
import { logAdminAction } from './adminAuthService.mjs';
import { listCustomerAddresses } from './addressService.mjs';
import { mapOrderRow } from './orderService.mjs';

export function listAdminCustomers(db, { q = '', status = 'all' } = {}) {
  const rows = db
    .prepare(
      `SELECT
        c.id, c.full_name, c.email, c.phone, c.profile_image, c.status, c.email_verified, c.created_at, c.updated_at,
        COUNT(o.id) AS total_orders,
        COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN o.final_total ELSE 0 END), 0) AS total_order_value,
        COALESCE(SUM(CASE WHEN o.payment_status = 'Paid' THEN o.final_total ELSE 0 END), 0) AS paid_value,
        MAX(o.created_at) AS last_order_at
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    )
    .all();

  let customers = rows.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone || '',
    profileImage: r.profile_image || '',
    status: r.status,
    emailVerified: Boolean(r.email_verified),
    totalOrders: r.total_orders,
    totalOrderValue: r.total_order_value,
    paidValue: r.paid_value,
    lastOrderAt: r.last_order_at || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  if (status !== 'all') {
    customers = customers.filter((c) => c.status === status);
  }

  if (q.trim()) {
    const needle = q.trim().toLowerCase();
    customers = customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(needle) ||
        c.email.toLowerCase().includes(needle) ||
        c.phone.toLowerCase().includes(needle)
    );
  }

  return customers;
}

export function getAdminCustomerDetails(db, customerId) {
  const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
  if (!row) throw new HttpError(404, 'Customer not found.');

  const addresses = listCustomerAddresses(db, customerId);
  const orderRows = db
    .prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC')
    .all(customerId);

  return {
    customer: {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone || '',
      profileImage: row.profile_image || '',
      status: row.status,
      emailVerified: Boolean(row.email_verified),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    addresses,
    orders: orderRows.map((o) => mapOrderRow(db, o)),
  };
}

export function updateCustomerStatus(db, admin, customerId, status) {
  if (status !== 'active' && status !== 'suspended') {
    throw new HttpError(400, 'Invalid customer account status.');
  }
  const existing = db.prepare('SELECT id, status, email FROM customers WHERE id = ?').get(customerId);
  if (!existing) throw new HttpError(404, 'Customer not found.');

  const now = new Date().toISOString();
  db.prepare('UPDATE customers SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    now,
    customerId
  );
  if (status === 'suspended') {
    db.prepare('DELETE FROM sessions WHERE customer_id = ?').run(customerId);
  }

  logAdminAction(db, {
    admin,
    actionType: 'customer_status_updated',
    affectedEntity: 'customer',
    affectedId: customerId,
    previousValue: { status: existing.status },
    newValue: { status, email: existing.email },
  });

  return getAdminCustomerDetails(db, customerId).customer;
}
