import React, { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { adminDashboardApi, AdminDeliveryZone } from '../../services/adminApi';
import { formatPrice } from '../../utils/format';
import { Button } from '../../components/Button';

export const AdminDeliverySection: React.FC = () => {
  const [zones, setZones] = useState<AdminDeliveryZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [zoneType, setZoneType] = useState<'local_metro' | 'us_standard' | 'us_express' | 'custom'>('custom');
  const [deliveryCharge, setDeliveryCharge] = useState('5.99');
  const [estimatedRange, setEstimatedRange] = useState('');
  const [conditions, setConditions] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const loadZones = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminDashboardApi.getDeliveryZones();
      setZones(res.zones);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load delivery zones.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadZones();
  }, [loadZones]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setZoneType('custom');
    setDeliveryCharge('5.99');
    setEstimatedRange('');
    setConditions('');
    setSortOrder(String(zones.length + 1));
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (z: AdminDeliveryZone) => {
    setEditingId(z.id);
    setName(z.name);
    setSlug(z.slug);
    setZoneType(z.zoneType);
    setDeliveryCharge(String(z.deliveryCharge));
    setEstimatedRange(z.estimatedRange || '');
    setConditions(z.conditions || '');
    setSortOrder(String(z.sortOrder));
    setIsActive(z.isActive);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        name,
        slug: slug || undefined,
        zoneType,
        deliveryCharge: Number(deliveryCharge) || 0,
        estimatedRange,
        conditions,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      const res = editingId
        ? await adminDashboardApi.updateDeliveryZone(editingId, payload)
        : await adminDashboardApi.createDeliveryZone(payload);
      setZones(res.zones);
      setModalOpen(false);
      setFeedback(`Delivery zone "${name}" saved. Changes apply immediately at checkout.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save delivery zone.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (z: AdminDeliveryZone) => {
    setSaving(true);
    setError(null);
    try {
      const res = await adminDashboardApi.updateDeliveryZone(z.id, {
        name: z.name,
        slug: z.slug,
        zoneType: z.zoneType,
        deliveryCharge: z.deliveryCharge,
        estimatedRange: z.estimatedRange || '',
        conditions: z.conditions || '',
        sortOrder: z.sortOrder,
        isActive: !z.isActive,
      });
      setZones(res.zones);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to toggle delivery zone.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Delivery Zones & Charges ({zones.length})</h2>
            <p className="text-xs text-muted">
              Configure Cambridge, MA local pickup/delivery, US standard/express, and custom delivery regions with live USD fees.
            </p>
          </div>
          <Button size="sm" onClick={openCreate}>
            + Add Delivery Zone
          </Button>
        </div>

        {feedback && <p className="text-sm" style={{ color: 'var(--color-success)' }}>{feedback}</p>}
        {error && <p className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>}

        {loading ? (
          <p className="text-sm text-muted">Loading delivery zones...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Zone Name</th>
                  <th>Type</th>
                  <th>Charge (USD)</th>
                  <th>Estimated Timeframe</th>
                  <th>Conditions</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((z) => (
                  <tr key={z.id}>
                    <td>
                      <strong>{z.name}</strong>
                      <div className="text-xs text-muted">/{z.slug}</div>
                    </td>
                    <td className="text-xs">{z.zoneType}</td>
                    <td><strong>{formatPrice(z.deliveryCharge)}</strong></td>
                    <td className="text-xs">{z.estimatedRange || 'Standard schedule'}</td>
                    <td className="text-xs text-muted">{z.conditions || '—'}</td>
                    <td>
                      <span
                        className={`admin-pill ${
                          z.isActive ? 'admin-pill--success' : 'admin-pill--warning'
                        }`}
                      >
                        {z.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => openEdit(z)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="admin-mini-btn"
                          disabled={saving}
                          onClick={() => void handleQuickToggle(z)}
                        >
                          {z.isActive ? 'Disable' : 'Enable'}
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

      {modalOpen && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <form className="admin-modal" onSubmit={handleSave} style={{ maxWidth: '580px' }}>
            <div className="admin-modal__head">
              <h3>{editingId ? 'Edit Delivery Zone' : 'Add Delivery Zone'}</h3>
              <button type="button" className="admin-mini-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="admin-form-grid admin-form-grid--2">
              <label className="form-field">
                <span>Zone Name *</span>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
              </label>
              <label className="form-field">
                <span>Slug</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="auto-generated"
                />
              </label>
              <label className="form-field">
                <span>Zone Type</span>
                <select
                  value={zoneType}
                  onChange={(e) =>
                    setZoneType(
                      e.target.value as
                        | 'local_metro'
                        | 'us_standard'
                        | 'us_express'
                        | 'custom'
                    )
                  }
                >
                  <option value="local_metro">Washington DMV Local</option>
                  <option value="us_standard">US Standard</option>
                  <option value="us_express">US Express</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label className="form-field">
                <span>Delivery Charge ($ USD) *</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(e.target.value)}
                  required
                />
              </label>
              <label className="form-field">
                <span>Estimated Delivery Range</span>
                <input
                  type="text"
                  value={estimatedRange}
                  onChange={(e) => setEstimatedRange(e.target.value)}
                  placeholder="e.g., Typically 1–3 business days"
                />
              </label>
              <label className="form-field">
                <span>Sort Order</span>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </label>
            </div>

            <label className="form-field">
              <span>Delivery Conditions / Notes</span>
              <input
                type="text"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="e.g., Cash on Delivery supported for verified orders"
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Zone is active and selectable at checkout
            </label>

            <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Delivery Zone'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
