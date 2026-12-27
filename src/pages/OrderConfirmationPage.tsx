import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Package,
  UserPlus,
} from 'lucide-react';
import { useLocation, useParams } from 'react-router-dom';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { OrderRecord, ordersApi } from '../services/api';
import { formatSelectedVariations } from '../utils/cart';
import { trackPurchase } from '../utils/analytics';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CheckoutProgress } from '../components/CheckoutProgress';
import { ButterflySvg } from '../components/whimsy';
import './OrderPages.css';

interface LocationOrderState {
  order?: OrderRecord;
  guestAccessToken?: string | null;
  emailNotification?: { delivered: boolean; reason?: string };
}

export const OrderConfirmationPage: React.FC = () => {
  const { address } = useBrandIdentity();
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  const state = (location.state as LocationOrderState | null) || null;
  const { isAuthenticated } = useStorefrontUI();

  const storedToken = (() => {
    if (state?.guestAccessToken) return state.guestAccessToken;
    if (!orderNumber) return '';
    try {
      return window.sessionStorage.getItem(`projapoti_order_token_${orderNumber}`) || '';
    } catch {
      return '';
    }
  })();

  const [order, setOrder] = useState<OrderRecord | null>(state?.order ?? null);
  const [loading, setLoading] = useState(!state?.order);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (order) {
      trackPurchase({
        orderNumber: order.orderNumber,
        finalTotal: order.finalTotal,
        deliveryCharge: order.deliveryCharge,
      });
    }
  }, [order]);

  useEffect(() => {
    if (state?.order || !orderNumber) {
      setLoading(false);
      return;
    }
    let active = true;
    ordersApi
      .getByOrderNumber(orderNumber, storedToken)
      .then((res) => {
        if (active) setOrder(res.order);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to retrieve order confirmation.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderNumber, state?.order, storedToken]);

  if (loading) {
    return (
      <section className="section">
        <div className="container" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
          <span className="whimsy-loading-butterfly">
            <ButterflyMark size={42} />
          </span>
          <p style={{ marginTop: '0.75rem' }}>Loading your order confirmation...</p>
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
            <h1>Order Confirmation Unavailable</h1>
            <p>{error || 'We could not find this order.'}</p>
            <Button to="/shop" variant="primary">
              Return to Shop
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const isCod = order.paymentMethod === 'cod';
  const isPaid = order.paymentStatus === 'Paid';
  const isPaymentFailed =
    order.paymentStatus === 'Failed' || order.paymentStatus === 'Cancelled';

  const orderDate = new Date(order.createdAt).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const detailUrl = `/orders/${encodeURIComponent(order.orderNumber)}${
    storedToken ? `?token=${encodeURIComponent(storedToken)}` : ''
  }`;

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'Order Confirmation' },
            ]}
          />
          <CheckoutProgress activeStep="confirmation" />
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <div className="order-confirm-card">
            <div className="order-confirm-header">
              {isPaymentFailed ? (
                <AlertCircle size={44} color="#B85C6E" />
              ) : isCod || isPaid ? (
                <div className="whimsy-confirm-celebration">
                  <CheckCircle2 size={44} color="#45896B" />
                  <span
                    className="whimsy-confirm-butterfly"
                    aria-hidden="true"
                    style={{
                      ['--whimsy-dx' as string]: '-38px',
                      ['--whimsy-dy' as string]: '-36px',
                      ['--whimsy-rot' as string]: '-16deg',
                    }}
                  >
                    <ButterflySvg size={22} palette="sky" />
                  </span>
                  <span
                    className="whimsy-confirm-butterfly"
                    aria-hidden="true"
                    style={{
                      ['--whimsy-dx' as string]: '40px',
                      ['--whimsy-dy' as string]: '-42px',
                      ['--whimsy-rot' as string]: '18deg',
                      animationDelay: '180ms',
                    }}
                  >
                    <ButterflySvg size={19} palette="blush" />
                  </span>
                  <span
                    className="whimsy-confirm-butterfly"
                    aria-hidden="true"
                    style={{
                      ['--whimsy-dx' as string]: '10px',
                      ['--whimsy-dy' as string]: '-54px',
                      ['--whimsy-rot' as string]: '6deg',
                      animationDelay: '320ms',
                    }}
                  >
                    <ButterflySvg size={16} palette="gold" />
                  </span>
                </div>
              ) : (
                <Clock size={44} color="#B5812B" />
              )}

              <span className="order-confirm-number">Order #{order.orderNumber}</span>

              <h1 className="order-confirm-title">
                {isPaymentFailed
                  ? 'Payment Was Not Completed'
                  : isCod
                    ? 'Thank You! Your Cash on Delivery Order Is Received'
                    : isPaid
                      ? 'Thank You! Payment Received & Order Confirmed'
                      : 'Order Created — Payment Verification Pending'}
              </h1>

              <p className="order-confirm-sub">
                {isPaymentFailed
                  ? 'No successful payment was verified by the gateway for this order.'
                  : isCod
                    ? `Payment will be collected upon local pickup or delivery if confirmed. Our ${address} team will review and confirm your order shortly.`
                    : isPaid
                      ? 'Your online payment has been verified on our server and your order is confirmed.'
                      : 'We have not yet received verified payment confirmation from the payment provider. Please do not treat this as paid until verified.'}
              </p>
            </div>

            {state?.emailNotification && !state.emailNotification.delivered && (
              <div className="auth-alert auth-alert--info" role="status">
                <Info size={16} aria-hidden="true" />
                <span>
                  Order email notification was not sent because SMTP mail credentials are not
                  configured on the server yet. Your order is safely stored in the database.
                </span>
              </div>
            )}

            <div className="order-meta-grid">
              <div>
                <span>Order Date</span>
                <strong>{orderDate}</strong>
              </div>
              <div>
                <span>Order Status</span>
                <strong>{order.orderStatus}</strong>
              </div>
              <div>
                <span>Payment Method &amp; Status</span>
                <strong>
                  {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
                </strong>
              </div>
              <div>
                <span>Order Total</span>
                <strong>{formatPrice(order.finalTotal)}</strong>
              </div>
            </div>

            <div className="order-confirm-split">
              <div className="order-confirm-box">
                <h2>Delivery Details</h2>
                <p>
                  <strong>{order.deliveryAddress.recipientName}</strong>
                  <br />
                  {order.deliveryAddress.phone}
                  {order.deliveryAddress.alternativePhone
                    ? ` / ${order.deliveryAddress.alternativePhone}`
                    : ''}
                </p>
                <p>
                  {order.deliveryAddress.streetAddress}
                  {order.deliveryAddress.area ? `, ${order.deliveryAddress.area}` : ''},{' '}
                  {order.deliveryAddress.district}, {order.deliveryAddress.division}{' '}
                  {order.deliveryAddress.postalCode || ''}
                </p>
                <p className="order-confirm-zone">
                  <strong>Zone:</strong> {order.deliveryZoneName} ({formatPrice(order.deliveryCharge)})
                </p>
                {order.estimatedDeliveryText && (
                  <p className="order-confirm-eta">{order.estimatedDeliveryText}</p>
                )}
              </div>

              <div className="order-confirm-box">
                <h2>Purchased Treasures ({order.totalQuantity})</h2>
                <ul className="order-confirm-items">
                  {order.items.map((item) => {
                    const varText = formatSelectedVariations(item.selectedVariations);
                    return (
                      <li key={item.id} className="order-confirm-item">
                        <img src={item.productImage} alt={item.productName} />
                        <div>
                          <strong>{item.productName}</strong>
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
              </div>
            </div>

            {!isAuthenticated && (
              <div className="order-guest-invite">
                <UserPlus size={20} aria-hidden="true" />
                <div>
                  <strong>Want to save addresses &amp; manage orders easily next time?</strong>
                  <p>
                    Registration is optional — you can create an account whenever you like without
                    affecting this order.
                  </p>
                </div>
                <Button to="/register" variant="outline" size="sm">
                  Create Optional Account
                </Button>
              </div>
            )}

            <div className="order-confirm-actions">
              <Button to={detailUrl} variant="primary">
                <Package size={16} aria-hidden="true" />
                <span>View Order Details &amp; Tracking</span>
              </Button>
              <Button to="/shop" variant="outline">
                Continue Shopping
              </Button>
              <Button to={isAuthenticated ? '/account' : '/login'} variant="secondary">
                {isAuthenticated ? 'Go to My Account' : 'Log In'}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
