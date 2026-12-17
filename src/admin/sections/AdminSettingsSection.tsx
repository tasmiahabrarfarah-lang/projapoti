import React, { useCallback, useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useCatalog } from '../../context/CatalogContext';
import {
  adminDashboardApi,
  adminMediaApi,
  AdminActivityLogEntry,
  AdminUser,
} from '../../services/adminApi';
import { StoreBusinessInfo } from '../../types/catalog';
import { Button } from '../../components/Button';

const STAFF_PERMISSION_OPTIONS = [
  { key: 'products', label: 'Products Management' },
  { key: 'categories', label: 'Categories & Collections' },
  { key: 'inventory', label: 'Inventory & Stock Logs' },
  { key: 'orders', label: 'Orders & Status Updates' },
  { key: 'customers', label: 'Customers Management' },
  { key: 'promotions', label: 'Promotions & Homepage CMS' },
  { key: 'delivery', label: 'Delivery Zones & Charges' },
  { key: 'analytics', label: 'Reports & Analytics' },
  { key: 'settings', label: 'Store Business Settings' },
];

const DEFAULT_BUSINESS_INFO: StoreBusinessInfo = {
  storeName: 'Projapoti',
  bengaliName: 'Butterfly Boutique',
  logoUrl: '',
  contactEmail: '',
  contactPhone: '',
  businessAddress: 'Washington, D.C., USA',
  currencyCode: 'USD',
  currencySymbol: '$',
  studioHours: '',
  aboutTagline: '',
};

