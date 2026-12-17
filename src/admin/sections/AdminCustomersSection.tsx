import React, { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  adminDashboardApi,
  AdminCustomerSummary,
} from '../../services/adminApi';
import { OrderRecord, SavedAddress } from '../../services/api';
import { formatPrice } from '../../utils/format';
import { Button } from '../../components/Button';

export const AdminCustomersSection: React.FC = () => {
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<{
    customer: AdminCustomerSummary;
    addresses: SavedAddress[];
    orders: OrderRecord[];
  } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminDashboardApi.getCustomers(q, statusFilter);
      setCustomers(res.customers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const openCustomerDetail = async (id: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const res = await adminDashboardApi.getCustomerDetail(id);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer profile.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleStatus = async (customer: AdminCustomerSummary) => {
    const nextStatus = customer.status === 'active' ? 'suspended' : 'active';
    setTogglingId(customer.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await adminDashboardApi.updateCustomerStatus(customer.id, nextStatus);
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, status: res.customer.status } : c))
      );
      if (detail && detail.customer.id === customer.id) {
        setDetail({ ...detail, customer: { ...detail.customer, status: res.customer.status } });
      }
      setFeedback(
        `${customer.fullName} is now ${nextStatus === 'active' ? 'Active' : 'Suspended'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update customer status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Customers ({customers.length})</h2>
            <p className="text-sm text-muted">
              Review registered accounts, saved delivery addresses, order totals, and account access.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void loadCustomers()}>
            Refresh
          </Button>
        </div>

        <div className="admin-toolbar">
          <input
            type="search"
            className="admin-input"
            placeholder="Search by name, email, or phone..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ minWidth: '240px', flex: 1 }}
          />
          <select
            className="admin-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended')}
          >
            <option value="all">All Account Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {feedback && <p className="text-sm" style={{ color: 'var(--color-success)' }}>{feedback}</p>}
        {error && <p className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>}

        {loading ? (
          <p className="text-sm text-muted">Loading customers...</p>
        ) : customers.length === 0 ? (
          <p className="text-sm text-muted">No registered customers match your filter.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Orders</th>
                  <th>Order Value</th>
                  <th>Paid Spend</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.fullName}</strong>
                      <div className="text-xs text-muted">{c.email}</div>
                    </td>
                    <td>{c.phone || '—'}</td>
                    <td>
                      <span
                        className={`admin-pill ${
                          c.status === 'active' ? 'admin-pill--success' : 'admin-pill--danger'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>{c.totalOrders}</td>
                    <td>{formatPrice(c.totalOrderValue)}</td>
                    <td>{formatPrice(c.paidValue)}</td>
                    <td className="text-xs">{c.createdAt.slice(0, 10)}</td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => void openCustomerDetail(c.id)}
                          disabled={detailLoading}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          className={`admin-mini-btn ${
                            c.status === 'active' ? 'admin-mini-btn--danger' : ''
                          }`}
                          disabled={togglingId === c.id}
                          onClick={() => void handleToggleStatus(c)}
                        >
                          {togglingId === c.id
                            ? 'Saving...'
                            : c.status === 'active'
                            ? 'Suspend'
                            : 'Reactivate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal">
            <div className="admin-modal__head">
              <div>
                <h3>{detail.customer.fullName}</h3>
                <p className="text-xs text-muted">
                  {detail.customer.email} · {detail.customer.phone || 'No phone on file'} · Joined{' '}
                  {detail.customer.createdAt.slice(0, 10)}
                </p>
              </div>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setDetail(null)}
                aria-label="Close customer profile"
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-actions-row" style={{ justifyContent: 'space-between' }}>
              <div className="admin-actions-row">
                <span
                  className={`admin-pill ${
                    detail.customer.status === 'active' ? 'admin-pill--success' : 'admin-pill--danger'
                  }`}
                >
                  Account: {detail.customer.status}
                </span>
                <span className="admin-pill admin-pill--sky">
                  Total Orders: {detail.orders.length}
                </span>
              </div>
              <Button
                variant={detail.customer.status === 'active' ? 'ghost' : 'secondary'}
                size="sm"
                onClick={() => void handleToggleStatus(detail.customer)}
                disabled={togglingId === detail.customer.id}
              >
                {detail.customer.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
              </Button>
            </div>

            <div>
              <h4 style={{ marginBottom: '0.5rem' }}>Saved Delivery Addresses ({detail.addresses.length})</h4>
              {detail.addresses.length === 0 ? (
                <p className="text-xs text-muted">No saved delivery addresses yet.</p>
              ) : (
                <div className="admin-form-grid admin-form-grid--2">
                  {detail.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      style={{
                        padding: '0.75rem',
                        borderRadius: '10px',
                        border: '1px solid var(--color-border-soft)',
                        background: 'var(--color-ivory)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <strong>{addr.label || 'Address'}</strong>
                        {addr.isDefault && <span className="admin-pill admin-pill--gold">Default</span>}
                      </div>
                      <p className="text-xs">{addr.recipientName} ({addr.phone})</p>
                      <p className="text-xs text-muted">
                        {addr.streetAddress}, {addr.area}, {addr.district}, {addr.division}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 style={{ marginBottom: '0.5rem' }}>Order History ({detail.orders.length})</h4>
              {detail.orders.length === 0 ? (
                <p className="text-xs text-muted">This customer has not placed any orders yet.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Payment</th>
                        <th>Order Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.orders.map((o) => (
                        <tr key={o.id}>
                          <td><strong>{o.orderNumber}</strong></td>
                          <td className="text-xs">{o.createdAt.slice(0, 10)}</td>
                          <td>{formatPrice(o.finalTotal)}</td>
                          <td>
                            <span className="text-xs">
                              {o.paymentMethod.toUpperCase()} ({o.paymentStatus})
                            </span>
                          </td>
                          <td>
                            <span className="admin-pill admin-pill--sky">{o.orderStatus}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
