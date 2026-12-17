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
      : 'Inside Dhaka and nationwide Outside Dhaka delivery charges are calculated at checkout.';

  const contentMap: Record<
    string,
    { title: string; subtitle: string; sections: PolicySection[] }
  > = {
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle: 'Answers about shopping, delivery across Bangladesh, payments, and your account.',
      sections: [
        {
          heading: 'How can I place an order?',
          body: 'You can shop either as a guest or by signing into a Projapoti customer account. Add items with your chosen variation to your shopping bag, proceed to Checkout, pick your Bangladesh delivery zone, and select Cash on Delivery or an enabled online payment method.',
        },
        {
          heading: 'Do you deliver across Bangladesh?',
          body: `Yes! We deliver inside Dhaka and nationwide across Bangladesh. Active delivery rates currently configured: ${zoneSummary}`,
        },
        {
          heading: 'What payment methods are accepted?',
          body: 'Cash on Delivery (COD) is active for verified orders across supported delivery zones. Online payment methods such as bKash and card banking gateways (SSLCommerz) appear at checkout once official merchant gateway credentials are activated.',
        },
        {
          heading: 'How do I check stock or track an existing order?',
          body: 'Every product card and detail page displays real-time stock status ("In Stock", "Almost Gone", or "Out of Stock"). Signed-in customers can track order status updates anytime in My Account -> Order History, and guest shoppers receive a private confirmation link immediately after checkout.',
        },
      ],
    },
    shipping: {
      title: 'Shipping & Delivery Policy',
      subtitle: 'Transparent delivery coverage across Dhaka and all divisions of Bangladesh.',
      sections: [
        {
          heading: 'Active Delivery Zones & Charges (BDT)',
          body: `Delivery charges are calculated on our server at checkout based on your selected delivery area. Currently active zones: ${zoneSummary}`,
        },
        {
          heading: 'Dispatch & Delivery Estimates',
          body: 'Orders are reviewed and packed with protective wrapping at our Dhaka studio. Typical delivery timeframes shown beside each delivery zone are estimates rather than fixed guarantees; holidays, weather, or regional courier schedules may affect transit times.',
        },
        {
          heading: 'Address Accuracy & Order Confirmation',
          body: 'Please provide an accurate Bangladesh mobile number (`01XXXXXXXXX`), division, district, area/thana, and street address so our delivery partner can reach you cleanly. (Owner review note: finalize exact courier partners and free-shipping thresholds before commercial launch.)',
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
          body: `Please inspect your parcel carefully upon delivery. If an item arrives damaged, defective, or incorrect, record a short unboxing photo/video and contact ${contactEmail} within 48 hours of delivery with your order number so we can arrange an exchange or refund.`,
        },
        {
          heading: 'Return Eligibility & Refunds',
          body: 'To keep stationery, books, collectibles, beauty products, and sealed teas hygienic and crisp for every shopper, opened or used consumables, unwrapped books, and beauty items with broken hygiene seals cannot be returned unless defective on arrival. Approved online refunds are processed back through the original payment channel or store credit as agreed with the store owner. (Owner review note: confirm exact return window days prior to launch.)',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How Projapoti handles your account, delivery, and order information.',
      sections: [
        {
          heading: 'Information We Collect',
          body: 'When you register an account, subscribe to updates, submit a contact inquiry, or place an order, we collect only the details needed to fulfill your request: full name, email address, Bangladesh phone number, saved delivery addresses, wishlist items, shopping bag items, and order history.',
        },
        {
          heading: 'How Information Is Protected & Stored',
          body: 'Account passwords are hashed using salted cryptographic `scrypt` key derivation and are never stored in plain text. Authenticated sessions use HTTP-only signed session cookies (`projapoti_session`). Order snapshots preserve delivery details at purchase time.',
        },
        {
          heading: 'Payment Data & Third-Party Gateways',
          body: 'Projapoti never collects or stores raw debit/credit card numbers, CVV codes, or mobile banking PINs. Any online card or bKash payment is handled on the official provider checkout portal and verified server-side via official transaction validation APIs.',
        },
        {
          heading: 'Your Choices & Contact',
          body: `Guest bag and wishlist preferences are saved locally in your browser unless you sign in. To request updates or deletion of your account data, contact ${contactEmail}. (Owner review note: have legal counsel review compliance with Bangladesh Digital Commerce / consumer regulations prior to commercial launch.)`,
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Clear guidelines for browsing, ordering, pricing, and customer accounts.',
      sections: [
        {
          heading: 'Pricing & Product Information',
          body: 'All prices are displayed in Bangladeshi Taka (BDT / ৳). Final item totals, active promotional discounts, stock availability, and delivery fees are verified on our server before an order is confirmed.',
        },
        {
          heading: 'Orders & Availability',
          body: 'Placing an order submits a purchase request subject to stock verification. In the rare event an item becomes unavailable after submission, our studio team will contact you promptly to arrange a substitution, partial shipment, or full cancellation.',
        },
        {
          heading: 'Acceptable Account Use',
          body: 'Customers are responsible for maintaining the confidentiality of their login credentials and providing truthful delivery contact information. Abusive, fraudulent, or repeated uncollected Cash on Delivery behavior may lead to account suspension.',
        },
        {
          heading: 'Governing Terms',
          body: 'These terms operate under applicable consumer and e-commerce regulations of Bangladesh. (Owner review note: insert registered business trade license / TIN details and legal jurisdiction prior to launch.)',
        },
      ],
    },
  };

  const content = (topic && contentMap[topic]) || contentMap.faqs;

  usePageSeo({
    title: `${content.title} — Projapoti (প্রজাপতি)`,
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
