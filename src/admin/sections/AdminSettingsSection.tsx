import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useCatalog } from '../../context/CatalogContext';
import {
  DEFAULT_BRAND_CONTENT,
  DEFAULT_BUSINESS_INFO,
  DEFAULT_PACKAGING_PROMOS,
  DEFAULT_PAYMENTS_TAX_INFO,
  DEFAULT_RETURNS_POLICY,
  DEFAULT_SHIPPING_POLICY,
  DEFAULT_SOCIAL_LINKS,
  DEFAULT_SUPPORT_INFO,
  resolveStorefrontInfo,
} from '../../config/storeDefaults';
import { resolveMediaUrl } from '../../services/api';
import {
  adminDashboardApi,
  adminMediaApi,
  AdminActivityLogEntry,
  AdminUser,
} from '../../services/adminApi';
import { BrandLogo, BRAND_LOGO_SRC } from '../../components/BrandLogo';
import { Button } from '../../components/Button';

type SettingsTabKey =
  | 'business'
  | 'support'
  | 'shipping'
  | 'returns'
  | 'payments'
  | 'packaging'
  | 'brand'
  | 'social';

const SETTINGS_TABS: { key: SettingsTabKey; label: string }[] = [
  { key: 'business', label: 'Business Info' },
  { key: 'support', label: 'Customer Support' },
  { key: 'shipping', label: 'Shipping & Delivery' },
  { key: 'returns', label: 'Returns & Refunds' },
  { key: 'payments', label: 'Payments & Taxes' },
  { key: 'packaging', label: 'Packaging & Promos' },
  { key: 'brand', label: 'Brand Content' },
  { key: 'social', label: 'Social Links' },
];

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

