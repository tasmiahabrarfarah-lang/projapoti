import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { checkoutApi, DeliveryZone } from '../services/api';
import { formatPrice } from '../utils/format';
import { usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import { ButterflyMark } from '../components/BrandLogo';
import {
  BloomingFlower,
  SparklePoint,
  TwinklingSparkles,
} from '../components/whimsy';
import './Pages.css';

const INFO_HERO_SPARKLES: SparklePoint[] = [
  { top: '22%', right: '11%', size: 12, duration: 4.8, delay: -0.9, desktopOnly: true },
  { bottom: '20%', right: '5%', size: 10, duration: 5.7, delay: -2.9, alt: true, desktopOnly: true },
];

interface PolicySection {
  heading: string;
  body: string;
}

export const InfoPage: React.FC = () => {
  const { topic } = useParams<{ topic: string }>();
  const { storefront } = useCatalog();
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const { business, support, shipping, returns, paymentsTax } = resolveStorefrontInfo(storefront);

  useEffect(() => {
    checkoutApi
      .getConfig()
      .then((res) => setZones(res.deliveryZones || []))
      .catch(() => setZones([]));
  }, []);

  const contactEmail = displayOrPlaceholder(support.email || business.contactEmail);
  const address = displayOrPlaceholder(business.businessAddress, 'Cambridge, Massachusetts, USA');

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
      : 'Active delivery options and charges are calculated at checkout.';

  const contentMap: Record<
    string,
    { title: string; subtitle: string; sections: PolicySection[] }
  > = {
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle: `Answers about shopping with ${business.storeName}, order processing in ${address}, and customer support.`,
      sections: [
        {
          heading: 'Where are orders processed?',
          body: `Customer orders are processed from ${address}. ${business.localPickupAvailable ? 'Local pickup is available when selected.' : 'Local pickup availability: [Confirm].'}`,
        },
        {
          heading: 'Where do you ship and what are the fees?',
          body: `Destinations: ${displayOrPlaceholder(shipping.destinations)}. Carriers: ${displayOrPlaceholder(shipping.carriersAndTiers)}. Fees: ${displayOrPlaceholder(shipping.shippingFeesSummary, zoneSummary)}`,
        },
        {
          heading: 'What payment methods are accepted?',
          body: displayOrPlaceholder(
            paymentsTax.paymentMethodsNote,
            'Available payment methods appear dynamically at checkout based on active merchant configuration.'
          ),
        },
        {
          heading: 'How can I contact customer support?',
          body: `Email: ${contactEmail}.${support.expectedResponseTime ? ` Expected response: ${support.expectedResponseTime}.` : ''}${support.additionalChannels ? ` Channels: ${support.additionalChannels}.` : ''}`,
        },
      ],
    },
    shipping: {
      title: 'Shipping & Delivery Policy',
      subtitle: `Order processing from ${address} and US shipping information.`,
      sections: [
        {
          heading: 'Order Processing Origin',
          body: `Orders are processed from ${address}. Processing time: ${displayOrPlaceholder(shipping.processingTime)}.`,
        },
        {
          heading: 'Destinations, Carriers & Tracking',
          body: `Shipping destinations: ${displayOrPlaceholder(shipping.destinations)}. Available carriers & service tiers: ${displayOrPlaceholder(shipping.carriersAndTiers)}. Tracking: ${displayOrPlaceholder(shipping.trackingInfo)}.`,
        },
        {
          heading: 'Estimated Delivery & Shipping Fees',
          body: `Estimated delivery window: ${displayOrPlaceholder(shipping.estimatedDeliveryWindow)}. Shipping fees: ${displayOrPlaceholder(shipping.shippingFeesSummary, zoneSummary)}. Free-shipping eligibility: ${displayOrPlaceholder(shipping.freeShippingThreshold)}.`,
        },
        {
          heading: 'Configured Checkout Delivery Zones (Operational)',
          body: zoneSummary,
        },
      ],
    },
    returns: {
      title: 'Return, Refund & Cancellation Policy',
      subtitle: 'Transparent return eligibility, damaged-item reporting, and refund information.',
      sections: [
        {
          heading: 'Return Window & Eligibility',
          body: `Return window: ${displayOrPlaceholder(returns.returnWindow)}. Conditions: ${displayOrPlaceholder(returns.eligibleConditions)}.`,
        },
        {
          heading: 'Return Shipping & Restocking Fees',
          body: `Return shipping responsibility: ${displayOrPlaceholder(returns.returnShippingResponsibility)}. Restocking fees: ${displayOrPlaceholder(returns.restockingFee)}.`,
        },
        {
          heading: 'Damaged or Incorrect Items',
          body: displayOrPlaceholder(
            returns.damagedItemProcedure,
            `Please contact ${contactEmail} with your order number and clear photos if an item arrives damaged or incorrect.`
          ),
        },
        {
          heading: 'Refund Processing',
          body: displayOrPlaceholder(returns.refundProcessingInfo),
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: `How ${business.storeName} handles customer account and order information.`,
      sections: [
        {
          heading: 'Information We Collect',
          body: 'When you create an account, subscribe to updates, submit an inquiry, or place an order, we collect only the details needed to fulfill your request (name, email, phone, shipping address, wishlist/cart, and order history).',
        },
        {
          heading: 'Security & Payment Protection',
          body: 'Account passwords are stored as salted cryptographic hashes and sessions use HTTP-only signed cookies. Card numbers and CVV codes are never stored on our servers.',
        },
        {
          heading: 'Contact for Privacy Requests',
          body: `To request updates or deletion of your account information, contact ${contactEmail}.`,
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      subtitle: 'Clear guidelines for browsing, ordering, pricing, and customer accounts.',
      sections: [
        {
          heading: 'Pricing & Taxes',
          body: `All prices are displayed in US Dollars (USD / $). ${displayOrPlaceholder(paymentsTax.taxPolicyNote, 'Applicable sales tax policy will be confirmed before launch.')}`,
        },
        {
          heading: 'Orders & Availability',
          body: 'Placing an order submits a purchase request subject to server-side inventory verification. Product country of origin is displayed only where verified.',
        },
        {
          heading: 'Business Location',
          body: `${business.storeName} operates from ${address}.`,
        },
      ],
    },
  };

  const content = (topic && contentMap[topic]) || contentMap.faqs;

  usePageSeo({
    title: `${content.title} — ${business.storeName}`,
    description: content.subtitle,
    canonicalPath: `/info/${topic || 'faqs'}`,
  });

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <TwinklingSparkles points={INFO_HERO_SPARKLES} />
        <div className="page-hero__whimsy-accent whimsy-desktop-only">
          <BloomingFlower size={28} palette="lavender" delay={-1.8} />
        </div>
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
