import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Facebook, Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { useCatalog } from '../context/CatalogContext';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { communityApi } from '../services/api';
import { usePageSeo } from '../utils/seo';
import { ButterflyMark } from '../components/BrandLogo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import {
  emitSparkleBurst,
  FloatingButterfly,
  getElementCenter,
  SparklePoint,
  TwinklingSparkles,
} from '../components/whimsy';
import './Pages.css';

const CONTACT_HERO_SPARKLES: SparklePoint[] = [
  { top: '20%', right: '11%', size: 13, duration: 4.5, delay: -1.1, desktopOnly: true },
  { bottom: '20%', right: '5%', size: 11, duration: 5.4, delay: -3.1, alt: true, desktopOnly: true },
];

interface FormValues {
  name: string;
  email: string;
  subject: string;
  message: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

export const ContactPage: React.FC = () => {
  const { storefront } = useCatalog();
  const { business, support, social } = resolveStorefrontInfo(storefront);

  const contactEmail = displayOrPlaceholder(support.email || business.contactEmail);
  const isEmailReal = contactEmail.includes('@');
  const contactPhone = (support.phone || business.contactPhone || '').trim();
  const contactCity = displayOrPlaceholder(business.businessAddress, 'Cambridge, Massachusetts, USA');
  const studioHours = (business.studioHours || '').trim();
  const responseTime = (support.expectedResponseTime || '').trim();
  const channels = (support.additionalChannels || '').trim();
  const fbUrl = (social.facebookUrl || '').trim();
  const fbHandle = (social.facebookHandle || SITE_CONFIG.social.facebook.handle).trim();
  const igUrl = (social.instagramUrl || '').trim();
  const igHandle = (social.instagramHandle || SITE_CONFIG.social.instagram.handle).trim();
  const tiktokUrl = (social.tiktokUrl || '').trim();
  const tiktokHandle = (social.tiktokHandle || 'TikTok').trim();
  const pinterestUrl = (social.pinterestUrl || '').trim();
  const pinterestHandle = (social.pinterestHandle || 'Pinterest').trim();

  usePageSeo({
    title: `Contact Us — ${business.storeName}`,
    description: `Get in touch with ${business.storeName} in ${contactCity} for stationery inquiries, gift bundles, and order support.`,
    canonicalPath: '/contact',
  });

  const [values, setValues] = useState<FormValues>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{
    name: string;
    subject: string;
    message: string;
  } | null>(null);
  const successIconRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!submittedData) return;
    const raf = window.requestAnimationFrame(() => {
      const origin = getElementCenter(successIconRef.current);
      if (origin) emitSparkleBurst({ origin, count: 6 });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [submittedData]);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (values.name.trim().length < 2) next.name = 'Please enter your name.';
    if (!values.email.trim()) {
      next.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      next.email = 'Please provide a valid email address.';
    }
    if (values.subject.trim().length < 2) next.subject = 'Please add a short subject.';
    if (values.message.trim().length < 10) {
      next.message = 'Please write a message of at least 10 characters.';
    }
    return next;
  };

