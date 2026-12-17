import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2, Upload, X } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { adminDashboardApi, adminMediaApi } from '../../services/adminApi';
import { Category, CuratedCollection, Product, ProductColor } from '../../types/catalog';
import { formatPrice } from '../../utils/format';
import { Button } from '../../components/Button';

const COLOR_LIST: ProductColor[] = [
  'Blue',
  'Pink',
  'White',
  'Yellow',
  'Purple',
  'Green',
  'Multicolor',
];

interface VariationFormOption {
  value: string;
  available: boolean;
  swatch: string;
  sku: string;
  stock: string;
  price: string;
  image: string;
}

interface VariationFormGroup {
  label: string;
  options: VariationFormOption[];
}

interface ProductFormState {
  id: string;
  sku: string;
  name: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  brand: string;
  categorySlug: string;
  subcategorySlug: string;
  productType: string;
  price: string;
  rawOriginalPrice: string;
  discountType: 'percentage' | 'fixed';
  discountStartAt: string;
  discountEndAt: string;
  stockQuantity: string;
  lowStockThreshold: string;
  availabilityStatus: string;
  images: string[];
  colors: ProductColor[];
  tagsText: string;
  collectionSlugs: string[];
  isFeatured: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  isActive: boolean;
  variations: VariationFormGroup[];
  specMaterial: string;
  specSize: string;
  specDimensions: string;
  specPieces: string;
  specPaperType: string;
  specAuthor: string;
  specPublisher: string;
  specLanguage: string;
  specIsbn: string;
  specShade: string;
  specNetQuantity: string;
  specIngredients: string;
  specCare: string;
}

function emptyForm(categories: Category[]): ProductFormState {
  const firstCat = categories[0];
  return {
    id: '',
    sku: '',
    name: '',
    slug: '',
    shortDescription: '',
    fullDescription: '',
    brand: 'Projapoti Atelier',
    categorySlug: firstCat?.slug || 'stationery',
    subcategorySlug: firstCat?.subcategories[0]?.slug || '',
    productType: 'Lifestyle',
    price: '450',
    rawOriginalPrice: '',
    discountType: 'percentage',
    discountStartAt: '',
    discountEndAt: '',
    stockQuantity: '10',
    lowStockThreshold: '5',
    availabilityStatus: 'in_stock',
    images: [],
    colors: ['Blue'],
    tagsText: '',
    collectionSlugs: [],
    isFeatured: false,
    isBestseller: false,
    isNewArrival: true,
    isTrending: false,
    isActive: true,
    variations: [],
    specMaterial: '',
    specSize: '',
    specDimensions: '',
    specPieces: '',
    specPaperType: '',
    specAuthor: '',
    specPublisher: '',
    specLanguage: '',
    specIsbn: '',
    specShade: '',
    specNetQuantity: '',
    specIngredients: '',
    specCare: '',
  };
}

function productToForm(p: Product): ProductFormState {
  return {
    id: p.id,
    sku: p.sku || '',
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription,
    fullDescription: p.fullDescription,
    brand: p.brand,
    categorySlug: p.categorySlug,
    subcategorySlug: p.subcategorySlug,
    productType: p.productType,
    price: String(p.rawPrice ?? p.price),
    rawOriginalPrice: p.rawOriginalPrice ? String(p.rawOriginalPrice) : p.originalPrice ? String(p.originalPrice) : '',
    discountType: p.discountType || 'percentage',
    discountStartAt: p.discountStartAt || '',
    discountEndAt: p.discountEndAt || '',
    stockQuantity: String(p.stockQuantity),
    lowStockThreshold: String(p.lowStockThreshold ?? 5),
    availabilityStatus: p.rawAvailabilityStatus || p.availabilityStatus,
    images: [...p.images],
    colors: [...p.colors],
    tagsText: p.tags.join(', '),
    collectionSlugs: [...p.collectionSlugs],
    isFeatured: p.isFeatured,
    isBestseller: p.isBestseller,
    isNewArrival: p.isNewArrival,
    isTrending: p.isTrending,
    isActive: p.isActive !== false,
    variations: (p.variations || []).map((g) => ({
      label: g.label,
      options: g.options.map((o) =>
        typeof o === 'string'
          ? { value: o, available: true, swatch: '', sku: '', stock: '', price: '', image: '' }
          : {
              value: o.value,
              available: o.available !== false,
              swatch: o.swatch || '',
              sku: o.sku || '',
              stock: o.stock !== undefined ? String(o.stock) : '',
              price: o.price !== undefined ? String(o.price) : '',
              image: o.image || '',
            }
      ),
    })),
    specMaterial: p.specifications?.material || '',
    specSize: p.specifications?.size || '',
    specDimensions: p.specifications?.dimensions || '',
    specPieces: p.specifications?.pieces || '',
    specPaperType: p.specifications?.paperType || '',
    specAuthor: p.specifications?.author || '',
    specPublisher: p.specifications?.publisher || '',
    specLanguage: p.specifications?.language || '',
    specIsbn: p.specifications?.isbn || '',
    specShade: p.specifications?.shade || '',
    specNetQuantity: p.specifications?.netQuantity || '',
    specIngredients: p.specifications?.ingredients || '',
    specCare: p.specifications?.care || '',
  };
}

