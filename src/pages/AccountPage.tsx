import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  Shield,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { accountApi } from '../services/api';
import { getAvailabilityInfo } from '../utils/catalog';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CartItemRow } from '../components/CartItemRow';
import './AuthPages.css';

type AccountTab = 'overview' | 'profile' | 'wishlist' | 'cart' | 'security';

export const AccountPage: React.FC = () => {
  const navigate = useNavigate();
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

  const memberSince = new Date(customer.createdAt).toLocaleDateString('en-BD', {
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
            <ButterflyMark size={18} /> Projapoti Member Space
          </span>
          <h1 className="page-hero__title">Hello, {customer.fullName}</h1>
          <p className="page-hero__desc">
            Manage your personal details, synced wishlist, shopping bag, and account security.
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
                      Your wishlist and shopping bag are synced to your account across devices.
                    </p>
                  </div>

                  <div className="account-overview-grid">
                    <div className="account-stat-card">
                      <span>Saved in Wishlist</span>
                      <strong>{wishlistProducts.length}</strong>
                    </div>
                    <div className="account-stat-card">
                      <span>Items in Bag</span>
                      <strong>{totalCartUnits}</strong>
                    </div>
                    <div className="account-stat-card">
                      <span>Bag Subtotal</span>
                      <strong>{formatPrice(cartSubtotal)}</strong>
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
                    <Button variant="secondary" onClick={() => setActiveTab('profile')}>
                      Edit Personal Info
                    </Button>
                    <Button variant="outline" onClick={() => setActiveTab('wishlist')}>
                      View Wishlist ({wishlistProducts.length})
                    </Button>
                    <Button variant="primary" onClick={() => setActiveTab('cart')}>
                      Manage Shopping Cart ({totalCartUnits})
                    </Button>
                  </div>
                </>
              )}

              {activeTab === 'profile' && (
                <>
                  <div>
                    <h2 className="account-panel__title">Personal Information</h2>
                    <p style={{ color: 'var(--color-slate-500)', fontSize: 'var(--text-sm)' }}>
                      Update your name, Bangladesh contact number, or optional profile image.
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
                      <label htmlFor="acc-phone">Phone Number (Bangladesh)</label>
                      <input
                        id="acc-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX or +88017XXXXXXXX"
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
                        <Button to="/cart" variant="primary">
                          Open Full Cart Summary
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
