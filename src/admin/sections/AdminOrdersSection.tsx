import React, { useCallback, useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { BrandLogo, useBrandIdentity } from '../../components/BrandLogo';
import { adminDashboardApi } from '../../services/adminApi';
import { OrderRecord } from '../../services/api';
import { formatSelectedVariations } from '../../utils/cart';
import { formatPrice } from '../../utils/format';
import { Button } from '../../components/Button';

const NEXT_STATUS_OPTIONS: Record<string, string[]> = {
  'Pending Confirmation': ['Confirmed', 'Processing', 'Cancelled'],
  Confirmed: ['Processing', 'Shipped', 'Cancelled'],
  Processing: ['Shipped', 'Out for Delivery', 'Cancelled'],
  Shipped: ['Out for Delivery', 'Delivered'],
  'Out for Delivery': ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

export const AdminOrdersSection: React.FC = () => {
  const { reloadCatalog } = useCatalog();
  const { brandSubtitle, address } = useBrandIdentity();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [q, setQ] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');

  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [invoiceMode, setInvoiceMode] = useState(false);

  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [markCodCollected, setMarkCodCollected] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminDashboardApi.getOrders({
        q,
        orderStatus,
        paymentStatus,
        paymentMethod,
        dateFrom,
        dateTo,
        sortBy,
        page,
        limit: 12,
      });
      setOrders(res.orders);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [q, orderStatus, paymentStatus, paymentMethod, dateFrom, dateTo, sortBy, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openOrder = (order: OrderRecord, asInvoice = false) => {
    setSelectedOrder(order);
    setInvoiceMode(asInvoice);
    const options = NEXT_STATUS_OPTIONS[order.orderStatus] || [];
    setNextStatus(options[0] || '');
    setStatusNote('');
    setMarkCodCollected(false);
    setError(null);
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !nextStatus) return;
    if (
      nextStatus === 'Cancelled' &&
      !window.confirm(`Cancel order #${selectedOrder.orderNumber} and restore stock?`)
    ) {
      return;
    }

    setUpdating(true);
    setError(null);
    try {
      const res = await adminDashboardApi.updateOrderStatus(selectedOrder.orderNumber, {
        orderStatus: nextStatus,
        note: statusNote.trim() || undefined,
        markCodCollected: nextStatus === 'Delivered' && markCodCollected,
      });
      setSelectedOrder(res.order);
      const nextOpts = NEXT_STATUS_OPTIONS[res.order.orderStatus] || [];
      setNextStatus(nextOpts[0] || '');
      setStatusNote('');
      setFeedback(`Order #${res.order.orderNumber} updated to "${res.order.orderStatus}".`);
      await Promise.all([loadOrders(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="admin-card">
      <div className="admin-card__head">
        <div>
          <h2>Orders ({total})</h2>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-slate-500)' }}>
            Process customer orders, advance fulfillment statuses, review payments, and print
            invoices.
          </p>
        </div>
      </div>

      {feedback && <div className="auth-alert auth-alert--success">{feedback}</div>}
      {error && <div className="auth-alert auth-alert--error">{error}</div>}

      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-input"
          placeholder="Order #, customer name, or phone..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="admin-select"
          value={orderStatus}
          onChange={(e) => {
            setOrderStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Order Statuses</option>
          <option value="Pending Confirmation">Pending Confirmation</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Processing">Processing</option>
          <option value="Shipped">Shipped</option>
          <option value="Out for Delivery">Out for Delivery</option>
          <option value="Delivered">Delivered</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <select
          className="admin-select"
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Methods</option>
          <option value="cod">Pay on Pickup / Local Delivery</option>
          <option value="stripe">Stripe (Card)</option>
        </select>
        <select
          className="admin-select"
          value={paymentStatus}
          onChange={(e) => {
            setPaymentStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Payment Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Paid">Paid</option>
          <option value="Failed">Failed</option>
          <option value="Cancelled">Cancelled</option>
          <option value="Refunded">Refunded</option>
        </select>
        <input
          type="date"
          className="admin-input"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Filter from date"
        />
        <input
          type="date"
          className="admin-input"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="Filter to date"
        />
        <select
          className="admin-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="date_desc">Newest First</option>
          <option value="date_asc">Oldest First</option>
          <option value="value_desc">Highest Value</option>
          <option value="value_asc">Lowest Value</option>
        </select>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Qty</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Order Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8}>Loading orders...</td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8}>No orders match your filters.</td>
              </tr>
            ) : (
              orders.map((ord) => (
                <tr key={ord.id}>
                  <td>
                    <strong>#{ord.orderNumber}</strong>
                  </td>
                  <td>
                    <strong>{ord.customerName}</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-slate-500)' }}>
                      {ord.customerPhone}
                    </div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {new Date(ord.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })}
                  </td>
                  <td>{ord.totalQuantity}</td>
                  <td>
                    <strong>{formatPrice(ord.finalTotal)}</strong>
                  </td>
                  <td>
                    <span className="admin-pill admin-pill--gold">
                      {ord.paymentMethod.toUpperCase()} · {ord.paymentStatus}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`admin-pill ${
                        ord.orderStatus === 'Cancelled'
                          ? 'admin-pill--danger'
                          : ord.orderStatus === 'Delivered'
                            ? 'admin-pill--success'
                            : 'admin-pill--sky'
                      }`}
                    >
                      {ord.orderStatus}
                    </span>
                  </td>
                  <td>
                    <div className="admin-actions-row">
                      <button
                        type="button"
                        className="admin-mini-btn"
                        onClick={() => openOrder(ord, false)}
                      >
                        Manage
                      </button>
                      <button
                        type="button"
                        className="admin-mini-btn"
                        onClick={() => openOrder(ord, true)}
                      >
                        Invoice
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="catalog-pagination">
          <button
            type="button"
            className="catalog-page-btn"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span style={{ fontSize: 'var(--text-xs)' }}>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="catalog-page-btn"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}

      {/* Order Management / Printable Invoice Modal */}
      {selectedOrder && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setSelectedOrder(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head no-print">
              <div>
                <h2>
                  {invoiceMode
                    ? `Invoice — #${selectedOrder.orderNumber}`
                    : `Order #${selectedOrder.orderNumber}`}
                </h2>
                <small style={{ color: 'var(--color-slate-500)' }}>
                  Placed {new Date(selectedOrder.createdAt).toLocaleString('en-US')}
                </small>
              </div>
              <div className="admin-actions-row">
                <button
                  type="button"
                  className="admin-mini-btn"
                  onClick={() => setInvoiceMode((m) => !m)}
                >
                  {invoiceMode ? 'Manage View' : 'Invoice View'}
                </button>
                <button
                  type="button"
                  className="admin-mini-btn"
                  onClick={() => {
                    setInvoiceMode(true);
                    window.setTimeout(() => window.print(), 100);
                  }}
                >
                  <Printer size={13} style={{ display: 'inline', marginRight: 4 }} /> Print / PDF
                </button>
                <button
                  type="button"
                  className="admin-mini-btn"
                  onClick={() => setSelectedOrder(null)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {invoiceMode ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderBottom: '2px solid var(--color-gold-400)',
                    paddingBottom: '0.75rem',
                  }}
                >
                  <div>
                    <BrandLogo variant="horizontal" />
                    <div style={{ marginTop: '0.2rem', fontSize: 'var(--text-xs)', color: 'var(--color-slate-600)' }}>
                      {brandSubtitle ? `${brandSubtitle} · ` : ''}
                      {address}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 'var(--text-xs)' }}>
                    <strong>INVOICE</strong>
                    <div>Order #{selectedOrder.orderNumber}</div>
                    <div>
                      Date: {new Date(selectedOrder.createdAt).toLocaleDateString('en-US')}
                    </div>
                    <div>
                      Payment: {selectedOrder.paymentMethod.toUpperCase()} (
                      {selectedOrder.paymentStatus})
                    </div>
                  </div>
                </div>

                <div className="admin-form-grid admin-form-grid--2" style={{ fontSize: 'var(--text-xs)' }}>
                  <div>
                    <strong>Billed To:</strong>
                    <div>{selectedOrder.customerName}</div>
                    <div>{selectedOrder.customerEmail}</div>
                    <div>{selectedOrder.customerPhone}</div>
                  </div>
                  <div>
                    <strong>Deliver To ({selectedOrder.deliveryZoneName}):</strong>
                    <div>{selectedOrder.deliveryAddress.recipientName}</div>
                    <div>{selectedOrder.deliveryAddress.streetAddress}</div>
                    <div>
                      {selectedOrder.deliveryAddress.area}, {selectedOrder.deliveryAddress.district},{' '}
                      {selectedOrder.deliveryAddress.division}
                    </div>
                  </div>
                </div>

                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Variation</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((it) => (
                      <tr key={it.id}>
                        <td>{it.productName}</td>
                        <td>{formatSelectedVariations(it.selectedVariations) || '—'}</td>
                        <td>{it.quantity}</td>
                        <td>{formatPrice(it.unitPrice)}</td>
                        <td>{formatPrice(it.itemSubtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div style={{ marginLeft: 'auto', minWidth: 240, fontSize: 'var(--text-sm)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Subtotal:</span>
                    <strong>{formatPrice(selectedOrder.productSubtotal)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Delivery:</span>
                    <strong>{formatPrice(selectedOrder.deliveryCharge)}</strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginTop: 6,
                      paddingTop: 6,
                      borderTop: '1px solid var(--color-border-gold)',
                      fontSize: '1.05rem',
                    }}
                  >
                    <strong>Total:</strong>
                    <strong>{formatPrice(selectedOrder.finalTotal)}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="admin-form-grid admin-form-grid--2">
                  <div className="admin-card">
                    <h3>Customer &amp; Delivery</h3>
                    <div style={{ fontSize: 'var(--text-xs)', lineHeight: 1.6 }}>
                      <strong>{selectedOrder.customerName}</strong> ({selectedOrder.customerEmail})
                      <div>Phone: {selectedOrder.customerPhone}</div>
                      <hr style={{ border: 'none', borderTop: '1px solid #eef4f9', marginBlock: 6 }} />
                      <div>
                        <strong>Deliver to:</strong> {selectedOrder.deliveryAddress.recipientName} (
                        {selectedOrder.deliveryAddress.phone})
                      </div>
                      <div>
                        {selectedOrder.deliveryAddress.streetAddress},{' '}
                        {selectedOrder.deliveryAddress.area},{' '}
                        {selectedOrder.deliveryAddress.district},{' '}
                        {selectedOrder.deliveryAddress.division}
                      </div>
                      <div>Zone: {selectedOrder.deliveryZoneName}</div>
                      {selectedOrder.deliveryAddress.deliveryInstructions && (
                        <div>Instructions: {selectedOrder.deliveryAddress.deliveryInstructions}</div>
                      )}
                    </div>
                  </div>

                  <div className="admin-card">
                    <h3>Payment &amp; Totals</h3>
                    <div style={{ fontSize: 'var(--text-xs)', lineHeight: 1.65 }}>
                      <div>
                        Method: <strong>{selectedOrder.paymentMethod.toUpperCase()}</strong>
                      </div>
                      <div>
                        Payment Status: <strong>{selectedOrder.paymentStatus}</strong>
                      </div>
                      <div>
                        Subtotal: {formatPrice(selectedOrder.productSubtotal)} · Delivery:{' '}
                        {formatPrice(selectedOrder.deliveryCharge)}
                      </div>
                      <div>
                        Final Total: <strong>{formatPrice(selectedOrder.finalTotal)}</strong>
                      </div>
                      {selectedOrder.payments[0]?.transactionRef && (
                        <div>Ref: {selectedOrder.payments[0].transactionRef}</div>
                      )}
                      {selectedOrder.paymentMethod !== 'cod' &&
                        selectedOrder.paymentStatus !== 'Paid' && (
                          <p style={{ color: 'var(--color-warning)', marginTop: 4 }}>
                            Online payments are only marked Paid via verified gateway callbacks.
                          </p>
                        )}
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Variation</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((it) => (
                        <tr key={it.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <img src={it.productImage} alt="" className="admin-thumb" />
                              <strong>{it.productName}</strong>
                            </div>
                          </td>
                          <td>{formatSelectedVariations(it.selectedVariations) || '—'}</td>
                          <td>{it.quantity}</td>
                          <td>{formatPrice(it.unitPrice)}</td>
                          <td>{formatPrice(it.itemSubtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Status Transition Form */}
                {(NEXT_STATUS_OPTIONS[selectedOrder.orderStatus] || []).length > 0 && (
                  <form
                    className="admin-card"
                    style={{ backgroundColor: 'var(--color-sky-50)' }}
                    onSubmit={handleUpdateStatus}
                  >
                    <h3>Update Order Status</h3>
                    <div className="admin-form-grid admin-form-grid--2">
                      <div className="auth-field">
                        <label>Next Status</label>
                        <select
                          className="auth-input"
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value)}
                        >
                          {(NEXT_STATUS_OPTIONS[selectedOrder.orderStatus] || []).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="auth-field">
                        <label>Status Note (Optional)</label>
                        <input
                          className="auth-input"
                          value={statusNote}
                          onChange={(e) => setStatusNote(e.target.value)}
                          placeholder="e.g. Packed and handed to courier"
                        />
                      </div>
                    </div>

                    {selectedOrder.paymentMethod === 'cod' &&
                      nextStatus === 'Delivered' &&
                      selectedOrder.paymentStatus === 'Pending' && (
                        <label className="auth-checkbox">
                          <input
                            type="checkbox"
                            checked={markCodCollected}
                            onChange={(e) => setMarkCodCollected(e.target.checked)}
                          />
                          <span>
                            Confirm Cash on Delivery payment ({formatPrice(selectedOrder.finalTotal)})
                            has been collected upon delivery
                          </span>
                        </label>
                      )}

                    <div>
                      <Button type="submit" variant="primary" size="sm" disabled={updating}>
                        {updating ? 'Updating...' : 'Update Order Status'}
                      </Button>
                    </div>
                  </form>
                )}

                {/* Timeline */}
                <div>
                  <h3 style={{ marginBottom: '0.5rem' }}>Order Timeline</h3>
                  <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: 'var(--text-xs)' }}>
                    {selectedOrder.statusHistory.map((h) => (
                      <li key={h.id}>
                        <strong>{h.orderStatus}</strong> ({h.paymentStatus}) — {h.note}{' '}
                        <span style={{ color: 'var(--color-slate-400)' }}>
                          · {h.actor} · {new Date(h.createdAt).toLocaleString('en-US')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