export const AdminSettingsSection: React.FC = () => {
  const { admin, hasPermission } = useAdminAuth();
  const { storefront, reloadCatalog } = useCatalog();
  const isSuperAdmin = hasPermission('admins');
  const canEditBusinessSettings = hasPermission('settings');

  const initialBundle = useMemo(() => resolveStorefrontInfo(storefront), [storefront]);

  const [activeTab, setActiveTab] = useState<SettingsTabKey>('business');
  const [business, setBusiness] = useState(initialBundle.business);
  const [support, setSupport] = useState(initialBundle.support);
  const [shipping, setShipping] = useState(initialBundle.shipping);
  const [returns, setReturns] = useState(initialBundle.returns);
  const [paymentsTax, setPaymentsTax] = useState(initialBundle.paymentsTax);
  const [packaging, setPackaging] = useState(initialBundle.packaging);
  const [brand, setBrand] = useState(initialBundle.brand);
  const [social, setSocial] = useState(initialBundle.social);
  const [savedSnapshot, setSavedSnapshot] = useState(JSON.stringify(initialBundle));

  const [staffAdmins, setStaffAdmins] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AdminActivityLogEntry[]>([]);
  const [logEntityFilter, setLogEntityFilter] = useState('all');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  // Staff modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffPerms, setStaffPerms] = useState<string[]>(['products', 'orders']);
  const [staffStatus, setStaffStatus] = useState<'active' | 'inactive'>('active');

  const applyBundle = useCallback((bundle: ReturnType<typeof resolveStorefrontInfo>) => {
    setBusiness(bundle.business);
    setSupport(bundle.support);
    setShipping(bundle.shipping);
    setReturns(bundle.returns);
    setPaymentsTax(bundle.paymentsTax);
    setPackaging(bundle.packaging);
    setBrand(bundle.brand);
    setSocial(bundle.social);
    setSavedSnapshot(JSON.stringify(bundle));
  }, []);

  useEffect(() => {
    if (!canEditBusinessSettings) {
      applyBundle(resolveStorefrontInfo(storefront));
      return;
    }
    adminDashboardApi
      .getStorefrontSettings()
      .then((cfg) => applyBundle(resolveStorefrontInfo(cfg)))
      .catch(() => applyBundle(resolveStorefrontInfo(storefront)));
  }, [canEditBusinessSettings, storefront, applyBundle]);

  const currentSnapshot = JSON.stringify({
    business,
    support,
    shipping,
    returns,
    paymentsTax,
    packaging,
    brand,
    social,
  });
  const isDirty = currentSnapshot !== savedSnapshot;

  // Warn browser tab close/reload if unsaved edits exist
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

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

  const validateEmailField = (val: string, label: string): string | null => {
    const clean = val.trim();
    if (!clean || clean.startsWith('[Confirm')) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
      ? null
      : `${label} must be a valid email address (or left blank).`;
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditBusinessSettings) return;

    if (business.storeName.trim().length < 2) {
      setError('Store Name must be at least 2 characters.');
      setActiveTab('business');
      return;
    }
    const busEmailErr = validateEmailField(business.contactEmail, 'Business contact email');
    if (busEmailErr) {
      setError(busEmailErr);
      setActiveTab('business');
      return;
    }
    const supEmailErr = validateEmailField(support.email, 'Customer support email');
    if (supEmailErr) {
      setError(supEmailErr);
      setActiveTab('support');
      return;
    }

    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await adminDashboardApi.updateStorefrontSettingsBundle({
        businessInfo: business,
        supportInfo: support,
        shippingPolicy: shipping,
        returnsPolicy: returns,
        paymentsTaxInfo: paymentsTax,
        packagingPromos: packaging,
        brandContent: brand,
        socialLinks: social,
      });
      applyBundle(resolveStorefrontInfo(updated));
      await reloadCatalog();
      setFeedback('All storefront settings saved and synchronized across the website.');
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save storefront settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelChanges = () => {
    try {
      const parsed = JSON.parse(savedSnapshot) as ReturnType<typeof resolveStorefrontInfo>;
      applyBundle(parsed);
      setError(null);
      setFeedback('Unsaved changes discarded.');
    } catch {
      applyBundle({
        business: DEFAULT_BUSINESS_INFO,
        support: DEFAULT_SUPPORT_INFO,
        shipping: DEFAULT_SHIPPING_POLICY,
        returns: DEFAULT_RETURNS_POLICY,
        paymentsTax: DEFAULT_PAYMENTS_TAX_INFO,
        packaging: DEFAULT_PACKAGING_PROMOS,
        brand: DEFAULT_BRAND_CONTENT,
        social: DEFAULT_SOCIAL_LINKS,
      });
    }
  };

  const handleConfirmReset = async () => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await adminDashboardApi.resetStorefrontSettings();
      applyBundle(resolveStorefrontInfo(updated));
      await reloadCatalog();
      setResetModalOpen(false);
      setFeedback('Storefront settings reset to safe Cambridge, MA defaults.');
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read logo file.'));
        reader.readAsDataURL(file);
      });
      const res = await adminMediaApi.uploadImage({ base64Data, filename: file.name });
      // Persist the uploaded logo immediately so it reflects everywhere without risking lost edits
      const updated = await adminDashboardApi.updateBusinessSettings({ logoUrl: res.url });
      setBusiness((prev) => ({ ...prev, logoUrl: res.url }));
      setSavedSnapshot((prev) => {
        try {
          const parsed = JSON.parse(prev) as ReturnType<typeof resolveStorefrontInfo>;
          parsed.business.logoUrl = res.url;
          return JSON.stringify(parsed);
        } catch {
          return JSON.stringify(resolveStorefrontInfo(updated));
        }
      });
      await reloadCatalog();
      setFeedback('New logo uploaded, saved, and updated across the header, footer, favicon, and admin panel.');
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAboutImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setSaving(true);
    setError(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await adminMediaApi.uploadImage({ base64Data, filename: file.name });
      setBrand((prev) => ({ ...prev, aboutImageUrl: res.url }));
      setFeedback('Story image uploaded. Click "Save All Changes" to publish it everywhere.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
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
        <div className="admin-card" style={{ borderColor: 'var(--color-success)' }} role="status">
          <p className="text-sm" style={{ color: 'var(--color-success)' }}>{feedback}</p>
        </div>
      )}
      {error && (
        <div className="admin-card" style={{ borderColor: 'var(--color-danger)' }} role="alert">
          <p className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>
        </div>
      )}

      {/* 1. Centralized 7-Section Business Information Manager */}
      <form className="admin-card" onSubmit={handleSaveAll} noValidate>
        <div className="admin-card__head">
          <div>
            <h2>Centralized Storefront Business Settings</h2>
            <p className="text-xs text-muted">
              Single source of truth synced to Header, Footer, Favicon, SEO Metadata, Homepage, About,
              Contact, Shipping &amp; Returns policies, PDP Delivery Card, Cart, Invoices, and Admin Panel.
              Informational fields do <strong>not</strong> alter live payment gateways, carrier API rates, or server tax math.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {!canEditBusinessSettings ? (
              <span className="admin-pill admin-pill--warning">Read-only for your role</span>
            ) : isDirty ? (
              <span className="admin-pill admin-pill--warning">Unsaved changes</span>
            ) : (
              <span className="admin-pill admin-pill--success">All changes saved</span>
            )}
          </div>
        </div>

        {/* Section Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1rem' }}>
          {SETTINGS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`admin-mini-btn ${activeTab === tab.key ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
              style={
                activeTab === tab.key
                  ? {
                      background: 'var(--color-sky-100)',
                      borderColor: 'var(--color-sky-500)',
                      color: 'var(--color-sky-700)',
                      fontWeight: 700,
                    }
                  : undefined
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab A: Business Information */}
        {activeTab === 'business' && (
          <div className="admin-form-grid admin-form-grid--2">
            <label className="form-field">
              <span>Store Name *</span>
              <input
                type="text"
                value={business.storeName}
                onChange={(e) => setBusiness({ ...business, storeName: e.target.value })}
                disabled={!canEditBusinessSettings}
                required
              />
            </label>
            <label className="form-field">
              <span>Short Location Label</span>
              <input
                type="text"
                value={business.bengaliName}
                onChange={(e) => setBusiness({ ...business, bengaliName: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Cambridge, MA"
              />
            </label>
            <label className="form-field">
              <span>Secondary Wordmark Label (Meaning)</span>
              <input
                type="text"
                value={business.brandMeaning || ''}
                onChange={(e) => setBusiness({ ...business, brandMeaning: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Butterfly"
              />
            </label>
            <label className="form-field">
              <span>Header / Footer Subtitle</span>
              <input
                type="text"
                value={business.brandSubtitle || ''}
                onChange={(e) => setBusiness({ ...business, brandSubtitle: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Stationery · Books · Gifts"
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Business Tagline</span>
              <input
                type="text"
                value={business.aboutTagline || ''}
                onChange={(e) => setBusiness({ ...business, aboutTagline: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Magical to explore. Effortless to shop."
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Business Location &amp; Street Address</span>
              <input
                type="text"
                value={business.businessAddress}
                onChange={(e) => setBusiness({ ...business, businessAddress: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Cambridge, Massachusetts, USA"
              />
            </label>
            <label className="form-field">
              <span>Store Opening Date</span>
              <input
                type="text"
                value={business.openingDate || ''}
                onChange={(e) => setBusiness({ ...business, openingDate: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Leave blank until confirmed"
              />
            </label>
            <label className="form-field">
              <span>Store Hours</span>
              <input
                type="text"
                value={business.studioHours}
                onChange={(e) => setBusiness({ ...business, studioHours: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Leave blank until confirmed"
              />
            </label>
            <label className="form-field">
              <span>Public Contact Email</span>
              <input
                type="email"
                value={business.contactEmail}
                onChange={(e) => setBusiness({ ...business, contactEmail: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field">
              <span>Public Phone (Optional)</span>
              <input
                type="text"
                value={business.contactPhone}
                onChange={(e) => setBusiness({ ...business, contactPhone: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.88rem',
                cursor: canEditBusinessSettings ? 'pointer' : 'default',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(business.localPickupAvailable)}
                onChange={(e) =>
                  setBusiness({ ...business, localPickupAvailable: e.target.checked })
                }
                disabled={!canEditBusinessSettings}
              />
              <span>Local pickup available in Cambridge, MA</span>
            </label>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Store Logo URL / Upload (applies to Header, Footer, Favicon, Crest, Invoices &amp; Admin Panel)</span>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={business.logoUrl}
                  onChange={(e) => setBusiness({ ...business, logoUrl: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  style={{ flex: 1, minWidth: '220px' }}
                />
                {canEditBusinessSettings && (
                  <>
                    <label
                      className="admin-mini-btn"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <Upload size={13} /> Upload &amp; Publish
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        hidden
                        onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      className="admin-mini-btn"
                      onClick={() => setBusiness((prev) => ({ ...prev, logoUrl: BRAND_LOGO_SRC }))}
                      disabled={saving}
                    >
                      Reset Logo
                    </button>
                  </>
                )}
              </div>
              <div
                style={{
                  marginTop: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.25rem',
                  flexWrap: 'wrap',
                  padding: '0.85rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border-soft)',
                  background: 'var(--color-sky-50)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span className="text-xs text-muted">Light Header Preview</span>
                  <BrandLogo variant="horizontal" tone="light" showTagline srcOverride={business.logoUrl} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem',
                    padding: '0.5rem 0.85rem',
                    borderRadius: '8px',
                    background: '#1e2c3a',
                  }}
                >
                  <span className="text-xs" style={{ color: '#b7cde0' }}>Dark Footer / Admin Preview</span>
                  <BrandLogo variant="horizontal" tone="dark" showTagline srcOverride={business.logoUrl} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab B: Customer Support */}
        {activeTab === 'support' && (
          <div className="admin-form-grid admin-form-grid--2">
            <label className="form-field">
              <span>Official Support Email</span>
              <input
                type="email"
                value={support.email}
                onChange={(e) => setSupport({ ...support, email: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="support@yourdomain.com"
              />
            </label>
            <label className="form-field">
              <span>Support Phone Number (Optional)</span>
              <input
                type="text"
                value={support.phone}
                onChange={(e) => setSupport({ ...support, phone: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field">
              <span>Available Support Channels</span>
              <input
                type="text"
                value={support.additionalChannels}
                onChange={(e) => setSupport({ ...support, additionalChannels: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="e.g., Email, Instagram DM (leave blank until confirmed)"
              />
            </label>
            <label className="form-field">
              <span>Expected Response Time</span>
              <input
                type="text"
                value={support.expectedResponseTime}
                onChange={(e) => setSupport({ ...support, expectedResponseTime: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="e.g., Within 1–2 business days"
              />
            </label>
          </div>
        )}

        {/* Tab C: Shipping & Delivery (Informational) */}
        {activeTab === 'shipping' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p className="text-xs text-muted">
              <strong>Informational Policy Copy:</strong> Displayed on Product Pages, Cart, and Shipping Policy.
              To update actual checkout shipping rates &amp; zones, use the <strong>Delivery Settings</strong> section in the left sidebar.
            </p>
            <div className="admin-form-grid admin-form-grid--2">
              <label className="form-field">
                <span>Shipping Destinations</span>
                <input
                  type="text"
                  value={shipping.destinations}
                  onChange={(e) => setShipping({ ...shipping, destinations: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="Leave blank until confirmed"
                />
              </label>
              <label className="form-field">
                <span>Available Carriers &amp; Tiers</span>
                <input
                  type="text"
                  value={shipping.carriersAndTiers}
                  onChange={(e) => setShipping({ ...shipping, carriersAndTiers: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="Leave blank until confirmed"
                />
              </label>
              <label className="form-field">
                <span>Order Processing Time</span>
                <input
                  type="text"
                  value={shipping.processingTime}
                  onChange={(e) => setShipping({ ...shipping, processingTime: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="Leave blank until confirmed"
                />
              </label>
              <label className="form-field">
                <span>Estimated Delivery Window</span>
                <input
                  type="text"
                  value={shipping.estimatedDeliveryWindow}
                  onChange={(e) =>
                    setShipping({ ...shipping, estimatedDeliveryWindow: e.target.value })
                  }
                  disabled={!canEditBusinessSettings}
                  placeholder="Leave blank until confirmed"
                />
              </label>
              <label className="form-field">
                <span>Tracking Availability</span>
                <input
                  type="text"
                  value={shipping.trackingInfo}
                  onChange={(e) => setShipping({ ...shipping, trackingInfo: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>Shipping Fees Summary</span>
                <input
                  type="text"
                  value={shipping.shippingFeesSummary}
                  onChange={(e) =>
                    setShipping({ ...shipping, shippingFeesSummary: e.target.value })
                  }
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field" style={{ gridColumn: '1 / -1' }}>
                <span>Free-Shipping Threshold (Informational Only)</span>
                <input
                  type="text"
                  value={shipping.freeShippingThreshold}
                  onChange={(e) =>
                    setShipping({ ...shipping, freeShippingThreshold: e.target.value })
                  }
                  disabled={!canEditBusinessSettings}
                  placeholder="Leave blank if no free-shipping offer is active"
                />
              </label>
            </div>
          </div>
        )}

        {/* Tab D: Returns & Refunds */}
        {activeTab === 'returns' && (
          <div className="admin-form-grid admin-form-grid--2">
            <label className="form-field">
              <span>Return Window</span>
              <input
                type="text"
                value={returns.returnWindow}
                onChange={(e) => setReturns({ ...returns, returnWindow: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="Leave blank until confirmed"
              />
            </label>
            <label className="form-field">
              <span>Return Shipping Responsibility</span>
              <input
                type="text"
                value={returns.returnShippingResponsibility}
                onChange={(e) =>
                  setReturns({ ...returns, returnShippingResponsibility: e.target.value })
                }
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field">
              <span>Restocking Fees (If Applicable)</span>
              <input
                type="text"
                value={returns.restockingFee}
                onChange={(e) => setReturns({ ...returns, restockingFee: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field">
              <span>Refund Processing Information</span>
              <input
                type="text"
                value={returns.refundProcessingInfo}
                onChange={(e) =>
                  setReturns({ ...returns, refundProcessingInfo: e.target.value })
                }
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Eligible &amp; Ineligible Return Conditions</span>
              <textarea
                rows={3}
                value={returns.eligibleConditions}
                onChange={(e) => setReturns({ ...returns, eligibleConditions: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Damaged / Incorrect Item Procedure</span>
              <textarea
                rows={2}
                value={returns.damagedItemProcedure}
                onChange={(e) =>
                  setReturns({ ...returns, damagedItemProcedure: e.target.value })
                }
                disabled={!canEditBusinessSettings}
              />
            </label>
          </div>
        )}

        {/* Tab E: Payments & Taxes (Informational Only) */}
        {activeTab === 'payments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p className="text-xs text-muted">
              <strong>Security Notice:</strong> This panel controls customer-facing informational text only.
              API keys, Stripe secrets, and payment gateway activation live strictly in server environment variables and are never exposed publicly.
            </p>
            <label className="form-field">
              <span>Customer-Facing Payment Methods Information</span>
              <input
                type="text"
                value={paymentsTax.paymentMethodsNote}
                onChange={(e) =>
                  setPaymentsTax({ ...paymentsTax, paymentMethodsNote: e.target.value })
                }
                disabled={!canEditBusinessSettings}
                placeholder="e.g., Major cards via secure hosted checkout (when enabled)"
              />
            </label>
            <label className="form-field">
              <span>Tax Information / Policy Note</span>
              <textarea
                rows={2}
                value={paymentsTax.taxPolicyNote}
                onChange={(e) => setPaymentsTax({ ...paymentsTax, taxPolicyNote: e.target.value })}
                disabled={!canEditBusinessSettings}
                placeholder="e.g., Applicable sales tax is calculated at checkout where required"
              />
            </label>
          </div>
        )}

        {/* Tab F: Packaging & Promotions */}
        {activeTab === 'packaging' && (
          <div className="admin-form-grid admin-form-grid--2">
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Standard Packaging Information</span>
              <input
                type="text"
                value={packaging.standardPackagingInfo}
                onChange={(e) =>
                  setPackaging({ ...packaging, standardPackagingInfo: e.target.value })
                }
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Gift-Wrapping Information &amp; Pricing</span>
              <input
                type="text"
                value={packaging.giftWrappingInfo}
                onChange={(e) =>
                  setPackaging({ ...packaging, giftWrappingInfo: e.target.value })
                }
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Bundle Information</span>
              <textarea
                rows={2}
                value={packaging.bundleInfo}
                onChange={(e) => setPackaging({ ...packaging, bundleInfo: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field" style={{ gridColumn: '1 / -1' }}>
              <span>Free-Gift Information (If Applicable)</span>
              <input
                type="text"
                value={packaging.freeGiftInfo}
                onChange={(e) => setPackaging({ ...packaging, freeGiftInfo: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
          </div>
        )}

        {/* Tab G: Brand Content */}
        {activeTab === 'brand' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p className="text-xs text-muted">
              Announcement bar messages are managed in <strong>Promotions &amp; Homepage</strong> in the left sidebar.
            </p>
            <label className="form-field">
              <span>Brand Story (Homepage &amp; About Us)</span>
              <textarea
                rows={4}
                value={brand.brandStory}
                onChange={(e) => setBrand({ ...brand, brandStory: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <label className="form-field">
              <span>Brand Meaning Quote (Homepage &amp; About Us)</span>
              <textarea
                rows={2}
                value={brand.brandStoryQuote || ''}
                onChange={(e) => setBrand({ ...brand, brandStoryQuote: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <div className="form-field">
              <span>Brand Story Photo (Homepage &amp; About Us)</span>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={brand.aboutImageUrl || ''}
                  onChange={(e) => setBrand({ ...brand, aboutImageUrl: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="/images/about-atelier.jpg"
                  style={{ flex: 1, minWidth: '220px' }}
                />
                {canEditBusinessSettings && (
                  <label
                    className="admin-mini-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Upload size={13} /> Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      hidden
                      onChange={(e) => void handleAboutImageUpload(e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
              {brand.aboutImageUrl && (
                <img
                  src={resolveMediaUrl(brand.aboutImageUrl, '/images/about-atelier.jpg')}
                  alt="Brand story preview"
                  style={{
                    marginTop: '0.5rem',
                    width: '160px',
                    height: '100px',
                    objectFit: 'cover',
                    borderRadius: '8px',
                    border: '1px solid var(--color-border-soft)',
                  }}
                />
              )}
            </div>
            <label className="form-field">
              <span>Footer Tagline</span>
              <input
                type="text"
                value={brand.footerTagline}
                onChange={(e) => setBrand({ ...brand, footerTagline: e.target.value })}
                disabled={!canEditBusinessSettings}
              />
            </label>
            <div className="admin-form-grid admin-form-grid--2">
              <label className="form-field">
                <span>Experience Section Heading</span>
                <input
                  type="text"
                  value={brand.experienceHeading}
                  onChange={(e) => setBrand({ ...brand, experienceHeading: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>Experience Section Subtitle</span>
                <input
                  type="text"
                  value={brand.experienceSubtitle}
                  onChange={(e) => setBrand({ ...brand, experienceSubtitle: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>Newsletter Heading (Homepage)</span>
                <input
                  type="text"
                  value={brand.newsletterHeading || ''}
                  onChange={(e) => setBrand({ ...brand, newsletterHeading: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>Newsletter Subtitle (Homepage)</span>
                <input
                  type="text"
                  value={brand.newsletterSubtitle || ''}
                  onChange={(e) => setBrand({ ...brand, newsletterSubtitle: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
            </div>
          </div>
        )}

        {/* Tab H: Social Links */}
        {activeTab === 'social' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p className="text-xs text-muted">
              Synced across the site Footer and Contact Us page. Leave a URL blank to hide that social link.
            </p>
            <div className="admin-form-grid admin-form-grid--2">
              <label className="form-field">
                <span>Instagram Handle</span>
                <input
                  type="text"
                  value={social.instagramHandle}
                  onChange={(e) => setSocial({ ...social, instagramHandle: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="@projapoti"
                />
              </label>
              <label className="form-field">
                <span>Instagram Profile URL</span>
                <input
                  type="url"
                  value={social.instagramUrl}
                  onChange={(e) => setSocial({ ...social, instagramUrl: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="https://instagram.com/yourhandle"
                />
              </label>
              <label className="form-field">
                <span>Facebook Page Name</span>
                <input
                  type="text"
                  value={social.facebookHandle}
                  onChange={(e) => setSocial({ ...social, facebookHandle: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="Projapoti Boutique"
                />
              </label>
              <label className="form-field">
                <span>Facebook Page URL</span>
                <input
                  type="url"
                  value={social.facebookUrl}
                  onChange={(e) => setSocial({ ...social, facebookUrl: e.target.value })}
                  disabled={!canEditBusinessSettings}
                  placeholder="https://facebook.com/yourpage"
                />
              </label>
              <label className="form-field">
                <span>TikTok Handle (Optional)</span>
                <input
                  type="text"
                  value={social.tiktokHandle || ''}
                  onChange={(e) => setSocial({ ...social, tiktokHandle: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>TikTok URL (Optional)</span>
                <input
                  type="url"
                  value={social.tiktokUrl || ''}
                  onChange={(e) => setSocial({ ...social, tiktokUrl: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>Pinterest Handle (Optional)</span>
                <input
                  type="text"
                  value={social.pinterestHandle || ''}
                  onChange={(e) => setSocial({ ...social, pinterestHandle: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
              <label className="form-field">
                <span>Pinterest URL (Optional)</span>
                <input
                  type="url"
                  value={social.pinterestUrl || ''}
                  onChange={(e) => setSocial({ ...social, pinterestUrl: e.target.value })}
                  disabled={!canEditBusinessSettings}
                />
              </label>
            </div>
          </div>
        )}

        {canEditBusinessSettings && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.6rem',
              justifyContent: 'space-between',
              marginTop: '1.25rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--color-border-soft)',
            }}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setResetModalOpen(true)}
              disabled={saving}
            >
              Reset to Cambridge Defaults
            </Button>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelChanges}
                disabled={!isDirty || saving}
              >
                Cancel Changes
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? 'Saving...' : 'Save All Changes'}
              </Button>
            </div>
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
              Auditable trail of product, inventory, order, customer, CMS, settings, and permission changes.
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

      {/* Reset Confirmation Modal */}
      {resetModalOpen && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal" style={{ maxWidth: '460px' }}>
            <div className="admin-modal__head">
              <h3>Reset Informational Settings?</h3>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setResetModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-sm text-muted">
              This resets all 8 informational settings panels (Business Info, Support, Shipping Copy,
              Returns Copy, Payments/Tax Info, Packaging, Brand Content, and Social Links) back to safe Cambridge,
              Massachusetts defaults. Products, orders, announcements, delivery zones, and admin accounts are not affected.
            </p>
            <div className="admin-actions-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="outline" onClick={() => setResetModalOpen(false)}>
                Keep Current Settings
              </Button>
              <Button type="button" onClick={() => void handleConfirmReset()} disabled={saving}>
                {saving ? 'Resetting...' : 'Yes, Reset Settings'}
              </Button>
            </div>
          </div>
        </div>
      )}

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
