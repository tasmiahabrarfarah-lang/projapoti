import React from 'react';
import { useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import { ButterflyMark } from '../components/BrandLogo';
import './Pages.css';

const INFO_CONTENT: Record<
  string,
  { title: string; subtitle: string; sections: { heading: string; body: string }[] }
> = {
  faqs: {
    title: 'Frequently Asked Questions',
    subtitle: 'Helpful placeholder answers for Milestone 1 storefront preview.',
    sections: [
      {
        heading: 'When will online ordering go live?',
        body: 'This Milestone 1 release focuses on the visual identity, catalog browsing, and responsive storefront experience. Cart persistence and checkout will arrive in upcoming milestones.',
      },
      {
        heading: 'Do you deliver across Bangladesh?',
        body: 'Yes! Once order fulfillment is connected, Projapoti plans to offer delivery inside Dhaka and nationwide across Bangladesh.',
      },
      {
        heading: 'Are gift wrapping options available?',
        body: 'Thoughtful ribbon-tied packaging and gift boxes are a core part of our boutique experience.',
      },
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    subtitle: 'Draft policy template ready for final delivery rates and timelines.',
    sections: [
      {
        heading: 'Dhaka & Nationwide Delivery (Template)',
        body: 'Insert final courier partners, inside-Dhaka delivery timeframes, outside-Dhaka delivery timeframes, and shipping fee schedules here before launch.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    subtitle: 'Draft policy template for customer reassurance.',
    sections: [
      {
        heading: 'Care & Inspection Guarantee (Template)',
        body: 'Specify eligibility windows, unboxing guidelines for damaged or incorrect items, and refund/exchange procedures prior to live checkout.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Draft privacy policy placeholder.',
    sections: [
      {
        heading: 'Data Handling Notice',
        body: 'In Milestone 1, no customer accounts, payment data, or form submissions are stored or transmitted to a backend server. Update this section with your legal privacy policy prior to launch.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Draft terms of service placeholder.',
    sections: [
      {
        heading: 'Storefront Terms',
        body: 'All product names, prices in BDT (৳), and availability shown in Milestone 1 are sample preview entries. Replace with finalized commercial terms before going live.',
      },
    ],
  },
};

export const InfoPage: React.FC = () => {
  const { topic } = useParams<{ topic: string }>();
  const content = (topic && INFO_CONTENT[topic]) || INFO_CONTENT.faqs;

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
                Contact Us
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