  const handleChange = (field: keyof FormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await communityApi.submitContactMessage(values);
      setSubmittedData({
        name: res.name,
        subject: res.subject,
        message: res.message,
      });
      setValues({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit your inquiry right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <TwinklingSparkles points={CONTACT_HERO_SPARKLES} />
        <div className="page-hero__whimsy-accent whimsy-desktop-only">
          <FloatingButterfly
            size={28}
            palette="sky"
            mode="perched"
            duration={5.4}
            wingDuration={3.1}
            tilt={-8}
            interactive
            ariaLabel="Tap to flutter the butterfly"
          />
        </div>
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact Us' }]} />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> We&apos;d Love to Hear From You
          </span>
          <h1 className="page-hero__title">Contact {business.storeName}</h1>
          <p className="page-hero__desc">
            Questions about stationery, gift bundles, or an order? Reach out to our {contactCity} team.
            {responseTime ? ` Expected response: ${responseTime}.` : ''}
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <div className="contact-layout">
            {/* Contact Info Cards */}
            <aside className="contact-info-panel">
              <h2>Direct Channels</h2>
              <p className="contact-info-panel__intro">
                Connect with our {contactCity} boutique team through your preferred channel.
              </p>

              <div className="contact-cards">
                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <Mail size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">Customer Care Email</span>
                    {isEmailReal ? (
                      <a href={`mailto:${contactEmail}`} className="contact-info-card__link">
                        {contactEmail}
                      </a>
                    ) : (
                      <p className="contact-info-card__value">{contactEmail}</p>
                    )}
                    {responseTime && <p className="contact-info-card__sub">Response: {responseTime}</p>}
                  </div>
                </div>

                {(contactPhone || channels) && (
                  <div className="contact-info-card">
                    <span className="contact-info-card__icon">
                      <MessageCircle size={18} />
                    </span>
                    <div>
                      <span className="contact-info-card__label">Phone &amp; Support Channels</span>
                      {contactPhone && <p className="contact-info-card__value">{contactPhone}</p>}
                      {channels && <p className="contact-info-card__sub">{channels}</p>}
                    </div>
                  </div>
                )}

                {fbUrl && (
                  <div className="contact-info-card">
                    <span className="contact-info-card__icon">
                      <Facebook size={18} />
                    </span>
                    <div>
                      <span className="contact-info-card__label">Facebook Page</span>
                      <a
                        href={fbUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="contact-info-card__link"
                      >
                        {fbHandle}
                      </a>
                    </div>
                  </div>
                )}

                {igUrl && (
                  <div className="contact-info-card">
                    <span className="contact-info-card__icon">
                      <Instagram size={18} />
                    </span>
                    <div>
                      <span className="contact-info-card__label">Instagram</span>
                      <a
                        href={igUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="contact-info-card__link"
                      >
                        {igHandle}
                      </a>
                    </div>
                  </div>
                )}

                {tiktokUrl && (
                  <div className="contact-info-card">
                    <span className="contact-info-card__icon">
                      <MessageCircle size={18} />
                    </span>
                    <div>
                      <span className="contact-info-card__label">TikTok</span>
                      <a
                        href={tiktokUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="contact-info-card__link"
                      >
                        {tiktokHandle}
                      </a>
                    </div>
                  </div>
                )}

                {pinterestUrl && (
                  <div className="contact-info-card">
                    <span className="contact-info-card__icon">
                      <MessageCircle size={18} />
                    </span>
                    <div>
                      <span className="contact-info-card__label">Pinterest</span>
                      <a
                        href={pinterestUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="contact-info-card__link"
                      >
                        {pinterestHandle}
                      </a>
                    </div>
                  </div>
                )}

                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <MapPin size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">Location &amp; Hours</span>
                    <p className="contact-info-card__value">{contactCity}</p>
                    {studioHours && (
                      <p className="contact-info-card__sub">
                        <Clock size={12} aria-hidden="true" /> {studioHours}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </aside>

            {/* Contact Form */}
            <div className="contact-form-card">
              <h2>Send a Note</h2>
              <p className="contact-form-card__sub">
                Leave your message below and our team will follow up via email.
              </p>

              {submittedData ? (
                <div className="contact-success" role="status" aria-live="polite">
                  <div ref={successIconRef} style={{ display: 'inline-flex' }}>
                    <CheckCircle2 size={28} className="contact-success__icon" aria-hidden="true" />
                  </div>
                  <h3>Message Received</h3>
                  <p>
                    Thank you, <strong>{submittedData.name}</strong>! Your note regarding &ldquo;
                    {submittedData.subject}&rdquo; has been saved.
                  </p>
                  <p className="contact-success__disclaimer">{submittedData.message}</p>
                  <Button variant="secondary" onClick={() => setSubmittedData(null)}>
                    Write Another Message
                  </Button>
                </div>
              ) : (
                <form className="contact-form" onSubmit={handleSubmit} noValidate>
                  {submitError && (
                    <p className="contact-error" role="alert">
                      {submitError}
                    </p>
                  )}

                  <div className="contact-form__row">
                    <div className="contact-field">
                      <label htmlFor="contact-name">Your Name</label>
                      <input
                        id="contact-name"
                        type="text"
                        value={values.name}
                        onChange={(e) => handleChange('name', e.target.value)}
                        placeholder="e.g., Ayesha Rahman"
                        className={errors.name ? 'has-error' : ''}
                        aria-invalid={Boolean(errors.name)}
                      />
                      {errors.name && <span className="contact-error">{errors.name}</span>}
                    </div>

                    <div className="contact-field">
                      <label htmlFor="contact-email">Email Address</label>
                      <input
                        id="contact-email"
                        type="email"
                        value={values.email}
                        onChange={(e) => handleChange('email', e.target.value)}
                        placeholder="you@example.com"
                        className={errors.email ? 'has-error' : ''}
                        aria-invalid={Boolean(errors.email)}
                      />
                      {errors.email && <span className="contact-error">{errors.email}</span>}
                    </div>
                  </div>

                  <div className="contact-field">
                    <label htmlFor="contact-subject">Subject</label>
                    <input
                      id="contact-subject"
                      type="text"
                      value={values.subject}
                      onChange={(e) => handleChange('subject', e.target.value)}
                      placeholder="Stationery inquiry, gift bundle, or order question..."
                      className={errors.subject ? 'has-error' : ''}
                      aria-invalid={Boolean(errors.subject)}
                    />
                    {errors.subject && <span className="contact-error">{errors.subject}</span>}
                  </div>

                  <div className="contact-field">
                    <label htmlFor="contact-message">Message</label>
                    <textarea
                      id="contact-message"
                      rows={5}
                      value={values.message}
                      onChange={(e) => handleChange('message', e.target.value)}
                      placeholder="Write your note here..."
                      className={errors.message ? 'has-error' : ''}
                      aria-invalid={Boolean(errors.message)}
                    />
                    {errors.message && <span className="contact-error">{errors.message}</span>}
                  </div>

                  <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                    {submitting ? 'Sending Message...' : 'Send Message'}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
