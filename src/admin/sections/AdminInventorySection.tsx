import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import {
  adminDashboardApi,
  InventoryMovementEntry,
  InventoryOverviewResponse,
} from '../../services/adminApi';
import { Product } from '../../types/catalog';
import { Button } from '../../components/Button';

export const AdminInventorySection: React.FC = () => {
  const { reloadCatalog } = useCatalog();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [data, setData] = useState<InventoryOverviewResponse | null>(null);
  const [movements, setMovements] = useState<InventoryMovementEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Adjust Stock Modal
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [mode, setMode] = useState<'add' | 'reduce' | 'set'>('add');
  const [qtyInput, setQtyInput] = useState('5');
  const [thresholdInput, setThresholdInput] = useState('5');
  const [txType, setTxType] = useState('restock');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, movRes] = await Promise.all([
        adminDashboardApi.getInventory({ filter, q }),
        adminDashboardApi.getInventoryMovements('all', 50),
      ]);
      setData(invRes);
      setMovements(movRes.movements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [filter, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdjust = (p: Product, defaultMode: 'add' | 'reduce' | 'set' = 'add') => {
    setAdjustTarget(p);
    setMode(defaultMode);
    setQtyInput(defaultMode === 'set' ? String(p.stockQuantity) : '5');
    setThresholdInput(String(p.lowStockThreshold ?? 5));
    setTxType(defaultMode === 'add' ? 'restock' : 'manual_adjustment');
    setReason('');
    setError(null);
  };

  const handleApplyAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    setError(null);
    try {
      await adminDashboardApi.adjustInventory(adjustTarget.id, {
        mode,
        quantity: Number(qtyInput),
        lowStockThreshold: Number(thresholdInput),
        transactionType: txType,
        reason: reason.trim() || `Admin ${mode} stock adjustment`,
      });
      setFeedback(`Updated inventory for "${adjustTarget.name}".`);
      setAdjustTarget(null);
      await Promise.all([load(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUnavailable = async (p: Product, markUnavailable: boolean) => {
    try {
      await adminDashboardApi.adjustInventory(p.id, {
        mode: 'set',
        quantity: p.stockQuantity,
        markUnavailable,
        reactivate: !markUnavailable,
        transactionType: 'manual_adjustment',
        reason: markUnavailable
          ? 'Marked unavailable by administrator'
          : 'Reactivated by administrator',
      });
      setFeedback(
        markUnavailable ? `Marked "${p.name}" unavailable.` : `Reactivated "${p.name}".`
      );
      await Promise.all([load(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  return (
    <>
      {feedback && <div className="auth-alert auth-alert--success">{feedback}</div>}
      {error && <div className="auth-alert auth-alert--error">{error}</div>}

      {/* Low-stock & Out-of-stock Alerts */}
      {data &&
        (data.alerts.lowStock.length > 0 ||
          data.alerts.outOfStock.length > 0 ||
          data.alerts.unavailableVariations.length > 0) && (
          <div className="admin-card" style={{ borderColor: '#e5c17d', backgroundColor: '#fffcf4' }}>
            <div className="admin-card__head">
              <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={18} color="#B5812B" /> Stock Alerts
              </h2>
              <div className="admin-actions-row">
                <button
                  type="button"
                  className="admin-mini-btn"
                  onClick={() => setFilter('low_stock')}
                >
                  Low Stock ({data.alerts.lowStock.length})
                </button>
                <button
                  type="button"
                  className="admin-mini-btn admin-mini-btn--danger"
                  onClick={() => setFilter('out_of_stock')}
                >
                  Out of Stock ({data.alerts.outOfStock.length})
                </button>
              </div>
            </div>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-slate-700)' }}>
              Low-stock threshold alerts trigger automatically based on each product&apos;s
              configured threshold. Unavailable variations:{' '}
              {data.alerts.unavailableVariations.length}.
            </p>
          </div>
        )}

      {/* Stock Table */}
      <div className="admin-card">
        <div className="admin-card__head">
          <h2>Inventory Control</h2>
          <div className="admin-toolbar">
            <input
              type="search"
              className="admin-input"
              placeholder="Search name or SKU..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select
              className="admin-select"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All Products</option>
              <option value="low_stock">Low Stock Only</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="unavailable">Unavailable / Coming Soon</option>
            </select>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Current Stock</th>
                <th>Threshold</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading inventory...</td>
                </tr>
              ) : (data?.items || []).length === 0 ? (
                <tr>
                  <td colSpan={6}>No matching inventory records.</td>
                </tr>
              ) : (
                (data?.items || []).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>
                      <code>{p.sku}</code>
                    </td>
                    <td>
                      <strong>{p.stockQuantity}</strong>
                    </td>
                    <td>{p.lowStockThreshold ?? 5}</td>
                    <td>
                      <span
                        className={`admin-pill ${
                          p.stockQuantity <= 0 || p.availabilityStatus === 'out_of_stock'
                            ? 'admin-pill--danger'
                            : p.stockQuantity <= (p.lowStockThreshold ?? 5)
                              ? 'admin-pill--warning'
                              : 'admin-pill--success'
                        }`}
                      >
                        {p.availabilityStatus === 'almost_gone'
                          ? 'Low Stock'
                          : p.availabilityStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => openAdjust(p, 'add')}
                        >
                          + Restock
                        </button>
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => openAdjust(p, 'set')}
                        >
                          Correct
                        </button>
                        {p.availabilityStatus === 'out_of_stock' && p.stockQuantity > 0 ? (
                          <button
                            type="button"
                            className="admin-mini-btn"
                            onClick={() => void handleToggleUnavailable(p, false)}
                          >
                            Reactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-mini-btn admin-mini-btn--danger"
                            onClick={() => void handleToggleUnavailable(p, true)}
                          >
                            Unavailable
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement History */}
      <div className="admin-card">
        <h3>Stock Movement History</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Type</th>
                <th>Prev → New</th>
                <th>Delta</th>
                <th>Reason</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7}>No stock movement history recorded yet.</td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {new Date(m.createdAt).toLocaleString('en-US', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td>
                      <strong>{m.productName}</strong>
                    </td>
                    <td>
                      <span className="admin-pill admin-pill--sky">
                        {m.transactionType.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td>
                      {m.previousQuantity ?? '—'} → {m.newQuantity ?? '—'}
                    </td>
                    <td>
                      <strong
                        style={{
                          color: m.quantityDelta >= 0 ? 'var(--color-success)' : 'var(--color-danger)',
                        }}
                      >
                        {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </strong>
                    </td>
                    <td>{m.reason}</td>
                    <td>{m.adminEmail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="admin-modal-backdrop" onClick={() => setAdjustTarget(null)} role="dialog" aria-modal="true">
          <div className="admin-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <h3>Adjust Stock: {adjustTarget.name}</h3>
              <button type="button" className="admin-mini-btn" onClick={() => setAdjustTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: 'var(--text-xs)' }}>
              Current stock: <strong>{adjustTarget.stockQuantity}</strong>
            </p>
            <form className="auth-form" onSubmit={handleApplyAdjustment}>
              <div className="admin-form-grid admin-form-grid--2">
                <div className="auth-field">
                  <label>Adjustment Mode</label>
                  <select
                    className="auth-input"
                    value={mode}
                    onChange={(e) => {
                      const nextMode = e.target.value as 'add' | 'reduce' | 'set';
                      setMode(nextMode);
                      setTxType(nextMode === 'add' ? 'restock' : 'manual_adjustment');
                    }}
                  >
                    <option value="add">Add Stock (+)</option>
                    <option value="reduce">Reduce Stock (-)</option>
                    <option value="set">Set Exact Count</option>
                  </select>
                </div>
                <div className="auth-field">
                  <label>Transaction Type</label>
                  <select
                    className="auth-input"
                    value={txType}
                    onChange={(e) => setTxType(e.target.value)}
                  >
                    <option value="restock">Restock</option>
                    <option value="manual_adjustment">Manual Adjustment</option>
                    <option value="correction">Correction</option>
                    <option value="return_restock">Return Restock</option>
                  </select>
                </div>
              </div>
              <div className="admin-form-grid admin-form-grid--2">
                <div className="auth-field">
                  <label>Quantity</label>
                  <input
                    type="number"
                    min={0}
                    className="auth-input"
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
                    required
                  />
                </div>
                <div className="auth-field">
                  <label>Low-Stock Threshold</label>
                  <input
                    type="number"
                    min={0}
                    className="auth-input"
                    value={thresholdInput}
                    onChange={(e) => setThresholdInput(e.target.value)}
                  />
                </div>
              </div>
              <div className="auth-field">
                <label>Reason (Logged in Audit History)</label>
                <input
                  className="auth-input"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Washington studio restock shipment arrived"
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'flex-end' }}>
                <Button variant="outline" onClick={() => setAdjustTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Apply Adjustment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
