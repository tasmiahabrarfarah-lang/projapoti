import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { adminDashboardApi, adminMediaApi } from '../../services/adminApi';
import { resolveMediaUrl } from '../../services/api';
import {
  AnnouncementItem,
  HeroSettings,
  PromotionalBanner,
  StorefrontCmsConfig,
} from '../../types/catalog';
import { Button } from '../../components/Button';

export const AdminPromotionsSection: React.FC = () => {
  const { collections, reloadCatalog } = useCatalog();
  const [cms, setCms] = useState<StorefrontCmsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Announcement draft
  const [annText, setAnnText] = useState('');
  const [annLink, setAnnLink] = useState('/shop');
  const [annOrder, setAnnOrder] = useState('0');

  // Hero draft
  const [heroForm, setHeroForm] = useState<HeroSettings>({
    headline: '',
    supportingText: '',
    imageUrl: '',
    buttonText: '',
    buttonLink: '',
    isActive: true,
  });

  // Banner draft
  const [bannerEditingId, setBannerEditingId] = useState<string | null>(null);
  const [bannerHeading, setBannerHeading] = useState('');
  const [bannerDesc, setBannerDesc] = useState('');
  const [bannerImage, setBannerImage] = useState('');
  const [bannerLink, setBannerLink] = useState('/shop');
  const [bannerOrder, setBannerOrder] = useState('0');
  const [bannerStart, setBannerStart] = useState('');
  const [bannerEnd, setBannerEnd] = useState('');
  const [bannerActive, setBannerActive] = useState(true);

  const [featuredSlugs, setFeaturedSlugs] = useState<string[]>([]);

  const applyCmsState = useCallback((state: StorefrontCmsConfig) => {
    setCms(state);
    setHeroForm(state.hero);
    setFeaturedSlugs(state.featuredCollections || []);
  }, []);

  const loadCms = useCallback(async () => {
    setLoading(true);
    try {
      const state = await adminDashboardApi.getCmsState();
      applyCmsState(state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load promotions configuration.');
    } finally {
      setLoading(false);
    }
  }, [applyCmsState]);

  useEffect(() => {
    void loadCms();
  }, [loadCms]);

  const readFileAndUpload = async (file: File | undefined, onUrl: (url: string) => void) => {
    if (!file) return;
    setSaving(true);
    setError(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Unable to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await adminMediaApi.uploadImage({ base64Data, filename: file.name });
      onUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const next = await adminDashboardApi.createAnnouncement({
        text: annText,
        linkUrl: annLink,
        sortOrder: Number(annOrder) || 0,
        isActive: true,
      });
      applyCmsState(next);
      setAnnText('');
      setAnnLink('/shop');
      setAnnOrder('0');
      await reloadCatalog();
      setFeedback('Announcement added to storefront ticker.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create announcement.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAnnouncement = async (a: AnnouncementItem) => {
    setSaving(true);
    setError(null);
    try {
      const next = await adminDashboardApi.updateAnnouncement(a.id, {
        text: a.text,
        linkUrl: a.linkUrl,
        sortOrder: a.sortOrder,
        isActive: !a.isActive,
      });
      applyCmsState(next);
      await reloadCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update announcement.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      const next = await adminDashboardApi.deleteAnnouncement(id);
      applyCmsState(next);
      await reloadCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete announcement.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHero = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const next = await adminDashboardApi.updateHero(
        heroForm as unknown as Record<string, unknown>
      );
      applyCmsState(next);
      await reloadCatalog();
      setFeedback('Homepage hero updated live on the storefront.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save hero settings.');
    } finally {
      setSaving(false);
    }
  };

  const resetBannerForm = () => {
    setBannerEditingId(null);
    setBannerHeading('');
    setBannerDesc('');
    setBannerImage('');
    setBannerLink('/shop');
    setBannerOrder('0');
    setBannerStart('');
    setBannerEnd('');
    setBannerActive(true);
  };

  const editBanner = (b: PromotionalBanner) => {
    setBannerEditingId(b.id);
    setBannerHeading(b.heading);
    setBannerDesc(b.description);
    setBannerImage(b.imageUrl);
    setBannerLink(b.linkUrl);
    setBannerOrder(String(b.displayOrder));
    setBannerStart(b.startDate || '');
    setBannerEnd(b.endDate || '');
    setBannerActive(b.isActive);
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        heading: bannerHeading,
        description: bannerDesc,
        imageUrl: bannerImage,
        linkUrl: bannerLink,
        displayOrder: Number(bannerOrder) || 0,
        startDate: bannerStart,
        endDate: bannerEnd,
        isActive: bannerActive,
      };
      const next = bannerEditingId
        ? await adminDashboardApi.updateBanner(bannerEditingId, payload)
        : await adminDashboardApi.createBanner(payload);
      applyCmsState(next);
      resetBannerForm();
      await reloadCatalog();
      setFeedback('Promotional banner saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save promotional banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBanner = async (id: string) => {
    setSaving(true);
    try {
      const next = await adminDashboardApi.deleteBanner(id);
      applyCmsState(next);
      await reloadCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeaturedCollection = (slug: string) => {
    setFeaturedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleSaveFeaturedCollections = async () => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const next = await adminDashboardApi.updateFeaturedCollections(featuredSlugs);
      applyCmsState(next);
      await reloadCatalog();
      setFeedback('Homepage featured collections updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save featured collections.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-card">
        <p className="text-sm text-muted">Loading Promotions & Homepage CMS...</p>
      </div>
    );
  }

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

      {/* 1. Announcement Bar */}
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Announcement Bar Messages</h2>
            <p className="text-xs text-muted">
              Shown in the slim top announcement bar across the customer storefront.
            </p>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Message</th>
                <th>Target URL</th>
                <th>Order</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(cms?.announcements || []).map((a) => (
                <tr key={a.id}>
                  <td>{a.text}</td>
                  <td className="text-xs text-muted">{a.linkUrl || '—'}</td>
                  <td>{a.sortOrder}</td>
                  <td>
                    <span
                      className={`admin-pill ${
                        a.isActive ? 'admin-pill--success' : 'admin-pill--warning'
                      }`}
                    >
                      {a.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </td>
                  <td>
                    <div className="admin-actions-row">
                      <button
                        type="button"
                        className="admin-mini-btn"
                        disabled={saving}
                        onClick={() => void handleToggleAnnouncement(a)}
                      >
                        {a.isActive ? 'Hide' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        className="admin-mini-btn admin-mini-btn--danger"
                        disabled={saving}
                        onClick={() => void handleDeleteAnnouncement(a.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleAddAnnouncement} className="admin-toolbar">
          <input
            type="text"
            className="admin-input"
            placeholder="New announcement text (e.g., Fresh Mofusand restock is live!)"
            value={annText}
            onChange={(e) => setAnnText(e.target.value)}
            required
            style={{ flex: 2, minWidth: '220px' }}
          />
          <input
            type="text"
            className="admin-input"
            placeholder="/shop"
            value={annLink}
            onChange={(e) => setAnnLink(e.target.value)}
            style={{ width: '140px' }}
          />
          <input
            type="number"
            className="admin-input"
            placeholder="Order"
            value={annOrder}
            onChange={(e) => setAnnOrder(e.target.value)}
            style={{ width: '90px' }}
          />
          <Button type="submit" size="sm" disabled={saving}>
            Add Announcement
          </Button>
        </form>
      </div>

      {/* 2. Homepage Hero Section */}
      <form className="admin-card" onSubmit={handleSaveHero}>
        <div className="admin-card__head">
          <div>
            <h2>Homepage Hero Banner</h2>
            <p className="text-xs text-muted">
              Update the primary hero headline, intro copy, artwork, and CTA button.
            </p>
          </div>
          <label className="text-xs" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <input
              type="checkbox"
              checked={heroForm.isActive}
              onChange={(e) => setHeroForm({ ...heroForm, isActive: e.target.checked })}
            />
            Hero Active
          </label>
        </div>

        <div className="admin-form-grid admin-form-grid--2">
          <label className="form-field">
            <span>Hero Headline</span>
            <input
              type="text"
              value={heroForm.headline}
              onChange={(e) => setHeroForm({ ...heroForm, headline: e.target.value })}
              required
            />
          </label>
          <label className="form-field">
            <span>CTA Button Text & Link</span>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                type="text"
                value={heroForm.buttonText}
                onChange={(e) => setHeroForm({ ...heroForm, buttonText: e.target.value })}
                placeholder="Explore the Collection"
              />
              <input
                type="text"
                value={heroForm.buttonLink}
                onChange={(e) => setHeroForm({ ...heroForm, buttonLink: e.target.value })}
                placeholder="/shop"
              />
            </div>
          </label>
        </div>

        <label className="form-field">
          <span>Supporting Text</span>
          <textarea
            rows={2}
            value={heroForm.supportingText}
            onChange={(e) => setHeroForm({ ...heroForm, supportingText: e.target.value })}
          />
        </label>

        <div className="admin-form-grid admin-form-grid--2">
          <label className="form-field">
            <span>Hero Artwork URL</span>
            <input
              type="text"
              value={heroForm.imageUrl}
              onChange={(e) => setHeroForm({ ...heroForm, imageUrl: e.target.value })}
            />
          </label>
          <div className="form-field">
            <span>Or Upload Artwork</span>
            <label className="admin-mini-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', width: 'fit-content' }}>
              <Upload size={14} /> Upload Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) =>
                  void readFileAndUpload(e.target.files?.[0], (url) =>
                    setHeroForm((prev) => ({ ...prev, imageUrl: url }))
                  )
                }
              />
            </label>
          </div>
        </div>

        <div>
          <Button type="submit" size="sm" disabled={saving}>
            Save Hero Settings
          </Button>
        </div>
      </form>

      {/* 3. Promotional Banners */}
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Promotional Banners ({cms?.banners.length || 0})</h2>
            <p className="text-xs text-muted">
              Manage homepage promotional banners with schedule windows and display order.
            </p>
          </div>
        </div>

        {cms && cms.banners.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Heading</th>
                  <th>Schedule</th>
                  <th>Order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cms.banners.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <img src={resolveMediaUrl(b.imageUrl)} alt={b.heading} className="admin-thumb" />
                    </td>
                    <td>
                      <strong>{b.heading}</strong>
                      <div className="text-xs text-muted">{b.description}</div>
                    </td>
                    <td className="text-xs">
                      {b.startDate || 'Always'} → {b.endDate || 'Always'}
                    </td>
                    <td>{b.displayOrder}</td>
                    <td>
                      <span
                        className={`admin-pill ${
                          b.isActive ? 'admin-pill--success' : 'admin-pill--warning'
                        }`}
                      >
                        {b.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => editBanner(b)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="admin-mini-btn admin-mini-btn--danger"
                          onClick={() => void handleDeleteBanner(b.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form onSubmit={handleSaveBanner} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h4>{bannerEditingId ? 'Edit Promotional Banner' : 'Add New Promotional Banner'}</h4>
          <div className="admin-form-grid admin-form-grid--2">
            <label className="form-field">
              <span>Banner Heading *</span>
              <input
                type="text"
                value={bannerHeading}
                onChange={(e) => setBannerHeading(e.target.value)}
                required
              />
            </label>
            <label className="form-field">
              <span>Target Link URL</span>
              <input
                type="text"
                value={bannerLink}
                onChange={(e) => setBannerLink(e.target.value)}
              />
            </label>
          </div>
          <label className="form-field">
            <span>Description</span>
            <input
              type="text"
              value={bannerDesc}
              onChange={(e) => setBannerDesc(e.target.value)}
            />
          </label>
          <div className="admin-form-grid admin-form-grid--3">
            <label className="form-field">
              <span>Image URL *</span>
              <input
                type="text"
                value={bannerImage}
                onChange={(e) => setBannerImage(e.target.value)}
                placeholder="/images/... or upload"
                required
              />
            </label>
            <div className="form-field">
              <span>Upload Banner Image</span>
              <label className="admin-mini-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', width: 'fit-content' }}>
                <Upload size={14} /> Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) =>
                    void readFileAndUpload(e.target.files?.[0], (url) => setBannerImage(url))
                  }
                />
              </label>
            </div>
            <label className="form-field">
              <span>Display Order</span>
              <input
                type="number"
                value={bannerOrder}
                onChange={(e) => setBannerOrder(e.target.value)}
              />
            </label>
          </div>
          <div className="admin-form-grid admin-form-grid--3">
            <label className="form-field">
              <span>Start Date (optional)</span>
              <input
                type="date"
                value={bannerStart}
                onChange={(e) => setBannerStart(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>End Date (optional)</span>
              <input
                type="date"
                value={bannerEnd}
                onChange={(e) => setBannerEnd(e.target.value)}
              />
            </label>
            <label className="form-field" style={{ justifyContent: 'flex-end' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={bannerActive}
                  onChange={(e) => setBannerActive(e.target.checked)}
                />
                Banner Active
              </span>
            </label>
          </div>
          <div className="admin-actions-row">
            <Button type="submit" size="sm" disabled={saving}>
              {bannerEditingId ? 'Update Banner' : 'Create Banner'}
            </Button>
            {bannerEditingId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetBannerForm}>
                Cancel Edit
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* 4. Featured Collections */}
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Homepage Featured Collections</h2>
            <p className="text-xs text-muted">
              Choose which curated collections appear on the homepage showcase.
            </p>
          </div>
          <Button size="sm" disabled={saving} onClick={() => void handleSaveFeaturedCollections()}>
            Save Featured Collections
          </Button>
        </div>

        <div className="admin-form-grid admin-form-grid--3">
          {collections.map((col) => {
            const checked = featuredSlugs.includes(col.slug);
            return (
              <label
                key={col.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  padding: '0.65rem 0.8rem',
                  borderRadius: '10px',
                  border: checked ? '1.5px solid var(--color-sky-500)' : '1px solid var(--color-border-soft)',
                  background: checked ? 'var(--color-sky-50)' : 'var(--color-ivory)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleToggleFeaturedCollection(col.slug)}
                />
                <div>
                  <strong className="text-sm">{col.title}</strong>
                  <div className="text-xs text-muted">{col.slug}</div>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
