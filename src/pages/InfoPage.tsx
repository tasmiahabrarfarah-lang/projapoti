import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { checkoutApi, DeliveryZone } from '../services/api';
import { formatPrice } from '../utils/format';
import { usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import { ButterflyMark } from '../components/BrandLogo';
import './Pages.css';

interface PolicySection {
  heading: string;
  body: string;
}

export const InfoPage: React.FC = () => {
  const { topic } = useParams<{ topic: string }>();
  const { storefront } = useCatalog();
  const [zones, setZones] = useState<DeliveryZone[]>([]);

  useEffect(() => {
    checkoutApi
      .getConfig()
      .then((res) => setZones(res.deliveryZones || []))
      .catch(() => setZones([]));
  }, []);

  const contactEmail = storefront?.businessInfo?.contactEmail || 'hello@projapoti.example.com';

  const zoneSummary =
    zones.length > 0
      ? zones
          .map(
            (z) =>
              `${z.name}: ${formatPrice(z.deliveryCharge)}${
                z.estimatedRange ? ` (${z.estimatedRange})` : ''
              }`
          )
          .join(' · ')
      : 'Washington, D.C. DMV metro local delivery and nationwide US USPS/UPS shipping rates are calculated at checkout.';

  const contentMap: Record<
    string,
    { title: string; subtitle: string; sections: PolicySection[] }
  > = {
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle: 'Answers about shopping, US shipping from Washington, D.C., payments, and your account.',
      sections: [
        {
          heading: 'How can I place an order?',
          body: 'You can shop either as a guest or by signing into a Projapoti customer account. Add items with your chosen variation to your shopping bag, proceed to Checkout, pick your US shipping zone, and select Cash on Delivery / Local Pickup or an enabled card payment method.',
        },
        {
          heading: 'Do you ship across the United States?',
          body: `Yes! We pack and ship orders from Washington, D.C. across all 50 US states. Active shipping zones currently configured: ${zoneSummary}`,
        },
        {
          heading: 'What payment methods are accepted?',
          body: 'Cash on Delivery / Local Pickup is active for eligible Washington, D.C. / DMV metro orders. Online credit/debit cards, Apple Pay, and Google Pay (Stripe Checkout) appear at checkout when Stripe merchant credentials are active.',
        },
        {
          heading: 'How do I check stock or track an existing order?',
          body: 'Every product card and detail page displays real-time stock status ("In Stock", "Almost Gone", or "Out of Stock"). Signed-in customers can track order status updates anytime in My Account -> Order History, and guest shoppers receive a private confirmation link immediately after checkout.',
        },
      ],
    },
    shipping: {
      title: 'Shipping & Delivery Policy',
      subtitle: 'Transparent shipping coverage across Washington, D.C. and nationwide USA.',
      sections: [
        {
          heading: 'Active Shipping Zones & Charges (USD)',
          body: `Shipping charges are calculated on our server at checkout based on your selected shipping method. Currently active zones: ${zoneSummary}`,
        },
        {
          heading: 'Dispatch & Delivery Estimates',
          body: 'Orders are carefully reviewed and packed with protective wrapping at our Washington, D.C. studio. Typical delivery timeframes shown beside each shipping option are estimates rather than fixed guarantees; federal holidays, weather, or carrier schedules may affect transit times.',
        },
        {
          heading: 'Address Accuracy & Order Confirmation',
          body: 'Please provide an accurate US phone number, street address, city, state, and 5-digit ZIP code so our carrier can deliver smoothly. (Owner review note: confirm exact USPS/UPS carriers and any free-shipping thresholds prior to commercial launch.)',
        },
      ],
    },
    returns: {
      title: 'Return, Refund & Cancellation Policy',
      subtitle: 'Fair inspection, cancellation, and damaged-item procedures.',
      sections: [
        {
          heading: 'Order Cancellations',
          body: 'Orders in "Pending Confirmation" or "Confirmed" status may be cancelled from your Order Details page or by contacting our studio team before dispatch. When an eligible order is cancelled, reserved inventory is automatically restored.',
        },
        {
          heading: 'Damaged or Incorrect Items',
          body: `Please inspect your package upon arrival. If an item arrives damaged, defective, or incorrect, share a clear photo and contact ${contactEmail} within 7 days of delivery with your order number so we can arrange a replacement or refund.`,
        },
        {
          heading: 'Return Eligibility & Refunds',
          body: 'To keep stationery, books, collectibles, beauty products, and sealed teas hygienic and pristine for every shopper, opened or used consumables, unwrapped books, and beauty items with broken hygiene seals cannot be returned unless defective on arrival. Approved online refunds are issued back to your original payment method. (Owner review note: confirm exact return window days prior to launch.)',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How Projapoti handles your account, shipping, and order information.',
      sections: [
        {
          heading: 'Information We Collect',
          body: 'When you register an account, subscribe to updates, submit a contact inquiry, or place an order, we collect only the details needed to fulfill your request: full name, email address, US phone number, saved shipping addresses, wishlist items, shopping bag items, and order history.',
        },
        {
          heading: 'How Information Is Protected & Stored',
          body: 'Account passwords are hashed using salted cryptographic `scrypt` key derivation and are never stored in plain text. Authenticated sessions use HTTP-only signed session cookies (`projapoti_session`). Order snapshots preserve shipping details at purchase time.',
        },
        {
          heading: 'Payment Data & Third-Party Gateways',
          body: 'Projapoti never collects or stores raw debit/credit card numbers or CVV codes. When online card checkout (Stripe) is enabled, card processing happens on Stripe-hosted checkout pages and is verified server-side.',
        },
        {
          heading: 'Your Choices & Contact',
          body: `Guest bag and wishlist preferences are saved locally in your browser unless you sign in. To request updates or deletion of your account data, contact ${contactEmail}. (Owner review note: review applicable US state privacy / CCPA obligations prior to commercial launch.)`,
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Clear guidelines for browsing, ordering, pricing, and customer accounts.',
      sections: [
        {
          heading: 'Pricing & Product Information',
          body: 'All prices are displayed in US Dollars (USD / $). Final item totals, active promotional discounts, stock availability, and shipping fees are verified on our server before an order is confirmed.',
        },
        {
          heading: 'Orders & Availability',
          body: 'Placing an order submits a purchase request subject to stock verification. In the rare event an item becomes unavailable after submission, our studio team will contact you promptly to arrange a substitution, partial shipment, or full refund.',
        },
        {
          heading: 'Acceptable Account Use',
          body: 'Customers are responsible for maintaining the confidentiality of their login credentials and providing accurate US shipping details. Fraudulent or abusive behavior may lead to account suspension.',
        },
        {
          heading: 'Governing Terms',
          body: 'These terms operate under applicable laws of the District of Columbia and the United States. (Owner review note: insert registered LLC/business entity and sales tax nexus details prior to launch.)',
        },
      ],
    },
  };

  const content = (topic && contentMap[topic]) || contentMap.faqs;

  usePageSeo({
    title: `${content.title} — Projapoti`,
    description: content.subtitle,
    canonicalPath: `/info/${topic || 'faqs'}`,
  });

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: content.title }]} />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> Boutique Guide
          </span>
          <h1 className="page-hero__title">{content.title}</h1>
          <p className="page-hero__desc">{content.subtitle}</p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <div className="info-card-stack">
            {content.sections.map((section) => (
              <article key={section.heading} className="info-article">
                <h2>{section.heading}</h2>
                <p>{section.body}</p>
              </article>
            ))}
            <div className="info-card-stack__cta">
              <Button to="/shop" variant="primary">
                Return to Shop
              </Button>
              <Button to="/contact" variant="outline">
                Contact Customer Support
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
