import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  XCircle,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { OrderRecord, ordersApi } from '../services/api';
import { formatSelectedVariations } from '../utils/cart';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import './OrderPages.css';

const TRACKING_STAGES = [
  'Pending Confirmation',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export const OrderDetailPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [searchParams] = useSearchParams();
  const { reloadCatalog } = useCatalog();

  const guestToken =
    searchParams.get('token') ||
    (orderNumber
      ? (() => {
          try {
            return window.sessionStorage.getItem(`projapoti_order_token_${orderNumber}`) || '';
          } catch {
            return '';
          }
        })()
      : '');

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;
    let active = true;
    setLoading(true);
    ordersApi
      .getByOrderNumber(orderNumber, guestToken || undefined)
      .then((res) => {
        if (active) setOrder(res.order);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load order details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderNumber, guestToken]);

  const handleCancelOrder = async () => {
    if (!order || cancelling) return;
    setCancelError(null);
    setCancelling(true);
    try {
      const res = await ordersApi.cancelOrder(order.orderNumber, {
        reason: cancelReason.trim() || undefined,
        guestToken: guestToken || undefined,
      });
      setOrder(res.order);
      await reloadCatalog();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel this order.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <section className="section">
        <div className="container" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
          <ButterflyMark size={42} />
          <p style={{ marginTop: '0.75rem' }}>Loading order #{orderNumber}...</p>
        </div>
      </section>
    );
  }

  if (error || !order) {
    return (
      <section className="section">
        <div className="container">
          <div className="not-found-card">
            <AlertCircle size={40} color="#B85C6E" />
            <h1>Order Not Accessible</h1>
            <p>{error || 'Order could not be found.'}</p>
            <Button to="/account" variant="primary">
              Go to My Account
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const currentStageIdx = TRACKING_STAGES.indexOf(order.orderStatus);
  const isCancelled = order.orderStatus === 'Cancelled';

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'My Account', to: '/account' },
              { label: `Order #${order.orderNumber}` },
            ]}
          />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> Order Details &amp; Status Tracking
          </span>
          <h1 className="page-hero__title">Order #{order.orderNumber}</h1>
          <p className="page-hero__desc">
            Placed on{' '}
            {new Date(order.createdAt).toLocaleString('en-BD', {
              dateStyle: 'long',
              timeStyle: 'short',
            })}
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container order-detail-stack">
          {/* Status & Tracking Stepper */}
          <div className="order-detail-card">
            <div className="order-detail-card__head">
              <div>
                <h2>Order Tracking (Internal Status Updates)</h2>
                <p>
                  Current Order Status: <strong>{order.orderStatus}</strong> · Payment Status:{' '}
                  <strong>{order.paymentStatus}</strong> ({order.paymentMethod.toUpperCase()})
                </p>
              </div>
              <span
                className={`order-status-pill order-status-pill--${
                  isCancelled
                    ? 'cancelled'
                    : order.orderStatus === 'Delivered'
                      ? 'delivered'
                      : 'active'
                }`}
              >
                {order.orderStatus}
              </span>
            </div>

            {!isCancelled ? (
              <ol className="order-stepper" aria-label="Order lifecycle stages">
                {TRACKING_STAGES.map((stage, idx) => {
                  const done = currentStageIdx >= idx;
                  return (
                    <li key={stage} className={`order-stepper__step ${done ? 'is-done' : ''}`}>
                      <span className="order-stepper__icon" aria-hidden="true">
                        {done ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                      </span>
                      <span className="order-stepper__label">{stage}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="auth-alert auth-alert--error">
                <XCircle size={18} aria-hidden="true" />
                <span>
                  This order was cancelled
                  {order.cancellationReason ? `: ${order.cancellationReason}` : '.'}
                </span>
              </div>
            )}

            {/* Status History Timeline */}
            <div className="order-timeline">
              <h3>Status History</h3>
              <ul>
                {order.statusHistory.map((h) => (
                  <li key={h.id} className="order-timeline__item">
                    <span className="order-timeline__dot" aria-hidden="true" />
                    <div>
                      <strong>
                        {h.orderStatus} · Payment: {h.paymentStatus}
                      </strong>
                      <p>{h.note}</p>
                      <small>
                        {new Date(h.createdAt).toLocaleString('en-BD', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Items & Address + Totals */}
          <div className="order-detail-grid">
            <div className="order-detail-card">
              <h2>Items Snapshot ({order.totalQuantity})</h2>
              <ul className="order-confirm-items">
                {order.items.map((item) => {
                  const varText = formatSelectedVariations(item.selectedVariations);
                  return (
                    <li key={item.id} className="order-confirm-item">
                      <img src={item.productImage} alt={item.productName} />
                      <div>
                        <Link to={`/product/${item.productSlug}`}>
                          <strong>{item.productName}</strong>
                        </Link>
                        {varText && <small>{varText}</small>}
                        <small>
                          Qty {item.quantity} × {formatPrice(item.unitPrice)}
                        </small>
                      </div>
                      <span>{formatPrice(item.itemSubtotal)}</span>
                    </li>
                  );
                })}
              </ul>

              <div className="checkout-summary-totals" style={{ marginTop: '1rem' }}>
                <div className="checkout-summary-row">
                  <span>Product Subtotal</span>
                  <strong>{formatPrice(order.productSubtotal)}</strong>
                </div>
                {order.discountAmount > 0 && (
                  <div className="checkout-summary-row checkout-summary-row--discount">
                    <span>Discount Savings</span>
                    <span>-{formatPrice(order.discountAmount)}</span>
                  </div>
                )}
                <div className="checkout-summary-row">
                  <span>Delivery ({order.deliveryZoneName})</span>
                  <strong>{formatPrice(order.deliveryCharge)}</strong>
                </div>
                <div className="checkout-summary-divider" />
                <div className="checkout-summary-total">
                  <span>Final Total</span>
                  <strong>{formatPrice(order.finalTotal)}</strong>
                </div>
              </div>
            </div>

            <div className="order-detail-side">
              <div className="order-detail-card">
                <h2>
                  <MapPin size={17} aria-hidden="true" /> Delivery Snapshot
                </h2>
                <p className="order-address-snapshot">
                  <strong>{order.deliveryAddress.recipientName}</strong>
                  <br />
                  {order.deliveryAddress.phone}
                  {order.deliveryAddress.alternativePhone
                    ? ` / ${order.deliveryAddress.alternativePhone}`
                    : ''}
                  <br />
                  {order.deliveryAddress.streetAddress}
                  <br />
                  {order.deliveryAddress.area}, {order.deliveryAddress.district},{' '}
                  {order.deliveryAddress.division}
                  {order.deliveryAddress.postalCode
                    ? ` - ${order.deliveryAddress.postalCode}`
                    : ''}
                </p>
                {order.deliveryAddress.deliveryInstructions && (
                  <p className="order-snapshot-note">
                    <strong>Instructions:</strong> {order.deliveryAddress.deliveryInstructions}
                  </p>
                )}
                {order.customerNotes && (
                  <p className="order-snapshot-note">
                    <strong>Order Note:</strong> {order.customerNotes}
                  </p>
                )}
              </div>

              {order.canCancel && (
                <div className="order-detail-card">
                  <h2>Need to Cancel?</h2>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-slate-500)' }}>
                    Orders in <strong>{order.orderStatus}</strong> status can be cancelled before
                    fulfillment begins.
                  </p>
                  {cancelError && (
                    <div className="auth-alert auth-alert--error">{cancelError}</div>
                  )}
                  <input
                    type="text"
                    className="auth-input"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Optional reason for cancellation..."
                  />
                  <Button
                    variant="outline"
                    onClick={handleCancelOrder}
                    disabled={cancelling}
                  >
                    {cancelling ? 'Cancelling...' : 'Cancel Order'}
                  </Button>
                </div>
              )}

              <Button to="/account" variant="secondary">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Back to My Account</span>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
