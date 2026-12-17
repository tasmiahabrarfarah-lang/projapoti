import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { adminDashboardApi } from '../../services/adminApi';
import { Category, CuratedCollection } from '../../types/catalog';
import { Button } from '../../components/Button';

type AdminCategory = Category & { sortOrder?: number; isActive?: boolean };
type AdminCollection = CuratedCollection & { sortOrder?: number; isActive?: boolean };

export const AdminCategoriesSection: React.FC = () => {
  const { reloadCatalog } = useCatalog();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Category / Subcategory Form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catParentId, setCatParentId] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState('/images/cat-stationery.jpg');
  const [catOrder, setCatOrder] = useState('0');
  const [catActive, setCatActive] = useState(true);

  // Collection Form
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [colTitle, setColTitle] = useState('');
  const [colSubtitle, setColSubtitle] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colImage, setColImage] = useState('/images/cat-gifts.svg');
  const [colTag, setColTag] = useState('Curated Edit');
  const [colActive, setColActive] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminDashboardApi.getCategoriesAndCollections();
      setCategories(res.categories);
      setCollections(res.collections);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const payload = {
        name: catName,
        slug: catSlug || undefined,
        parentCategoryId: catParentId || null,
        description: catDesc,
        image: catImage,
        sortOrder: Number(catOrder) || 0,
        isActive: catActive,
      };
      if (editingCatId) {
        await adminDashboardApi.updateCategory(editingCatId, payload);
        setMessage(`Updated "${catName}".`);
      } else {
        await adminDashboardApi.createCategory(payload);
        setMessage(`Created "${catName}".`);
      }
      setEditingCatId(null);
      setCatName('');
      setCatSlug('');
      setCatDesc('');
      await Promise.all([load(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save category.');
    }
  };

  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const payload = {
        title: colTitle,
        subtitle: colSubtitle,
        description: colDesc,
        image: colImage,
        tag: colTag,
        isActive: colActive,
      };
      if (editingColId) {
        await adminDashboardApi.updateCollection(editingColId, payload);
        setMessage(`Updated collection "${colTitle}".`);
      } else {
        await adminDashboardApi.createCollection(payload);
        setMessage(`Created collection "${colTitle}".`);
      }
      setEditingColId(null);
      setColTitle('');
      setColSubtitle('');
      setColDesc('');
      await Promise.all([load(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save collection.');
    }
  };

  return (
    <>
      {message && <div className="auth-alert auth-alert--success">{message}</div>}
      {error && <div className="auth-alert auth-alert--error">{error}</div>}

      <div className="admin-charts-grid">
        {/* Category / Subcategory Editor */}
        <div className="admin-card">
          <div className="admin-card__head">
            <h3>{editingCatId ? 'Edit Category / Subcategory' : 'Add Category or Subcategory'}</h3>
            {editingCatId && (
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => {
                  setEditingCatId(null);
                  setCatName('');
                  setCatSlug('');
                  setCatParentId('');
                }}
              >
                New Category
              </button>
            )}
          </div>
          <form className="auth-form" onSubmit={handleSaveCategory} noValidate>
            <div className="admin-form-grid admin-form-grid--2">
              <div className="auth-field">
                <label>Name</label>
                <input
                  className="auth-input"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
              </div>
              <div className="auth-field">
                <label>Parent Category (Optional)</label>
                <select
                  className="auth-input"
                  value={catParentId}
                  onChange={(e) => setCatParentId(e.target.value)}
                >
                  <option value="">Top-Level Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Subcategory of {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="admin-form-grid admin-form-grid--3">
              <div className="auth-field">
                <label>Slug</label>
                <input
                  className="auth-input"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="auto-slug"
                />
              </div>
              <div className="auth-field">
                <label>Display Order</label>
                <input
                  type="number"
                  className="auth-input"
                  value={catOrder}
                  onChange={(e) => setCatOrder(e.target.value)}
                />
              </div>
              <div className="auth-field">
                <label>Image URL</label>
                <input
                  className="auth-input"
                  value={catImage}
                  onChange={(e) => setCatImage(e.target.value)}
                />
              </div>
            </div>
            <div className="auth-field">
              <label>Description</label>
              <input
                className="auth-input"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
              />
            </div>
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
              />
              <span>Visible on storefront navigation</span>
            </label>
            <Button type="submit" variant="primary" size="sm">
              <Plus size={14} /> {editingCatId ? 'Save Category' : 'Create Category'}
            </Button>
          </form>
        </div>

        {/* Custom Collection Editor */}
        <div className="admin-card">
          <div className="admin-card__head">
            <h3>{editingColId ? 'Edit Curated Collection' : 'Add Custom Collection'}</h3>
          </div>
          <form className="auth-form" onSubmit={handleSaveCollection} noValidate>
            <div className="admin-form-grid admin-form-grid--2">
              <div className="auth-field">
                <label>Collection Title</label>
                <input
                  className="auth-input"
                  value={colTitle}
                  onChange={(e) => setColTitle(e.target.value)}
                  placeholder="e.g., New Semester Essentials"
                  required
                />
              </div>
              <div className="auth-field">
                <label>Tag</label>
                <input
                  className="auth-input"
                  value={colTag}
                  onChange={(e) => setColTag(e.target.value)}
                />
              </div>
            </div>
            <div className="auth-field">
              <label>Subtitle</label>
              <input
                className="auth-input"
                value={colSubtitle}
                onChange={(e) => setColSubtitle(e.target.value)}
              />
            </div>
            <div className="auth-field">
              <label>Description</label>
              <input
                className="auth-input"
                value={colDesc}
                onChange={(e) => setColDesc(e.target.value)}
              />
            </div>
            <div className="auth-field">
              <label>Banner Image URL</label>
              <input
                className="auth-input"
                value={colImage}
                onChange={(e) => setColImage(e.target.value)}
              />
            </div>
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={colActive}
                onChange={(e) => setColActive(e.target.checked)}
              />
              <span>Active collection</span>
            </label>
            <Button type="submit" variant="primary" size="sm">
              <Plus size={14} /> {editingColId ? 'Save Collection' : 'Create Collection'}
            </Button>
          </form>
        </div>
      </div>

      {/* Category Hierarchy Table */}
      <div className="admin-card">
        <h3>Categories &amp; Subcategories ({categories.length})</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Category</th>
                <th>Subcategories</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading...</td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>{cat.sortOrder ?? 0}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        <img src={cat.image} alt="" className="admin-thumb" />
                        <div>
                          <strong>{cat.name}</strong>
                          <div style={{ fontSize: '0.7rem', color: 'var(--color-slate-400)' }}>
                            /{cat.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                        {cat.subcategories.map((s) => (
                          <span key={s.id} className="admin-pill admin-pill--sky">
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`admin-pill ${
                          cat.isActive !== false ? 'admin-pill--success' : 'admin-pill--warning'
                        }`}
                      >
                        {cat.isActive !== false ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-actions-row">
                        <button
                          type="button"
                          className="admin-mini-btn"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setCatName(cat.name);
                            setCatSlug(cat.slug);
                            setCatParentId('');
                            setCatDesc(cat.description);
                            setCatImage(cat.image);
                            setCatOrder(String(cat.sortOrder ?? 0));
                            setCatActive(cat.isActive !== false);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="admin-mini-btn admin-mini-btn--danger"
                          onClick={async () => {
                            if (!window.confirm(`Deactivate/delete category "${cat.name}"?`)) return;
                            await adminDashboardApi.deleteOrDeactivateCategory(cat.id);
                            await Promise.all([load(), reloadCatalog()]);
                          }}
                        >
                          Deactivate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collections List */}
      <div className="admin-card">
        <h3>Curated Collections ({collections.length})</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Collection</th>
                <th>Tag</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((col) => (
                <tr key={col.id}>
                  <td>
                    <strong>{col.title}</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-slate-500)' }}>
                      {col.subtitle}
                    </div>
                  </td>
                  <td>{col.tag}</td>
                  <td>
                    <span
                      className={`admin-pill ${
                        col.isActive !== false ? 'admin-pill--success' : 'admin-pill--warning'
                      }`}
                    >
                      {col.isActive !== false ? 'Active' : 'Hidden'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-mini-btn"
                      onClick={() => {
                        setEditingColId(col.id);
                        setColTitle(col.title);
                        setColSubtitle(col.subtitle);
                        setColDesc(col.description);
                        setColImage(col.image);
                        setColTag(col.tag);
                        setColActive(col.isActive !== false);
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
