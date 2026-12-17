import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import {
  addressApi,
  checkoutApi,
  CheckoutConfigResponse,
  OrderPricingPreview,
  ordersApi,
  SavedAddress,
} from '../services/api';
import { formatSelectedVariations } from '../utils/cart';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CheckoutProgress } from '../components/CheckoutProgress';
import './CheckoutPage.css';

interface AddressFormState {
  label: string;
  recipientName: string;
  phone: string;
  alternativePhone: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode: string;
  deliveryInstructions: string;
}

const EMPTY_ADDRESS_FORM: AddressFormState = {
  label: 'Home',
  recipientName: '',
  phone: '',
  alternativePhone: '',
  division: 'Dhaka',
  district: 'Dhaka',
  area: '',
  streetAddress: '',
  postalCode: '',
  deliveryInstructions: '',
};

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { reloadCatalog } = useCatalog();
  const {
    customer,
    isAuthenticated,
    cartItems,
    resetCartStateAfterOrder,
    showToast,
  } = useStorefrontUI();

  const [config, setConfig] = useState<CheckoutConfigResponse | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [saveNewAddress, setSaveNewAddress] = useState<boolean>(true);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressForm, setAddressForm] = useState<AddressFormState>(EMPTY_ADDRESS_FORM);
  const [customerNotes, setCustomerNotes] = useState('');

  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('cod');

  const [pricingPreview, setPricingPreview] = useState<OrderPricingPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `idem_${crypto.randomUUID()}`
      : `idem_${Date.now()}_${Math.random().toString(36).slice(2)}`
  );

  // Load delivery zones, payment capabilities & divisions
  useEffect(() => {
    let active = true;
    checkoutApi
      .getConfig()
      .then((res) => {
        if (!active) return;
        setConfig(res);
        if (res.deliveryZones.length > 0) {
          setSelectedZoneId((prev) => prev || res.deliveryZones[0].id);
        }
        const firstAvailablePay = res.paymentMethods.find((m) => m.available);
        if (firstAvailablePay) setSelectedPaymentMethod(firstAvailablePay.id);
      })
      .catch((err) => {
        if (!active) return;
        setConfigError(
          err instanceof Error ? err.message : 'Unable to load checkout configuration.'
        );
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-populate customer contact & saved addresses when logged in
  useEffect(() => {
    if (!customer) {
      setSavedAddresses([]);
      setSelectedAddressId('new');
      return;
    }
    setCustomerName((prev) => prev || customer.fullName);
    setCustomerEmail((prev) => prev || customer.email);
    setCustomerPhone((prev) => prev || customer.phone || '');

    let active = true;
    addressApi
      .list()
      .then((res) => {
        if (!active) return;
        setSavedAddresses(res.addresses);
        const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
        if (def) {
          setSelectedAddressId(def.id);
        } else {
          setAddressForm((prev) => ({
            ...prev,
            recipientName: prev.recipientName || customer.fullName,
            phone: prev.phone || customer.phone || '',
          }));
        }
      })
      .catch(() => {
        // Ignore address list fetch error silently
      });
    return () => {
      active = false;
    };
  }, [customer]);

  // Auto-suggest delivery zone based on division/district when typing new address
  useEffect(() => {
    if (!config || config.deliveryZones.length === 0) return;
    if (selectedAddressId !== 'new') {
      const chosen = savedAddresses.find((a) => a.id === selectedAddressId);
      if (!chosen) return;
      const dist = chosen.district.trim().toLowerCase();
      if (dist === 'dhaka') {
        const inside = config.deliveryZones.find((z) => z.zoneType === 'inside_dhaka');
        if (inside) setSelectedZoneId(inside.id);
      } else if (['gazipur', 'narayanganj', 'savar', 'keraniganj'].includes(dist)) {
        const sub = config.deliveryZones.find((z) => z.zoneType === 'suburban_dhaka');
        if (sub) setSelectedZoneId(sub.id);
      } else {
        const out = config.deliveryZones.find((z) => z.zoneType === 'outside_dhaka');
        if (out) setSelectedZoneId(out.id);
      }
    }
  }, [selectedAddressId, savedAddresses, config]);

  const checkoutItemsPayload = useMemo(
    () =>
      cartItems.map((entry) => ({
        productId: entry.product.id,
        selectedVariations: entry.item.selectedVariations,
        quantity: entry.item.quantity,
      })),
    [cartItems]
  );

  // Server-verified pricing preview whenever cart or delivery zone changes
  useEffect(() => {
    if (checkoutItemsPayload.length === 0 || !selectedZoneId) {
      setPricingPreview(null);
      return;
    }

    let active = true;
    setPreviewLoading(true);
    checkoutApi
      .previewPricing({ items: checkoutItemsPayload, deliveryZoneId: selectedZoneId })
      .then((res) => {
        if (active) setPricingPreview(res);
      })
      .catch(() => {
        // Handled cleanly at submit if stock changed
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [checkoutItemsPayload, selectedZoneId]);

  const activeAddressPayload = useCallback(() => {
    if (isAuthenticated && selectedAddressId !== 'new') {
      const saved = savedAddresses.find((a) => a.id === selectedAddressId);
      if (saved) {
        return {
          label: saved.label,
          recipientName: saved.recipientName,
          phone: saved.phone,
          alternativePhone: saved.alternativePhone,
          division: saved.division,
          district: saved.district,
          area: saved.area,
          streetAddress: saved.streetAddress,
          postalCode: saved.postalCode,
          deliveryInstructions: saved.deliveryInstructions,
        };
      }
    }
    return addressForm;
  }, [isAuthenticated, selectedAddressId, savedAddresses, addressForm]);

  if (cartItems.length === 0) {
    return (
      <div className="page-container">
        <section className="section">
          <div className="container">
            <div className="cart-empty">
              <ButterflyMark size={50} />
              <h1>Your Shopping Bag Is Empty</h1>
              <p>Add some stationery, books, plushies, or gifts before proceeding to checkout.</p>
              <Button to="/shop" variant="primary" size="lg">
                Explore the Shop
              </Button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPlacingOrder) return;
    setSubmitError(null);

    const deliveryAddress = activeAddressPayload();
    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
      setSubmitError('Please fill in your name, email address, and contact phone number.');
      return;
    }
    if (
      !deliveryAddress.recipientName.trim() ||
      !deliveryAddress.phone.trim() ||
      !deliveryAddress.district.trim() ||
      !deliveryAddress.area.trim() ||
      !deliveryAddress.streetAddress.trim()
    ) {
      setSubmitError('Please complete all required delivery address fields.');
      return;
    }

    setIsPlacingOrder(true);
    try {
      // Save new address to customer's account if requested
      if (isAuthenticated && selectedAddressId === 'new' && saveNewAddress) {
        try {
          await addressApi.create({ ...deliveryAddress, isDefault: savedAddresses.length === 0 });
        } catch {
          // Do not block order placement if optional address book save fails
        }
      }

      const res = await ordersApi.placeOrder({
        idempotencyKey,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        deliveryZoneId: selectedZoneId,
        deliveryAddress,
        paymentMethod: selectedPaymentMethod,
        customerNotes: customerNotes.trim() || undefined,
        items: checkoutItemsPayload,
      });

      resetCartStateAfterOrder();
      await reloadCatalog();

      if (res.guestAccessToken) {
        try {
          window.sessionStorage.setItem(
            `projapoti_order_token_${res.order.orderNumber}`,
            res.guestAccessToken
          );
        } catch {
          // ignore
        }
      }

      if (res.paymentRedirectUrl) {
        window.location.href = res.paymentRedirectUrl;
        return;
      }

      showToast(`Order ${res.order.orderNumber} placed!`);
      navigate(`/order-confirmation/${encodeURIComponent(res.order.orderNumber)}`, {
        replace: true,
        state: {
          order: res.order,
          guestAccessToken: res.guestAccessToken ?? null,
          emailNotification: res.emailNotification,
        },
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to place your order. Please review your details.'
      );
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const selectedZone = config?.deliveryZones.find((z) => z.id === selectedZoneId);

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'Shopping Bag', to: '/cart' },
              { label: 'Checkout' },
            ]}
          />
          <CheckoutProgress activeStep="delivery" />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> Secure Bangladesh Checkout
          </span>
          <h1 className="page-hero__title">Complete Your Order</h1>
          <p className="page-hero__desc">
            Review your delivery address, choose a delivery zone across Bangladesh, and select your
            payment method.
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          {configError ? (
            <div className="catalog-empty">
              <AlertCircle size={36} color="#B85C6E" />
              <h3>Unable to Load Checkout</h3>
              <p>{configError}</p>
              <Button to="/cart" variant="outline">
                Return to Shopping Bag
              </Button>
            </div>
          ) : (
            <form className="checkout-layout" onSubmit={handlePlaceOrder} noValidate>
              <div className="checkout-main-col">
                {submitError && (
                  <div className="auth-alert auth-alert--error" role="alert">
                    <AlertCircle size={18} aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* 1. Customer Information */}
                <section className="checkout-card" aria-labelledby="checkout-customer-heading">
                  <div className="checkout-card__header">
                    <div>
                      <h2 id="checkout-customer-heading">1. Customer Information</h2>
                      <p>
                        {isAuthenticated
                          ? 'Retrieved from your Projapoti account. You can adjust contact details for this order if needed.'
                          : 'Checking out as a guest — no account required.'}
                      </p>
                    </div>
                    {!isAuthenticated && (
                      <Link to="/login" state={{ from: '/checkout' }} className="checkout-login-pill">
                        Log in for saved addresses
                      </Link>
                    )}
                  </div>

                  <div className="checkout-grid-2">
                    <div className="auth-field">
                      <label htmlFor="co-name">Full Name</label>
                      <input
                        id="co-name"
                        type="text"
                        className="auth-input"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Ayesha Rahman"
                        required
                      />
                    </div>
                    <div className="auth-field">
                      <label htmlFor="co-phone">Mobile Number (Bangladesh)</label>
                      <input
                        id="co-phone"
                        type="tel"
                        className="auth-input"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="co-email">Email Address (for order confirmation)</label>
                    <input
                      id="co-email"
                      type="email"
                      className="auth-input"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                </section>

                {/* 2. Delivery Address */}
                <section className="checkout-card" aria-labelledby="checkout-address-heading">
                  <div className="checkout-card__header">
                    <div>
                      <h2 id="checkout-address-heading">2. Delivery Address</h2>
                      <p>Where should our courier deliver your Projapoti parcel?</p>
                    </div>
                  </div>

                  {isAuthenticated && savedAddresses.length > 0 && (
                    <div className="saved-addresses-grid" role="radiogroup" aria-label="Saved addresses">
                      {savedAddresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`saved-address-tile ${
                            selectedAddressId === addr.id ? 'is-selected' : ''
                          }`}
                        >
                          <input
                            type="radio"
                            name="savedAddress"
                            checked={selectedAddressId === addr.id}
                            onChange={() => setSelectedAddressId(addr.id)}
                          />
                          <div className="saved-address-tile__body">
                            <div className="saved-address-tile__top">
                              <strong>
                                <MapPin size={13} aria-hidden="true" /> {addr.label}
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
                          </div>
                        </label>
                      ))}

                      <label
                        className={`saved-address-tile saved-address-tile--new ${
                          selectedAddressId === 'new' ? 'is-selected' : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="savedAddress"
                          checked={selectedAddressId === 'new'}
                          onChange={() => setSelectedAddressId('new')}
                        />
                        <div className="saved-address-tile__body">
                          <strong>
                            <Plus size={14} aria-hidden="true" /> Use a new delivery address
                          </strong>
                          <small>Enter another address in Dhaka or nationwide</small>
                        </div>
                      </label>
                    </div>
                  )}

                  {(!isAuthenticated || selectedAddressId === 'new') && (
                    <div className="checkout-address-form">
                      <div className="checkout-grid-2">
                        <div className="auth-field">
                          <label htmlFor="addr-recipient">Recipient Name</label>
                          <input
                            id="addr-recipient"
                            type="text"
                            className="auth-input"
                            value={addressForm.recipientName}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, recipientName: e.target.value }))
                            }
                            placeholder="Recipient full name"
                            required
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="addr-phone">Recipient Phone</label>
                          <input
                            id="addr-phone"
                            type="tel"
                            className="auth-input"
                            value={addressForm.phone}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, phone: e.target.value }))
                            }
                            placeholder="017XXXXXXXX"
                            required
                          />
                        </div>
                      </div>

                      <div className="checkout-grid-2">
                        <div className="auth-field">
                          <label htmlFor="addr-alt-phone">Alternative Phone (Optional)</label>
                          <input
                            id="addr-alt-phone"
                            type="tel"
                            className="auth-input"
                            value={addressForm.alternativePhone}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, alternativePhone: e.target.value }))
                            }
                            placeholder="018XXXXXXXX"
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="addr-division">Division</label>
                          <select
                            id="addr-division"
                            className="auth-input"
                            value={addressForm.division}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, division: e.target.value }))
                            }
                          >
                            {(config?.divisions || ['Dhaka']).map((div) => (
                              <option key={div} value={div}>
                                {div}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="checkout-grid-3">
                        <div className="auth-field">
                          <label htmlFor="addr-district">District</label>
                          <input
                            id="addr-district"
                            type="text"
                            className="auth-input"
                            value={addressForm.district}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, district: e.target.value }))
                            }
                            placeholder="e.g., Dhaka"
                            required
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="addr-area">Area / Thana</label>
                          <input
                            id="addr-area"
                            type="text"
                            className="auth-input"
                            value={addressForm.area}
                            onChange={(e) => setAddressForm((p) => ({ ...p, area: e.target.value }))}
                            placeholder="e.g., Dhanmondi / Banani"
                            required
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="addr-postal">Postal Code (Optional)</label>
                          <input
                            id="addr-postal"
                            type="text"
                            className="auth-input"
                            value={addressForm.postalCode}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, postalCode: e.target.value }))
                            }
                            placeholder="e.g., 1209"
                          />
                        </div>
                      </div>

                      <div className="auth-field">
                        <label htmlFor="addr-street">Detailed Street / House / Road Address</label>
                        <input
                          id="addr-street"
                          type="text"
                          className="auth-input"
                          value={addressForm.streetAddress}
                          onChange={(e) =>
                            setAddressForm((p) => ({ ...p, streetAddress: e.target.value }))
                          }
                          placeholder="House #, Road #, Apartment / Floor"
                          required
                        />
                      </div>

                      <div className="auth-field">
                        <label htmlFor="addr-instructions">Delivery Instructions (Optional)</label>
                        <input
                          id="addr-instructions"
                          type="text"
                          className="auth-input"
                          value={addressForm.deliveryInstructions}
                          onChange={(e) =>
                            setAddressForm((p) => ({ ...p, deliveryInstructions: e.target.value }))
                          }
                          placeholder="e.g., Call before arriving, leave with building reception"
                        />
                      </div>

                      {isAuthenticated && (
                        <label className="auth-checkbox">
                          <input
                            type="checkbox"
                            checked={saveNewAddress}
                            onChange={(e) => setSaveNewAddress(e.target.checked)}
                          />
                          <span>Save this address to my account for future orders</span>
                        </label>
                      )}
                    </div>
                  )}
                </section>

                {/* 3. Delivery Zone Selection */}
                <section className="checkout-card" aria-labelledby="checkout-zone-heading">
                  <div className="checkout-card__header">
                    <div>
                      <h2 id="checkout-zone-heading">3. Delivery Zone &amp; Charges</h2>
                      <p>Select the zone matching your delivery location in Bangladesh.</p>
                    </div>
                  </div>

                  <div className="delivery-zones-list" role="radiogroup" aria-label="Delivery zone">
                    {(config?.deliveryZones || []).map((zone) => (
                      <label
                        key={zone.id}
                        className={`delivery-zone-option ${
                          selectedZoneId === zone.id ? 'is-selected' : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="deliveryZone"
                          checked={selectedZoneId === zone.id}
                          onChange={() => setSelectedZoneId(zone.id)}
                        />
                        <div className="delivery-zone-option__info">
                          <div className="delivery-zone-option__top">
                            <strong>
                              <Truck size={15} aria-hidden="true" /> {zone.name}
                            </strong>
                            <span className="delivery-zone-option__price">
                              {formatPrice(zone.deliveryCharge)}
                            </span>
                          </div>
                          {zone.conditions && <small>{zone.conditions}</small>}
                          <small className="delivery-zone-option__eta">
                            {zone.estimatedRange
                              ? `Estimated window: ${zone.estimatedRange}`
                              : 'Estimated delivery timing will be shared upon order confirmation.'}
                          </small>
                        </div>
                      </label>
                    ))}
                  </div>
                </section>

                {/* 4. Payment Method */}
                <section className="checkout-card" aria-labelledby="checkout-payment-heading">
                  <div className="checkout-card__header">
                    <div>
                      <h2 id="checkout-payment-heading">4. Payment Method</h2>
                      <p>Choose your preferred payment option.</p>
                    </div>
                  </div>

                  <div className="payment-methods-list" role="radiogroup" aria-label="Payment method">
                    {(config?.paymentMethods || []).map((method) => (
                      <label
                        key={method.id}
                        className={`payment-method-option ${
                          selectedPaymentMethod === method.id ? 'is-selected' : ''
                        } ${!method.available ? 'is-unavailable' : ''}`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={selectedPaymentMethod === method.id}
                          disabled={!method.available}
                          onChange={() => method.available && setSelectedPaymentMethod(method.id)}
                        />
                        <div className="payment-method-option__body">
                          <div className="payment-method-option__top">
                            <strong>
                              <CreditCard size={15} aria-hidden="true" /> {method.name}
                            </strong>
                            {method.available ? (
                              <span className="payment-status-pill payment-status-pill--ready">
                                <CheckCircle2 size={12} /> Available
                              </span>
                            ) : (
                              <span className="payment-status-pill payment-status-pill--pending">
                                Merchant Credentials Required
                              </span>
                            )}
                          </div>
                          <small>{method.description}</small>
                          {!method.available && method.missingRequirements.length > 0 && (
                            <small className="payment-method-option__missing">
                              Requires merchant configuration ({method.missingRequirements.join(', ')})
                            </small>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="auth-field" style={{ marginTop: '0.5rem' }}>
                    <label htmlFor="co-notes">Order Notes / Gift Note (Optional)</label>
                    <textarea
                      id="co-notes"
                      rows={2}
                      className="auth-input"
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      placeholder="Optional note for gift wrapping or our Dhaka studio..."
                    />
                  </div>
                </section>
              </div>

              {/* Right Column: Server-Verified Order Summary */}
              <aside className="checkout-summary-col" aria-label="Order summary">
                <div className="checkout-summary-card">
                  <h2 className="checkout-summary-card__title">Order Summary</h2>

                  <ul className="checkout-summary-items">
                    {(pricingPreview?.items ||
                      cartItems.map((e) => ({
                        productId: e.product.id,
                        productName: e.product.name,
                        productImage: e.product.image,
                        selectedVariations: e.item.selectedVariations,
                        quantity: e.item.quantity,
                        unitPrice: e.product.price,
                        originalUnitPrice: e.product.originalPrice,
                        itemSubtotal: e.lineSubtotal,
                      }))
                    ).map((item, idx) => {
                      const varText = formatSelectedVariations(item.selectedVariations);
                      return (
                        <li key={`${item.productId}-${idx}`} className="checkout-summary-item">
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="checkout-summary-item__img"
                          />
                          <div className="checkout-summary-item__info">
                            <span className="checkout-summary-item__name">{item.productName}</span>
                            {varText && (
                              <span className="checkout-summary-item__var">{varText}</span>
                            )}
                            <span className="checkout-summary-item__meta">
                              Qty {item.quantity} × {formatPrice(item.unitPrice)}
                            </span>
                          </div>
                          <strong className="checkout-summary-item__sub">
                            {formatPrice(item.itemSubtotal)}
                          </strong>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="checkout-summary-totals">
                    <div className="checkout-summary-row">
                      <span>
                        Product Subtotal ({pricingPreview?.totalQuantity ?? cartItems.length} items)
                      </span>
                      <strong>
                        {formatPrice(
                          pricingPreview?.productSubtotal ??
                            cartItems.reduce((s, e) => s + e.lineSubtotal, 0)
                        )}
                      </strong>
                    </div>

                    {pricingPreview && pricingPreview.discountSavings > 0 && (
                      <div className="checkout-summary-row checkout-summary-row--discount">
                        <span>Catalog Discount Savings</span>
                        <span>-{formatPrice(pricingPreview.discountSavings)}</span>
                      </div>
                    )}

                    <div className="checkout-summary-row">
                      <span>Delivery ({selectedZone?.name || 'Zone'})</span>
                      <strong>
                        {selectedZone ? formatPrice(selectedZone.deliveryCharge) : '—'}
                      </strong>
                    </div>

                    <div className="checkout-summary-divider" />

                    <div className="checkout-summary-total">
                      <span>Final Payable Amount</span>
                      <strong>
                        {previewLoading
                          ? 'Calculating...'
                          : formatPrice(
                              pricingPreview?.finalTotal ??
                                cartItems.reduce((s, e) => s + e.lineSubtotal, 0) +
                                  (selectedZone?.deliveryCharge || 0)
                            )}
                      </strong>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={isPlacingOrder || !selectedZoneId}
                  >
                    <Lock size={16} aria-hidden="true" />
                    <span>
                      {isPlacingOrder
                        ? 'Confirming Order...'
                        : selectedPaymentMethod === 'cod'
                          ? 'Place Cash on Delivery Order'
                          : 'Continue to Payment'}
                    </span>
                  </Button>

                  <p className="checkout-summary-security">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>
                      All prices, discounts, stock availability, and delivery charges are verified on
                      our server at order confirmation.
                    </span>
                  </p>
                </div>
              </aside>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
