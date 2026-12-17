import { HttpError } from '../utils/http.mjs';
import { logAdminAction } from './adminAuthService.mjs';
import { listCustomerAddresses } from './addressService.mjs';
import { mapOrderRow } from './orderService.mjs';

export async function listAdminCustomers(db, { q = '', status = 'all' } = {}) {
  const rows = await db.all(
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
  );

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

export async function getAdminCustomerDetails(db, customerId) {
  const row = await db.get('SELECT * FROM customers WHERE id = ?', customerId);
  if (!row) throw new HttpError(404, 'Customer not found.');

  const addresses = await listCustomerAddresses(db, customerId);
  const orderRows = await db.all(
    'SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC',
    customerId
  );

  const orders = await Promise.all(orderRows.map((o) => mapOrderRow(db, o)));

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
    orders,
  };
}

export async function updateCustomerStatus(db, admin, customerId, status) {
  if (status !== 'active' && status !== 'suspended') {
    throw new HttpError(400, 'Invalid customer account status.');
  }
  const existing = await db.get(
    'SELECT id, status, email FROM customers WHERE id = ?',
    customerId
  );
  if (!existing) throw new HttpError(404, 'Customer not found.');

  const now = new Date().toISOString();
  await db.run('UPDATE customers SET status = ?, updated_at = ? WHERE id = ?', status, now, customerId);
  if (status === 'suspended') {
    await db.run('DELETE FROM sessions WHERE customer_id = ?', customerId);
  }

  await logAdminAction(db, {
    admin,
    actionType: 'customer_status_updated',
    affectedEntity: 'customer',
    affectedId: customerId,
    previousValue: { status: existing.status },
    newValue: { status, email: existing.email },
  });

  const detail = await getAdminCustomerDetails(db, customerId);
  return detail.customer;
}