export const AdminSettingsSection: React.FC = () => {
  const { admin, hasPermission } = useAdminAuth();
  const { storefront, reloadCatalog } = useCatalog();
  const isSuperAdmin = hasPermission('admins');
  const canEditBusinessSettings = hasPermission('settings');

  const [business, setBusiness] = useState<StoreBusinessInfo>(
    storefront?.businessInfo || DEFAULT_BUSINESS_INFO
  );
  const [staffAdmins, setStaffAdmins] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AdminActivityLogEntry[]>([]);
  const [logEntityFilter, setLogEntityFilter] = useState('all');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Staff modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffPerms, setStaffPerms] = useState<string[]>(['products', 'orders']);
  const [staffStatus, setStaffStatus] = useState<'active' | 'inactive'>('active');

  useEffect(() => {
    if (storefront?.businessInfo) {
      setBusiness(storefront.businessInfo);
    }
  }, [storefront]);

  const loadData = useCallback(async () => {
    try {
      const logRes = await adminDashboardApi.getActivityLogs(logEntityFilter, 60);
      setLogs(logRes.logs);
      if (isSuperAdmin) {
        const staffRes = await adminDashboardApi.getStaffAdmins();
        setStaffAdmins(staffRes.admins);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings data.');
    }
  }, [isSuperAdmin, logEntityFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminDashboardApi.updateBusinessSettings(
        business as unknown as Record<string, unknown>
      );
      await reloadCatalog();
      setFeedback('Store business settings updated.');
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save business settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setSaving(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read logo file.'));
        reader.readAsDataURL(file);
      });
      const res = await adminMediaApi.uploadImage({ base64Data, filename: file.name });
      setBusiness((prev) => ({ ...prev, logoUrl: res.url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const openCreateStaff = () => {
    setEditingStaffId(null);
    setStaffName('');
    setStaffEmail('');
    setStaffPassword('');
    setStaffPerms(['products', 'inventory', 'orders']);
    setStaffStatus('active');
    setError(null);
    setStaffModalOpen(true);
  };

  const openEditStaff = (member: AdminUser) => {
    setEditingStaffId(member.id);
    setStaffName(member.fullName);
    setStaffEmail(member.email);
    setStaffPassword('');
    setStaffPerms(member.permissions);
    setStaffStatus(member.status);
    setError(null);
    setStaffModalOpen(true);
  };

  const toggleStaffPerm = (key: string) => {
    setStaffPerms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      if (editingStaffId) {
        await adminDashboardApi.updateStaffAdmin(editingStaffId, {
          permissions: staffPerms,
          status: staffStatus,
        });
        setFeedback(`Updated permissions for ${staffEmail}.`);
      } else {
        await adminDashboardApi.createStaffAdmin({
          fullName: staffName,
          email: staffEmail,
          password: staffPassword,
          permissions: staffPerms,
        });
        setFeedback(`Staff account created for ${staffEmail}.`);
      }
      setStaffModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff administrator.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {feedback && (
        <div className="admin-card" style={{ borderColor: 'var(--color-success)' }}>
          <p className="text-sm" style={{ color: 'var(--color-success)' }}>{feedback}</p>
        </div>
      )}
      {error && (
        <div className="admin-card" style={{ borderColor: 'var(--color-danger)' }}>
          <p className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>
        </div>
      )}

      {/* 1. Store & Contact Settings */}
      <form className="admin-card" onSubmit={handleSaveBusiness}>
        <div className="admin-card__head">
          <div>
            <h2>Store & Contact Settings</h2>
            <p className="text-xs text-muted">
              Update public store contact details, Washington, D.C. studio hours, and branding (currency fixed to USD $).
            </p>
          </div>
          {!canEditBusinessSettings && (
            <span className="admin-pill admin-pill--warning">Read-only for your role</span>
          )}
        </div>

        <div className="admin-form-grid admin-form-grid--2">
          <label className="form-field">
            <span>Store Name</span>
            <input
              type="text"
              value={business.storeName}
              onChange={(e) => setBusiness({ ...business, storeName: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
          <label className="form-field">
            <span>Boutique Subtitle</span>
            <input
              type="text"
              value={business.bengaliName}
              onChange={(e) => setBusiness({ ...business, bengaliName: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
          <label className="form-field">
            <span>Contact Email</span>
            <input
              type="email"
              value={business.contactEmail}
              onChange={(e) => setBusiness({ ...business, contactEmail: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
          <label className="form-field">
            <span>WhatsApp / Phone</span>
            <input
              type="text"
              value={business.contactPhone}
              onChange={(e) => setBusiness({ ...business, contactPhone: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
          <label className="form-field">
            <span>Business Address</span>
            <input
              type="text"
              value={business.businessAddress}
              onChange={(e) => setBusiness({ ...business, businessAddress: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
          <label className="form-field">
            <span>Studio Hours</span>
            <input
              type="text"
              value={business.studioHours}
              onChange={(e) => setBusiness({ ...business, studioHours: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
        </div>

        <div className="admin-form-grid admin-form-grid--2">
          <label className="form-field">
            <span>Brand Tagline</span>
            <input
              type="text"
              value={business.aboutTagline}
              onChange={(e) => setBusiness({ ...business, aboutTagline: e.target.value })}
              disabled={!canEditBusinessSettings}
            />
          </label>
          <div className="form-field">
            <span>Store Logo URL / Upload</span>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                type="text"
                value={business.logoUrl}
                onChange={(e) => setBusiness({ ...business, logoUrl: e.target.value })}
                disabled={!canEditBusinessSettings}
                style={{ flex: 1 }}
              />
              {canEditBusinessSettings && (
                <label className="admin-mini-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Upload size={13} /> Upload
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {canEditBusinessSettings && (
          <div>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save Business Settings'}
            </Button>
          </div>
        )}
      </form>

      {/* 2. Staff & Access Control (Super Admin only) */}
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Administrator Accounts & RBAC</h2>
            <p className="text-xs text-muted">
              No public admin registration exists. Initial owner accounts are provisioned via{' '}
              <code>npm run admin:create</code> or server environment configuration.
            </p>
          </div>
          {isSuperAdmin && (
            <Button size="sm" onClick={openCreateStaff}>
              + Invite Staff Admin
            </Button>
          )}
        </div>

        {!isSuperAdmin ? (
          <p className="text-sm text-muted">
            Signed in as <strong>{admin?.email}</strong> ({admin?.role}). Only Super Admins can manage staff accounts and permissions.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name & Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Permissions</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staffAdmins.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <strong>{member.fullName}</strong>
                      <div className="text-xs text-muted">{member.email}</div>
                    </td>
                    <td>
                      <span
                        className={`admin-pill ${
                          member.role === 'super_admin' ? 'admin-pill--gold' : 'admin-pill--sky'
                        }`}
                      >
                        {member.role}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`admin-pill ${
                          member.status === 'active' ? 'admin-pill--success' : 'admin-pill--danger'
                        }`}
                      >
                        {member.status}
                      </span>
                    </td>
                    <td className="text-xs">
                      {member.role === 'super_admin'
                        ? 'Full Owner Access'
                        : member.permissions.join(', ') || 'Overview only'}
                    </td>
                    <td className="text-xs">{member.lastLoginAt ? member.lastLoginAt.slice(0, 16) : 'Never'}</td>
                    <td>
                      {member.id !== admin?.id && (
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => openEditStaff(member)}
                        >
                          Edit Access
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Admin Activity Log */}
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Recent Admin Activity Log</h2>
            <p className="text-xs text-muted">
              Auditable trail of product, inventory, order, customer, CMS, and permission changes.
            </p>
          </div>
          <select
            className="admin-select"
            value={logEntityFilter}
            onChange={(e) => setLogEntityFilter(e.target.value)}
          >
            <option value="all">All Entities</option>
            <option value="product">Products</option>
            <option value="category">Categories</option>
            <option value="collection">Collections</option>
            <option value="inventory">Inventory</option>
            <option value="order">Orders</option>
            <option value="customer">Customers</option>
            <option value="promotion">Promotions / CMS</option>
            <option value="delivery_zone">Delivery Zones</option>
            <option value="settings">Settings</option>
            <option value="admin_user">Admin Accounts</option>
          </select>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Admin</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-sm text-muted">
                    No administrative actions recorded yet for this filter.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="text-xs">{entry.createdAt.slice(0, 19).replace('T', ' ')}</td>
                    <td className="text-xs">{entry.adminEmail}</td>
                    <td>
                      <span className="admin-pill admin-pill--sky">{entry.actionType}</span>
                    </td>
                    <td className="text-xs">
                      {entry.affectedEntity}
                      {entry.affectedId ? ` (${entry.affectedId})` : ''}
                    </td>
                    <td className="text-xs text-muted">
                      {entry.newValue ? JSON.stringify(entry.newValue).slice(0, 90) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {staffModalOpen && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <form className="admin-modal" onSubmit={handleSaveStaff} style={{ maxWidth: '580px' }}>
            <div className="admin-modal__head">
              <h3>{editingStaffId ? `Edit Staff Access (${staffEmail})` : 'Create Staff Administrator'}</h3>
              <button type="button" className="admin-mini-btn" onClick={() => setStaffModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            {!editingStaffId && (
              <div className="admin-form-grid admin-form-grid--2">
                <label className="form-field">
                  <span>Full Name *</span>
                  <input
                    type="text"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Staff Email *</span>
                  <input
                    type="email"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    required
                  />
                </label>
                <label className="form-field" style={{ gridColumn: '1 / -1' }}>
                  <span>Initial Password (min 8 chars, mixed case + number) *</span>
                  <input
                    type="password"
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    required
                  />
                </label>
              </div>
            )}

            {editingStaffId && (
              <label className="form-field">
                <span>Account Status</span>
                <select
                  value={staffStatus}
                  onChange={(e) => setStaffStatus(e.target.value as 'active' | 'inactive')}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive (Disabled)</option>
                </select>
              </label>
            )}

            <div>
              <span className="text-xs" style={{ fontWeight: 700, display: 'block', marginBottom: '0.5rem' }}>
                Assigned Dashboard Permissions
              </span>
              <div className="admin-form-grid admin-form-grid--2">
                {STAFF_PERMISSION_OPTIONS.map((opt) => (
                  <label
                    key={opt.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={staffPerms.includes(opt.key)}
                      onChange={() => toggleStaffPerm(opt.key)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="ghost" onClick={() => setStaffModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingStaffId ? 'Update Permissions' : 'Create Staff Account'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