export const AdminProductsSection: React.FC = () => {
  const { reloadCatalog } = useCatalog();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<CuratedCollection[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('active_all');
  const [sortBy, setSortBy] = useState('updated_desc');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOp, setBulkOp] = useState('activate');
  const [bulkValue, setBulkValue] = useState('');

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(() => emptyForm([]));
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imageUrlDraft, setImageUrlDraft] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        adminDashboardApi.getProducts({
          q,
          category: catFilter,
          stockStatus: stockFilter,
          activeStatus: activeFilter,
          sortBy,
          page,
          limit: 12,
        }),
        adminDashboardApi.getCategoriesAndCollections(),
      ]);
      setProducts(prodRes.products);
      setTotal(prodRes.total);
      setTotalPages(prodRes.totalPages);
      setCategories(catRes.categories);
      setCollections(catRes.collections);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [q, catFilter, stockFilter, activeFilter, sortBy, page]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm(categories));
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingId(product.id);
    setForm(productToForm(product));
    setError(null);
    setModalOpen(true);
  };

  const handleImageFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImg(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read selected image file.'));
          reader.readAsDataURL(file);
        });
        const uploaded = await adminMediaApi.uploadImage({
          base64Data,
          filename: file.name,
        });
        setForm((prev) => ({ ...prev, images: [...prev.images, uploaded.url] }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= form.images.length) return;
    const copy = [...form.images];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setForm((p) => ({ ...p, images: copy }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        id: form.id || undefined,
        sku: form.sku || undefined,
        name: form.name,
        slug: form.slug || undefined,
        shortDescription: form.shortDescription,
        fullDescription: form.fullDescription || form.shortDescription,
        brand: form.brand,
        categorySlug: form.categorySlug,
        subcategorySlug: form.subcategorySlug,
        productType: form.productType,
        price: Number(form.price),
        rawOriginalPrice: form.rawOriginalPrice ? Number(form.rawOriginalPrice) : null,
        discountType: form.discountType,
        discountStartAt: form.discountStartAt || null,
        discountEndAt: form.discountEndAt || null,
        stockQuantity: Number(form.stockQuantity),
        lowStockThreshold: Number(form.lowStockThreshold),
        availabilityStatus: form.availabilityStatus,
        images: form.images,
        colors: form.colors,
        tags: form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        collectionSlugs: form.collectionSlugs,
        isFeatured: form.isFeatured,
        isBestseller: form.isBestseller,
        isNewArrival: form.isNewArrival,
        isTrending: form.isTrending,
        isActive: form.isActive,
        variations: form.variations.map((g) => ({
          label: g.label,
          options: g.options.map((o) => ({
            value: o.value,
            available: o.available,
            swatch: o.swatch || undefined,
            sku: o.sku || undefined,
            stock: o.stock !== '' ? Number(o.stock) : undefined,
            price: o.price !== '' ? Number(o.price) : undefined,
            image: o.image || undefined,
          })),
        })),
        specifications: {
          material: form.specMaterial,
          size: form.specSize,
          dimensions: form.specDimensions,
          pieces: form.specPieces,
          paperType: form.specPaperType,
          author: form.specAuthor,
          publisher: form.specPublisher,
          language: form.specLanguage,
          isbn: form.specIsbn,
          shade: form.specShade,
          netQuantity: form.specNetQuantity,
          ingredients: form.specIngredients,
          care: form.specCare,
        },
      };

      if (editingId) {
        await adminDashboardApi.updateProduct(editingId, payload);
        setFeedback(`Updated "${form.name}".`);
      } else {
        await adminDashboardApi.createProduct(payload);
        setFeedback(`Created "${form.name}".`);
      }
      setModalOpen(false);
      await Promise.all([loadList(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveOrDelete = async (p: Product) => {
    if (!window.confirm(`Archive or delete "${p.name}"? Products with historical orders are soft-archived automatically.`)) {
      return;
    }
    try {
      const res = await adminDashboardApi.deleteOrArchiveProduct(p.id, true);
      setFeedback(
        res.deleted
          ? `Deleted "${p.name}".`
          : res.reason || `Archived "${p.name}".`
      );
      await Promise.all([loadList(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive/delete product.');
    }
  };

  const handleBulkRun = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Apply "${bulkOp}" to ${selectedIds.length} selected product(s)?`)) {
      return;
    }
    try {
      const payload: Record<string, unknown> = { productIds: selectedIds, operation: bulkOp };
      if (bulkOp === 'assign_category') payload.categorySlug = bulkValue || categories[0]?.slug;
      if (bulkOp === 'adjust_price') payload.priceDelta = Number(bulkValue || 0);
      if (bulkOp === 'adjust_stock') payload.stockDelta = Number(bulkValue || 0);

      const res = await adminDashboardApi.bulkProducts(payload);
      setFeedback(`Updated ${res.updatedCount} product(s).`);
      setSelectedIds([]);
      await Promise.all([loadList(), reloadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk update failed.');
    }
  };

  const selectedCategoryObj = categories.find((c) => c.slug === form.categorySlug);

  return (
    <div className="admin-card">
      <div className="admin-card__head">
        <div>
          <h2>Product Catalog ({total})</h2>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-slate-500)' }}>
            Manage products, variations, USD prices, scheduled discounts, and images. Changes reflect
            live on the storefront.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus size={15} /> Add New Product
        </Button>
      </div>

      {feedback && <div className="auth-alert auth-alert--success">{feedback}</div>}
      {error && <div className="auth-alert auth-alert--error">{error}</div>}

      {/* Search & Filters */}
      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-input"
          placeholder="Search name, ID, SKU, or brand..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="admin-select"
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="admin-select"
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Stock Levels</option>
          <option value="in_stock">In Stock</option>
          <option value="low">Low Stock</option>
          <option value="out">Out of Stock</option>
        </select>
        <select
          className="admin-select"
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="active_all">Active &amp; Inactive</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
          <option value="archived">Archived</option>
        </select>
        <select
          className="admin-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="updated_desc">Recently Updated</option>
          <option value="date_desc">Date Added</option>
          <option value="name_asc">Name (A–Z)</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="stock_asc">Stock: Low to High</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div
          className="admin-toolbar"
          style={{
            padding: '0.65rem 0.85rem',
            borderRadius: '12px',
            backgroundColor: 'var(--color-sky-50)',
            border: '1px solid var(--color-sky-200)',
          }}
        >
          <strong>{selectedIds.length} selected:</strong>
          <select
            className="admin-select"
            value={bulkOp}
            onChange={(e) => {
              setBulkOp(e.target.value);
              setBulkValue('');
            }}
          >
            <option value="activate">Activate</option>
            <option value="deactivate">Deactivate</option>
            <option value="archive">Archive</option>
            <option value="assign_category">Assign Category</option>
            <option value="adjust_price">Adjust Price ($ delta)</option>
            <option value="adjust_stock">Adjust Stock (qty delta)</option>
          </select>
          {bulkOp === 'assign_category' && (
            <select
              className="admin-select"
              value={bulkValue || categories[0]?.slug || ''}
              onChange={(e) => setBulkValue(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {(bulkOp === 'adjust_price' || bulkOp === 'adjust_stock') && (
            <input
              type="number"
              className="admin-input"
              placeholder={bulkOp === 'adjust_price' ? 'e.g. -50 or 100' : 'e.g. 10 or -2'}
              value={bulkValue}
              onChange={(e) => setBulkValue(e.target.value)}
              style={{ width: 150 }}
            />
          )}
          <Button variant="primary" size="sm" onClick={() => void handleBulkRun()}>
            Apply Bulk Action
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  checked={products.length > 0 && selectedIds.length === products.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? products.map((p) => p.id) : [])
                  }
                  aria-label="Select all products on page"
                />
              </th>
              <th>Product</th>
              <th>ID / SKU</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Tags / Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8}>Loading products...</td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={8}>No products match the selected filters.</td>
              </tr>
            ) : (
              products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                        )
                      }
                      aria-label={`Select ${p.name}`}
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <img src={p.image} alt="" className="admin-thumb" />
                      <div>
                        <strong>{p.name}</strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--color-slate-500)' }}>
                          {p.brand}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <code>{p.id}</code>
                    <div style={{ fontSize: '0.7rem', color: 'var(--color-slate-400)' }}>
                      {p.sku}
                    </div>
                  </td>
                  <td>{p.categorySlug}</td>
                  <td>
                    <strong>{formatPrice(p.price)}</strong>
                    {p.originalPrice && (
                      <div
                        style={{
                          fontSize: '0.72rem',
                          textDecoration: 'line-through',
                          color: 'var(--color-slate-400)',
                        }}
                      >
                        {formatPrice(p.originalPrice)}
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className={`admin-pill ${
                        p.stockQuantity <= 0
                          ? 'admin-pill--danger'
                          : p.stockQuantity <= (p.lowStockThreshold ?? 5)
                            ? 'admin-pill--warning'
                            : 'admin-pill--success'
                      }`}
                    >
                      {p.stockQuantity} ({p.availabilityStatus.replace('_', ' ')})
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                      <span
                        className={`admin-pill ${
                          p.isArchived
                            ? 'admin-pill--danger'
                            : p.isActive
                              ? 'admin-pill--sky'
                              : 'admin-pill--warning'
                        }`}
                      >
                        {p.isArchived ? 'Archived' : p.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {p.isBestseller && <span className="admin-pill admin-pill--gold">Best</span>}
                      {p.isNewArrival && <span className="admin-pill admin-pill--sky">New</span>}
                    </div>
                  </td>
                  <td>
                    <div className="admin-actions-row">
                      <button
                        type="button"
                        className="admin-mini-btn"
                        onClick={() => openEditModal(p)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="admin-mini-btn admin-mini-btn--danger"
                        onClick={() => void handleArchiveOrDelete(p)}
                      >
                        Archive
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)} role="dialog" aria-modal="true">
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <h2>{editingId ? `Edit Product: ${form.name}` : 'Add New Product'}</h2>
              <button type="button" className="admin-mini-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            {error && <div className="auth-alert auth-alert--error">{error}</div>}

            <form className="auth-form" onSubmit={handleSaveProduct} noValidate>
              <div className="admin-form-grid admin-form-grid--2">
                <div className="auth-field">
                  <label>Product Name</label>
                  <input
                    className="auth-input"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="auth-field">
                  <label>SKU</label>
                  <input
                    className="auth-input"
                    value={form.sku}
                    onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
                    placeholder="Auto-generated if empty"
                  />
                </div>
              </div>

              <div className="admin-form-grid admin-form-grid--3">
                <div className="auth-field">
                  <label>Slug</label>
                  <input
                    className="auth-input"
                    value={form.slug}
                    onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                    placeholder="auto-from-name"
                  />
                </div>
                <div className="auth-field">
                  <label>Brand</label>
                  <input
                    className="auth-input"
                    value={form.brand}
                    onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                  />
                </div>
                <div className="auth-field">
                  <label>Product Type</label>
                  <input
                    className="auth-input"
                    value={form.productType}
                    onChange={(e) => setForm((p) => ({ ...p, productType: e.target.value }))}
                  />
                </div>
              </div>

              <div className="admin-form-grid admin-form-grid--2">
                <div className="auth-field">
                  <label>Category</label>
                  <select
                    className="auth-input"
                    value={form.categorySlug}
                    onChange={(e) => {
                      const nextCat = categories.find((c) => c.slug === e.target.value);
                      setForm((p) => ({
                        ...p,
                        categorySlug: e.target.value,
                        subcategorySlug: nextCat?.subcategories[0]?.slug || '',
                      }));
                    }}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="auth-field">
                  <label>Subcategory</label>
                  <select
                    className="auth-input"
                    value={form.subcategorySlug}
                    onChange={(e) => setForm((p) => ({ ...p, subcategorySlug: e.target.value }))}
                  >
                    <option value="">None</option>
                    {(selectedCategoryObj?.subcategories || []).map((s) => (
                      <option key={s.id} value={s.slug}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="auth-field">
                <label>Short Description</label>
                <input
                  className="auth-input"
                  value={form.shortDescription}
                  onChange={(e) => setForm((p) => ({ ...p, shortDescription: e.target.value }))}
                  required
                />
              </div>

              <div className="auth-field">
                <label>Full Description</label>
                <textarea
                  rows={3}
                  className="auth-input"
                  value={form.fullDescription}
                  onChange={(e) => setForm((p) => ({ ...p, fullDescription: e.target.value }))}
                />
              </div>

              {/* Pricing & Scheduled Discounts */}
              <div className="admin-form-grid admin-form-grid--3">
                <div className="auth-field">
                  <label>Selling Price ($ USD)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className="auth-input"
                    value={form.price}
                    onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                    required
                  />
                </div>
                <div className="auth-field">
                  <label>Regular / Original Price ($)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className="auth-input"
                    value={form.rawOriginalPrice}
                    onChange={(e) => setForm((p) => ({ ...p, rawOriginalPrice: e.target.value }))}
                    placeholder="Leave blank if not discounted"
                  />
                </div>
                <div className="auth-field">
                  <label>Discount Type</label>
                  <select
                    className="auth-input"
                    value={form.discountType}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        discountType: e.target.value as 'percentage' | 'fixed',
                      }))
                    }
                  >
                    <option value="percentage">Percentage</option>
                    <option value="fixed">Fixed Amount</option>
                  </select>
                </div>
              </div>

              <div className="admin-form-grid admin-form-grid--2">
                <div className="auth-field">
                  <label>Discount Start Date (Optional)</label>
                  <input
                    type="date"
                    className="auth-input"
                    value={form.discountStartAt.slice(0, 10)}
                    onChange={(e) => setForm((p) => ({ ...p, discountStartAt: e.target.value }))}
                  />
                </div>
                <div className="auth-field">
                  <label>Discount End Date (Optional)</label>
                  <input
                    type="date"
                    className="auth-input"
                    value={form.discountEndAt.slice(0, 10)}
                    onChange={(e) => setForm((p) => ({ ...p, discountEndAt: e.target.value }))}
                  />
                </div>
              </div>

              {/* Inventory */}
              <div className="admin-form-grid admin-form-grid--3">
                <div className="auth-field">
                  <label>Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    className="auth-input"
                    value={form.stockQuantity}
                    onChange={(e) => setForm((p) => ({ ...p, stockQuantity: e.target.value }))}
                  />
                </div>
                <div className="auth-field">
                  <label>Low-Stock Threshold</label>
                  <input
                    type="number"
                    min={0}
                    className="auth-input"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm((p) => ({ ...p, lowStockThreshold: e.target.value }))}
                  />
                </div>
                <div className="auth-field">
                  <label>Availability</label>
                  <select
                    className="auth-input"
                    value={form.availabilityStatus}
                    onChange={(e) => setForm((p) => ({ ...p, availabilityStatus: e.target.value }))}
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="almost_gone">Low Stock</option>
                    <option value="out_of_stock">Out of Stock / Unavailable</option>
                    <option value="coming_soon">Coming Soon</option>
                  </select>
                </div>
              </div>

              {/* Image Upload & Reordering */}
              <div className="auth-field">
                <label>Product Images (First image is Main)</label>
                <div className="admin-toolbar">
                  <label className="admin-mini-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Upload size={13} /> {uploadingImg ? 'Uploading...' : 'Upload Image File'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => void handleImageFileUpload(e.target.files)}
                    />
                  </label>
                  <input
                    type="text"
                    className="admin-input"
                    placeholder="Or paste /images/... URL"
                    value={imageUrlDraft}
                    onChange={(e) => setImageUrlDraft(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="admin-mini-btn"
                    onClick={() => {
                      if (!imageUrlDraft.trim()) return;
                      setForm((p) => ({ ...p, images: [...p.images, imageUrlDraft.trim()] }));
                      setImageUrlDraft('');
                    }}
                  >
                    Add URL
                  </button>
                </div>

                {form.images.length > 0 && (
                  <div className="admin-img-upload-grid" style={{ marginTop: '0.5rem' }}>
                    {form.images.map((src, idx) => (
                      <div key={`${src}-${idx}`} className="admin-img-tile">
                        <img src={src} alt="" />
                        <small style={{ fontSize: '0.65rem', textAlign: 'center' }}>
                          {idx === 0 ? 'Main Image' : `Image ${idx + 1}`}
                        </small>
                        <div className="admin-img-tile__btns">
                          <button
                            type="button"
                            className="admin-mini-btn"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            aria-label="Move left"
                          >
                            <ArrowLeft size={11} />
                          </button>
                          <button
                            type="button"
                            className="admin-mini-btn"
                            disabled={idx === form.images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            aria-label="Move right"
                          >
                            <ArrowRight size={11} />
                          </button>
                          <button
                            type="button"
                            className="admin-mini-btn admin-mini-btn--danger"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                images: p.images.filter((_, i) => i !== idx),
                              }))
                            }
                            aria-label="Remove image"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Colors, Collections, Classifications */}
              <div className="auth-field">
                <label>Colors</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {COLOR_LIST.map((col) => (
                    <label key={col} className="auth-checkbox">
                      <input
                        type="checkbox"
                        checked={form.colors.includes(col)}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            colors: e.target.checked
                              ? [...p.colors, col]
                              : p.colors.filter((c) => c !== col),
                          }))
                        }
                      />
                      <span>{col}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="auth-field">
                <label>Collections</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                  {collections.map((col) => (
                    <label key={col.id} className="auth-checkbox">
                      <input
                        type="checkbox"
                        checked={form.collectionSlugs.includes(col.slug)}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            collectionSlugs: e.target.checked
                              ? [...p.collectionSlugs, col.slug]
                              : p.collectionSlugs.filter((s) => s !== col.slug),
                          }))
                        }
                      />
                      <span>{col.title}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="auth-field">
                <label>Tags (comma-separated) &amp; Merchandising Flags</label>
                <input
                  className="auth-input"
                  value={form.tagsText}
                  onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                  placeholder="notebook, japanese stationery, butterfly, gift"
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem', marginTop: '0.35rem' }}>
                  {[
                    { key: 'isActive', label: 'Active (Visible)' },
                    { key: 'isFeatured', label: 'Featured' },
                    { key: 'isBestseller', label: 'Bestseller' },
                    { key: 'isNewArrival', label: 'New Arrival' },
                    { key: 'isTrending', label: 'Trending' },
                  ].map((flag) => (
                    <label key={flag.key} className="auth-checkbox">
                      <input
                        type="checkbox"
                        checked={Boolean(form[flag.key as keyof ProductFormState])}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, [flag.key]: e.target.checked }))
                        }
                      />
                      <span>{flag.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Variations Editor */}
              <div className="auth-field">
                <div className="admin-card__head">
                  <label>Product Variations (Optional)</label>
                  <button
                    type="button"
                    className="admin-mini-btn"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        variations: [
                          ...p.variations,
                          {
                            label: 'Option',
                            options: [
                              {
                                value: 'Standard',
                                available: true,
                                swatch: '',
                                sku: '',
                                stock: '',
                                price: '',
                                image: '',
                              },
                            ],
                          },
                        ],
                      }))
                    }
                  >
                    + Add Variation Group
                  </button>
                </div>

                {form.variations.map((group, gIdx) => (
                  <div
                    key={gIdx}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '10px',
                      border: '1px solid var(--color-border-soft)',
                      backgroundColor: 'var(--color-ivory)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <input
                        className="admin-input"
                        value={group.label}
                        onChange={(e) => {
                          const next = [...form.variations];
                          next[gIdx] = { ...group, label: e.target.value };
                          setForm((p) => ({ ...p, variations: next }));
                        }}
                        placeholder="Variation name (e.g. Color, Size)"
                      />
                      <button
                        type="button"
                        className="admin-mini-btn"
                        onClick={() => {
                          const next = [...form.variations];
                          next[gIdx] = {
                            ...group,
                            options: [
                              ...group.options,
                              {
                                value: '',
                                available: true,
                                swatch: '',
                                sku: '',
                                stock: '',
                                price: '',
                                image: '',
                              },
                            ],
                          };
                          setForm((p) => ({ ...p, variations: next }));
                        }}
                      >
                        + Option
                      </button>
                      <button
                        type="button"
                        className="admin-mini-btn admin-mini-btn--danger"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            variations: p.variations.filter((_, i) => i !== gIdx),
                          }))
                        }
                      >
                        Remove Group
                      </button>
                    </div>

                    {group.options.map((opt, oIdx) => (
                      <div key={oIdx} className="admin-form-grid admin-form-grid--3">
                        <input
                          className="admin-input"
                          value={opt.value}
                          placeholder="Value (e.g. Blue)"
                          onChange={(e) => {
                            const next = [...form.variations];
                            const opts = [...group.options];
                            opts[oIdx] = { ...opt, value: e.target.value };
                            next[gIdx] = { ...group, options: opts };
                            setForm((p) => ({ ...p, variations: next }));
                          }}
                        />
                        <input
                          className="admin-input"
                          value={opt.sku}
                          placeholder="Variant SKU (optional)"
                          onChange={(e) => {
                            const next = [...form.variations];
                            const opts = [...group.options];
                            opts[oIdx] = { ...opt, sku: e.target.value };
                            next[gIdx] = { ...group, options: opts };
                            setForm((p) => ({ ...p, variations: next }));
                          }}
                        />
                        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                          <input
                            type="number"
                            className="admin-input"
                            value={opt.stock}
                            placeholder="Stock"
                            style={{ width: 80 }}
                            onChange={(e) => {
                              const next = [...form.variations];
                              const opts = [...group.options];
                              opts[oIdx] = { ...opt, stock: e.target.value };
                              next[gIdx] = { ...group, options: opts };
                              setForm((p) => ({ ...p, variations: next }));
                            }}
                          />
                          <label className="auth-checkbox">
                            <input
                              type="checkbox"
                              checked={opt.available}
                              onChange={(e) => {
                                const next = [...form.variations];
                                const opts = [...group.options];
                                opts[oIdx] = { ...opt, available: e.target.checked };
                                next[gIdx] = { ...group, options: opts };
                                setForm((p) => ({ ...p, variations: next }));
                              }}
                            />
                            <span>Avail</span>
                          </label>
                          <button
                            type="button"
                            className="admin-mini-btn admin-mini-btn--danger"
                            onClick={() => {
                              const next = [...form.variations];
                              next[gIdx] = {
                                ...group,
                                options: group.options.filter((_, i) => i !== oIdx),
                              };
                              setForm((p) => ({ ...p, variations: next }));
                            }}
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Optional Specifications */}
              <details>
                <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 'var(--text-xs)' }}>
                  Optional Product Specifications (Category-Specific)
                </summary>
                <div className="admin-form-grid admin-form-grid--3" style={{ marginTop: '0.75rem' }}>
                  <input className="admin-input" placeholder="Material" value={form.specMaterial} onChange={(e) => setForm((p) => ({ ...p, specMaterial: e.target.value }))} />
                  <input className="admin-input" placeholder="Size / Dimensions" value={form.specDimensions || form.specSize} onChange={(e) => setForm((p) => ({ ...p, specDimensions: e.target.value }))} />
                  <input className="admin-input" placeholder="Pieces" value={form.specPieces} onChange={(e) => setForm((p) => ({ ...p, specPieces: e.target.value }))} />
                  <input className="admin-input" placeholder="Paper Type" value={form.specPaperType} onChange={(e) => setForm((p) => ({ ...p, specPaperType: e.target.value }))} />
                  <input className="admin-input" placeholder="Author (Books)" value={form.specAuthor} onChange={(e) => setForm((p) => ({ ...p, specAuthor: e.target.value }))} />
                  <input className="admin-input" placeholder="Publisher (Books)" value={form.specPublisher} onChange={(e) => setForm((p) => ({ ...p, specPublisher: e.target.value }))} />
                  <input className="admin-input" placeholder="Shade / Net Qty (Beauty)" value={form.specShade} onChange={(e) => setForm((p) => ({ ...p, specShade: e.target.value }))} />
                  <input className="admin-input" placeholder="Care Instructions" value={form.specCare} onChange={(e) => setForm((p) => ({ ...p, specCare: e.target.value }))} />
                </div>
              </details>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
