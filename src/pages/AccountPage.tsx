import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import {
  accountApi,
  addressApi,
  checkoutApi,
  OrderRecord,
  ordersApi,
  SavedAddress,
} from '../services/api';
import { getAvailabilityInfo } from '../utils/catalog';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CartItemRow } from '../components/CartItemRow';
import './AuthPages.css';
import './OrderPages.css';

type AccountTab = 'overview' | 'orders' | 'addresses' | 'profile' | 'wishlist' | 'cart' | 'security';

const ORDER_FILTERS = ['all', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const;

export const AccountPage: React.FC = () => {
  const navigate = useNavigate();
  const { storeName } = useBrandIdentity();
  const {
    customer,
    isAuthLoading,
    wishlistProducts,
    removeFromWishlist,
    cartItems,
    totalCartUnits,
    cartSubtotal,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    updateAccountProfile,
    logoutAccount,
  } = useStorefrontUI();

  const [activeTab, setActiveTab] = useState<AccountTab>('overview');

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileImage, setProfileImage] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Saved addresses state
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [divisions, setDivisions] = useState<string[]>([
    'District of Columbia',
    'Virginia',
    'Maryland',
    'New York',
    'California',
    'Texas',
    'Florida',
    'Massachusetts',
  ]);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrAltPhone, setAddrAltPhone] = useState('');
  const [addrDivision, setAddrDivision] = useState('District of Columbia');
  const [addrDistrict, setAddrDistrict] = useState('Cambridge');
  const [addrArea, setAddrArea] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrInstr, setAddrInstr] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);
  const [addrSaving, setAddrSaving] = useState(false);

  // Security / change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrPw, setShowCurrPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!customer) return;
    setFullName(customer.fullName);
    setPhone(customer.phone || '');
    setProfileImage(customer.profileImage || '');
  }, [customer]);

  const loadOrders = useCallback(async (status: string, page: number) => {
    setOrdersLoading(true);
    try {
      const res = await ordersApi.list({ status, page, limit: 6 });
      setOrders(res.orders);
      setOrdersTotal(res.total);
      setOrdersTotalPages(res.totalPages);
    } catch {
      // ignore
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadAddresses = useCallback(async () => {
    try {
      const [addrRes, cfgRes] = await Promise.all([addressApi.list(), checkoutApi.getConfig()]);
      setAddresses(addrRes.addresses);
      if (cfgRes.divisions.length > 0) setDivisions(cfgRes.divisions);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!customer) return;
    void loadOrders(orderStatusFilter, ordersPage);
  }, [customer, orderStatusFilter, ordersPage, loadOrders]);

  useEffect(() => {
    if (!customer) return;
    void loadAddresses();
  }, [customer, loadAddresses]);

  if (isAuthLoading) {
    return (
      <section className="section">
        <div className="container" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
          <ButterflyMark size={40} />
          <p style={{ marginTop: '0.75rem' }}>Loading your account...</p>
        </div>
      </section>
    );
  }

  if (!customer) {
    return <Navigate to="/login" state={{ from: '/account' }} replace />;
  }

  const initials = customer.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const memberSince = new Date(customer.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    setProfileSaving(true);
    try {
      await updateAccountProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        profileImage: profileImage.trim(),
      });
      setProfileSuccess('Your personal details have been saved.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddrLabel('Home');
    setAddrRecipient(customer.fullName);
    setAddrPhone(customer.phone || '');
    setAddrAltPhone('');
    setAddrDivision('District of Columbia');
    setAddrDistrict('Cambridge');
    setAddrArea('');
    setAddrStreet('');
    setAddrPostal('');
    setAddrInstr('');
    setAddrDefault(addresses.length === 0);
    setAddrError(null);
    setShowAddressForm(true);
  };

  const openEditAddressForm = (addr: SavedAddress) => {
    setEditingAddressId(addr.id);
    setAddrLabel(addr.label);
    setAddrRecipient(addr.recipientName);
    setAddrPhone(addr.phone);
    setAddrAltPhone(addr.alternativePhone || '');
    setAddrDivision(addr.division);
    setAddrDistrict(addr.district);
    setAddrArea(addr.area);
    setAddrStreet(addr.streetAddress);
    setAddrPostal(addr.postalCode || '');
    setAddrInstr(addr.deliveryInstructions || '');
    setAddrDefault(addr.isDefault);
    setAddrError(null);
    setShowAddressForm(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError(null);
    setAddrSaving(true);
    try {
      const payload = {
        label: addrLabel,
        recipientName: addrRecipient,
        phone: addrPhone,
        alternativePhone: addrAltPhone,
        division: addrDivision,
        district: addrDistrict,
        area: addrArea,
        streetAddress: addrStreet,
        postalCode: addrPostal,
        deliveryInstructions: addrInstr,
        isDefault: addrDefault,
      };
      const res = editingAddressId
        ? await addressApi.update(editingAddressId, payload)
        : await addressApi.create(payload);
      setAddresses(res.addresses);
      setShowAddressForm(false);
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setAddrSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword) {
      setPwError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPwError('New password must be at least 8 characters and include letters and numbers.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await accountApi.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      setPwSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    navigate('/', { replace: true });
  };

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'My Account' }]} />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> {storeName} Member Space
          </span>
          <h1 className="page-hero__title">Hello, {customer.fullName}</h1>
          <p className="page-hero__desc">
            Manage your orders, saved US addresses, personal details, synced wishlist, and
            shopping bag.
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <div className="account-shell">
            {/* Sidebar Navigation */}
            <aside className="account-sidebar" aria-label="Account navigation">
              <div className="account-user-mini">
                <div className="account-avatar" aria-hidden="true">
                  {customer.profileImage ? (
                    <img src={customer.profileImage} alt="" />
                  ) : (
                    <span>{initials || 'P'}</span>
                  )}
                </div>
                <div>
                  <p className="account-user-mini__name">{customer.fullName}</p>
                  <p className="account-user-mini__email">{customer.email}</p>
                </div>
              </div>

              <nav className="account-nav">
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'overview' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  <span className="account-nav__btn-left">
                    <ButterflyMark size={16} /> Overview
                  </span>
                </button>
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'orders' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('orders')}
                >
                  <span className="account-nav__btn-left">
                    <Package size={16} /> My Orders
                  </span>
                  <span className="account-nav__count">{ordersTotal}</span>
                </button>
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'addresses' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('addresses')}
                >
                  <span className="account-nav__btn-left">
                    <MapPin size={16} /> Saved Addresses
                  </span>
                  <span className="account-nav__count">{addresses.length}</span>
                </button>
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'profile' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('profile')}
                >
                  <span className="account-nav__btn-left">
                    <User size={16} /> Personal Information
                  </span>
                </button>
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'wishlist' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('wishlist')}
                >
                  <span className="account-nav__btn-left">
                    <Heart size={16} /> My Wishlist
                  </span>
                  <span className="account-nav__count">{wishlistProducts.length}</span>
                </button>
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'cart' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('cart')}
                >
                  <span className="account-nav__btn-left">
                    <ShoppingBag size={16} /> My Shopping Cart
                  </span>
                  <span className="account-nav__count">{totalCartUnits}</span>
                </button>
                <button
                  type="button"
                  className={`account-nav__btn ${activeTab === 'security' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('security')}
                >
                  <span className="account-nav__btn-left">
                    <Shield size={16} /> Account Security
                  </span>
                </button>
              </nav>

              <button type="button" className="account-logout-btn" onClick={handleLogout}>
                <LogOut size={15} />
                <span>Log Out</span>
              </button>
            </aside>

            {/* Active Tab Panel */}
            <div className="account-panel">
              {activeTab === 'overview' && (
                <>
                  <div>
                    <h2 className="account-panel__title">Account Overview</h2>
                    <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                      Your orders, saved addresses, wishlist, and shopping bag stay synced to your
                      account.
                    </p>
                  </div>

                  <div className="account-overview-grid">
                    <div className="account-stat-card">
                      <span>Orders Placed</span>
                      <strong>{ordersTotal}</strong>
                    </div>
                    <div className="account-stat-card">
                      <span>Saved in Wishlist</span>
                      <strong>{wishlistProducts.length}</strong>
                    </div>
                    <div className="account-stat-card">
                      <span>Items in Bag</span>
                      <strong>{totalCartUnits}</strong>
                    </div>
                  </div>

                  <div className="account-info-summary">
                    <div>
                      <span>Full Name</span>
                      <strong>{customer.fullName}</strong>
                    </div>
                    <div>
                      <span>Email Address</span>
                      <strong>{customer.email}</strong>
                    </div>
                    <div>
                      <span>Phone Number</span>
                      <strong>{customer.phone || 'Not added yet'}</strong>
                    </div>
                    <div>
                      <span>Member Since</span>
                      <strong>{memberSince}</strong>
                    </div>
                  </div>

                  <div className="account-quick-links">
                    <Button variant="primary" onClick={() => setActiveTab('orders')}>
                      My Orders ({ordersTotal})
                    </Button>
                    <Button variant="secondary" onClick={() => setActiveTab('addresses')}>
                      Saved Addresses ({addresses.length})
                    </Button>
                    <Button variant="outline" onClick={() => setActiveTab('cart')}>
                      Shopping Cart ({totalCartUnits})
                    </Button>
                  </div>
                </>
              )}

              {activeTab === 'orders' && (
                <>
                  <div className="cart-items-header" style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className="account-panel__title">My Orders</h2>
                      <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                        Track status updates, view order snapshots, or cancel eligible orders.
                      </p>
                    </div>
                    <Button to="/shop" variant="outline" size="sm">
                      Shop Treasures
                    </Button>
                  </div>

                  <div className="account-orders-filters" role="group" aria-label="Filter orders">
                    {ORDER_FILTERS.map((status) => (
                      <button
                        key={status}
                        type="button"
                        className={`spotlight-tab ${orderStatusFilter === status ? 'is-active' : ''}`}
                        onClick={() => {
                          setOrderStatusFilter(status);
                          setOrdersPage(1);
                        }}
                      >
                        {status === 'all' ? 'All Orders' : status}
                      </button>
                    ))}
                  </div>

                  {ordersLoading ? (
                    <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                      Loading your orders...
                    </p>
                  ) : orders.length === 0 ? (
                    <div className="cart-empty">
                      <ButterflyMark size={42} />
                      <h3>No orders found</h3>
                      <p>
                        {orderStatusFilter === 'all'
                          ? `Once you place an order on ${storeName}, it will appear right here.`
                          : `No orders in "${orderStatusFilter}" status.`}
                      </p>
                      <Button to="/shop" variant="primary">
                        Explore the Shop
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="account-orders-list">
                        {orders.map((ord) => (
                          <article key={ord.id} className="account-order-row">
                            <div className="account-order-row__main">
                              <strong>#{ord.orderNumber}</strong>
                              <span>
                                {new Date(ord.createdAt).toLocaleDateString('en-US', {
                                  dateStyle: 'medium',
                                })}{' '}
                                · {ord.totalQuantity}{' '}
                                {ord.totalQuantity === 1 ? 'item' : 'items'} ·{' '}
                                {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                              </span>
                              <span>Status: {ord.orderStatus}</span>
                            </div>

                            <div className="account-order-row__right">
                              <span className="account-order-row__total">
                                {formatPrice(ord.finalTotal)}
                              </span>
                              <Button
                                to={`/orders/${encodeURIComponent(ord.orderNumber)}`}
                                variant="secondary"
                                size="sm"
                              >
                                View Details
                              </Button>
                            </div>
                          </article>
                        ))}
                      </div>

                      {ordersTotalPages > 1 && (
                        <div className="catalog-pagination">
                          <button
                            type="button"
                            className="catalog-page-btn"
                            disabled={ordersPage <= 1}
                            onClick={() => setOrdersPage((p) => p - 1)}
                          >
                            Previous
                          </button>
                          <span style={{ fontSize: 'var(--text-xs)' }}>
                            Page {ordersPage} of {ordersTotalPages}
                          </span>
                          <button
                            type="button"
                            className="catalog-page-btn"
                            disabled={ordersPage >= ordersTotalPages}
                            onClick={() => setOrdersPage((p) => p + 1)}
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {activeTab === 'addresses' && (
                <>
                  <div className="cart-items-header" style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className="account-panel__title">Saved Addresses</h2>
                      <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                        Manage your delivery addresses across the United States.
                      </p>
                    </div>
                    <Button variant="primary" size="sm" onClick={openNewAddressForm}>
                      <Plus size={15} /> Add Address
                    </Button>
                  </div>

                  {showAddressForm && (
                    <form
                      className="checkout-card"
                      style={{ backgroundColor: 'var(--color-ivory)' }}
                      onSubmit={handleSaveAddress}
                      noValidate
                    >
                      <h3>{editingAddressId ? 'Edit Saved Address' : 'New Delivery Address'}</h3>
                      {addrError && (
                        <div className="auth-alert auth-alert--error">{addrError}</div>
                      )}
                      <div className="checkout-grid-3">
                        <div className="auth-field">
                          <label htmlFor="book-label">Label</label>
                          <input
                            id="book-label"
                            type="text"
                            className="auth-input"
                            value={addrLabel}
                            onChange={(e) => setAddrLabel(e.target.value)}
                            placeholder="Home / Office"
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="book-recipient">Recipient Name</label>
                          <input
                            id="book-recipient"
                            type="text"
                            className="auth-input"
                            value={addrRecipient}
                            onChange={(e) => setAddrRecipient(e.target.value)}
                            required
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="book-phone">Phone</label>
                          <input
                            id="book-phone"
                            type="tel"
                            className="auth-input"
                            value={addrPhone}
                            onChange={(e) => setAddrPhone(e.target.value)}
                            placeholder="(617) 555-0148"
                            required
                          />
                        </div>
                      </div>

                      <div className="checkout-grid-3">
                        <div className="auth-field">
                          <label htmlFor="book-div">State / DC</label>
                          <select
                            id="book-div"
                            className="auth-input"
                            value={addrDivision}
                            onChange={(e) => setAddrDivision(e.target.value)}
                          >
                            {divisions.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="auth-field">
                          <label htmlFor="book-dist">City</label>
                          <input
                            id="book-dist"
                            type="text"
                            className="auth-input"
                            value={addrDistrict}
                            onChange={(e) => setAddrDistrict(e.target.value)}
                            required
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="book-area">Apt / Neighborhood (Optional)</label>
                          <input
                            id="book-area"
                            type="text"
                            className="auth-input"
                            value={addrArea}
                            onChange={(e) => setAddrArea(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="auth-field">
                        <label htmlFor="book-street">Detailed Street Address</label>
                        <input
                          id="book-street"
                          type="text"
                          className="auth-input"
                          value={addrStreet}
                          onChange={(e) => setAddrStreet(e.target.value)}
                          required
                        />
                      </div>

                      <div className="checkout-grid-2">
                        <div className="auth-field">
                          <label htmlFor="book-postal">ZIP Code</label>
                          <input
                            id="book-postal"
                            type="text"
                            className="auth-input"
                            value={addrPostal}
                            onChange={(e) => setAddrPostal(e.target.value)}
                            placeholder="20001"
                            required
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="book-instr">Delivery Instructions (Optional)</label>
                          <input
                            id="book-instr"
                            type="text"
                            className="auth-input"
                            value={addrInstr}
                            onChange={(e) => setAddrInstr(e.target.value)}
                          />
                        </div>
                      </div>

                      <label className="auth-checkbox">
                        <input
                          type="checkbox"
                          checked={addrDefault}
                          onChange={(e) => setAddrDefault(e.target.checked)}
                        />
                        <span>Set as default delivery address</span>
                      </label>

                      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <Button type="submit" variant="primary" disabled={addrSaving}>
                          {addrSaving ? 'Saving...' : 'Save Address'}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setShowAddressForm(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  )}

                  {addresses.length === 0 && !showAddressForm ? (
                    <div className="cart-empty">
                      <MapPin size={38} color="#4F92BA" />
                      <h3>No saved addresses yet</h3>
                      <p>Save a US address for faster one-tap checkout.</p>
                      <Button variant="primary" onClick={openNewAddressForm}>
                        Add Your First Address
                      </Button>
                    </div>
                  ) : (
                    <div className="saved-addresses-grid">
                      {addresses.map((addr) => (
                        <article key={addr.id} className="saved-address-tile" style={{ cursor: 'default' }}>
                          <div className="saved-address-tile__body">
                            <div className="saved-address-tile__top">
                              <strong>
                                <MapPin size={14} /> {addr.label}
                              </strong>
                              {addr.isDefault && (
                                <span className="saved-address-tile__badge">Default</span>
                              )}
                            </div>
                            <span>
                              {addr.recipientName} · {addr.phone}
                            </span>
                            <small>
                              {addr.streetAddress}, {addr.area}, {addr.district}, {addr.division}
                            </small>
                            <div
                              style={{
                                display: 'flex',
                                gap: '0.6rem',
                                flexWrap: 'wrap',
                                marginTop: '0.5rem',
                              }}
                            >
                              <button
                                type="button"
                                className="auth-link"
                                style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontSize: '0.75rem' }}
                                onClick={() => openEditAddressForm(addr)}
                              >
                                Edit
                              </button>
                              {!addr.isDefault && (
                                <button
                                  type="button"
                                  className="auth-link"
                                  style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontSize: '0.75rem' }}
                                  onClick={async () => {
                                    const res = await addressApi.setDefault(addr.id);
                                    setAddresses(res.addresses);
                                  }}
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                style={{
                                  border: 'none',
                                  background: 'none',
                                  padding: 0,
                                  cursor: 'pointer',
                                  fontSize: '0.75rem',
                                  color: 'var(--color-danger)',
                                }}
                                onClick={async () => {
                                  const res = await addressApi.remove(addr.id);
                                  setAddresses(res.addresses);
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'profile' && (
                <>
                  <div>
                    <h2 className="account-panel__title">Personal Information</h2>
                    <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                      Update your name, US contact number, or optional profile image.
                    </p>
                  </div>

                  <form className="auth-form" onSubmit={handleProfileSubmit} noValidate>
                    {profileError && (
                      <div className="auth-alert auth-alert--error" role="alert">
                        <AlertCircle size={16} aria-hidden="true" />
                        <span>{profileError}</span>
                      </div>
                    )}
                    {profileSuccess && (
                      <div className="auth-alert auth-alert--success" role="status">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{profileSuccess}</span>
                      </div>
                    )}

                    <div className="auth-field">
                      <label htmlFor="acc-name">Full Name</label>
                      <input
                        id="acc-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="auth-input"
                        required
                      />
                    </div>

                    <div className="auth-field">
                      <label htmlFor="acc-email">Email Address</label>
                      <input
                        id="acc-email"
                        type="email"
                        value={customer.email}
                        disabled
                        className="auth-input"
                      />
                      <span className="auth-field-hint">
                        Email changes require verified email reconfiguration in a future release.
                      </span>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="acc-phone">Phone Number (US)</label>
                      <input
                        id="acc-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(617) 555-0148 or +1 617 555 0148"
                        className="auth-input"
                      />
                    </div>

                    <div className="auth-field">
                      <label htmlFor="acc-avatar">Profile Image URL (Optional)</label>
                      <input
                        id="acc-avatar"
                        type="url"
                        value={profileImage}
                        onChange={(e) => setProfileImage(e.target.value)}
                        placeholder="https://... or /images/prod-plushie.jpg"
                        className="auth-input"
                      />
                    </div>

                    <div>
                      <Button type="submit" variant="primary" disabled={profileSaving}>
                        {profileSaving ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </div>
                  </form>
                </>
              )}

              {activeTab === 'wishlist' && (
                <>
                  <div className="cart-items-header" style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className="account-panel__title">My Wishlist</h2>
                      <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                        Saved in your account database ({wishlistProducts.length}{' '}
                        {wishlistProducts.length === 1 ? 'item' : 'items'}).
                      </p>
                    </div>
                    <Button to="/shop" variant="outline" size="sm">
                      Explore Shop
                    </Button>
                  </div>

                  {wishlistProducts.length === 0 ? (
                    <div className="wishlist-empty">
                      <ButterflyMark size={44} />
                      <h3>Your little collection is waiting to begin!</h3>
                      <p>Save stationery, books, or gifts while browsing and find them here anytime.</p>
                      <Button to="/shop" variant="primary">
                        Explore the Shop
                      </Button>
                    </div>
                  ) : (
                    <div className="wishlist-grid">
                      {wishlistProducts.map((product) => {
                        const availability = getAvailabilityInfo(product);
                        return (
                          <article key={product.id} className="wishlist-card">
                            <Link to={`/product/${product.slug}`} className="wishlist-card__media">
                              <img
                                src={product.image}
                                alt={product.name}
                                className="wishlist-card__img"
                              />
                            </Link>
                            <div className="wishlist-card__body">
                              <h3 className="wishlist-card__title">
                                <Link to={`/product/${product.slug}`}>{product.name}</Link>
                              </h3>
                              <div className="wishlist-card__pricing">
                                <span className="wishlist-card__price">
                                  {formatPrice(product.price)}
                                </span>
                              </div>
                              <div className="wishlist-card__actions">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={!availability.isPurchasable}
                                  onClick={() => addToCart(product, 1)}
                                  className="wishlist-card__add"
                                >
                                  {availability.isPurchasable ? 'Add to Bag' : availability.shortLabel}
                                </Button>
                                <button
                                  type="button"
                                  className="wishlist-card__remove"
                                  onClick={() => removeFromWishlist(product.id)}
                                >
                                  <Trash2 size={14} /> Remove
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'cart' && (
                <>
                  <div className="cart-items-header" style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className="account-panel__title">My Shopping Cart</h2>
                      <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                        Subtotal ({totalCartUnits} {totalCartUnits === 1 ? 'item' : 'items'}):{' '}
                        <strong>{formatPrice(cartSubtotal)}</strong>
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {cartItems.length > 0 && (
                        <button type="button" className="cart-clear-btn" onClick={clearCart}>
                          <Trash2 size={14} /> Clear Cart
                        </button>
                      )}
                      <Button to="/shop" variant="outline" size="sm">
                        Continue Shopping
                      </Button>
                    </div>
                  </div>

                  {cartItems.length === 0 ? (
                    <div className="cart-empty">
                      <ButterflyMark size={44} />
                      <h3>Your shopping bag is currently empty</h3>
                      <p>Add treasures from the catalog and they will stay synced to your account.</p>
                      <Button to="/shop" variant="primary">
                        Explore the Shop
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="cart-items-list">
                        {cartItems.map((entry) => (
                          <CartItemRow
                            key={entry.item.cartKey}
                            entry={entry}
                            onUpdateQuantity={updateCartQuantity}
                            onRemove={removeFromCart}
                          />
                        ))}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                        <Button to="/checkout" variant="primary">
                          Proceed to Checkout
                        </Button>
                      </div>
                    </>
                  )}
                </>
              )}

              {activeTab === 'security' && (
                <>
                  <div>
                    <h2 className="account-panel__title">Account Security</h2>
                    <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                      Update your password securely or log out from this device.
                    </p>
                  </div>

                  <form className="auth-form" onSubmit={handleChangePassword} noValidate>
                    {pwError && (
                      <div className="auth-alert auth-alert--error" role="alert">
                        <AlertCircle size={16} aria-hidden="true" />
                        <span>{pwError}</span>
                      </div>
                    )}
                    {pwSuccess && (
                      <div className="auth-alert auth-alert--success" role="status">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{pwSuccess}</span>
                      </div>
                    )}

                    <div className="auth-field">
                      <label htmlFor="sec-curr-pw">Current Password</label>
                      <div className="auth-input-wrap">
                        <input
                          id="sec-curr-pw"
                          type={showCurrPw ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="auth-input auth-input--with-toggle"
                          required
                        />
                        <button
                          type="button"
                          className="auth-eye-btn"
                          onClick={() => setShowCurrPw((prev) => !prev)}
                          aria-label={showCurrPw ? 'Hide current password' : 'Show current password'}
                        >
                          {showCurrPw ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="sec-new-pw">New Password</label>
                      <div className="auth-input-wrap">
                        <input
                          id="sec-new-pw"
                          type={showNewPw ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="At least 8 characters with letters & numbers"
                          className="auth-input auth-input--with-toggle"
                          required
                        />
                        <button
                          type="button"
                          className="auth-eye-btn"
                          onClick={() => setShowNewPw((prev) => !prev)}
                          aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                        >
                          {showNewPw ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>

                    <div className="auth-field">
                      <label htmlFor="sec-confirm-pw">Confirm New Password</label>
                      <input
                        id="sec-confirm-pw"
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="auth-input"
                        required
                      />
                    </div>

                    <div>
                      <Button type="submit" variant="primary" disabled={pwSaving}>
                        {pwSaving ? 'Updating Password...' : 'Change Password'}
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
