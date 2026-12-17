import React, { useState } from 'react';
import { CheckCircle2, Clock, Facebook, Instagram, Mail, MapPin, MessageCircle } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { ButterflyMark } from '../components/BrandLogo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import './Pages.css';

interface FormValues {
  name: string;
  email: string;
  subject: string;
  message: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

export const ContactPage: React.FC = () => {
  const [values, setValues] = useState<FormValues>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedData, setSubmittedData] = useState<FormValues | null>(null);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!values.name.trim()) next.name = 'Please enter your name.';
    if (!values.email.trim()) {
      next.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      next.email = 'Please provide a valid email address.';
    }
    if (!values.subject.trim()) next.subject = 'Please add a short subject.';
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
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setSubmittedData(values);
    setValues({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact Us' }]} />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> We&apos;d Love to Hear From You
          </span>
          <h1 className="page-hero__title">Contact Projapoti</h1>
          <p className="page-hero__desc">
            Questions about stationery restocks, gift wrapping, or upcoming collections? Reach out
            anytime — contact placeholders below can be updated in{' '}
            <code>src/config/site.ts</code>.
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
                Connect with our Dhaka boutique team through your preferred channel.
              </p>

              <div className="contact-cards">
                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <Mail size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">Business Email (Placeholder)</span>
                    <p className="contact-info-card__value">{SITE_CONFIG.contact.email}</p>
                  </div>
                </div>

                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <MessageCircle size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">WhatsApp (Placeholder)</span>
                    <p className="contact-info-card__value">{SITE_CONFIG.contact.whatsapp}</p>
                  </div>
                </div>

                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <Facebook size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">Facebook Page</span>
                    <a
                      href={SITE_CONFIG.social.facebook.url}
                      target="_blank"
                      rel="noreferrer"
                      className="contact-info-card__link"
                    >
                      {SITE_CONFIG.social.facebook.handle}
                    </a>
                  </div>
                </div>

                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <Instagram size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">Instagram</span>
                    <a
                      href={SITE_CONFIG.social.instagram.url}
                      target="_blank"
                      rel="noreferrer"
                      className="contact-info-card__link"
                    >
                      {SITE_CONFIG.social.instagram.handle}
                    </a>
                  </div>
                </div>

                <div className="contact-info-card">
                  <span className="contact-info-card__icon">
                    <MapPin size={18} />
                  </span>
                  <div>
                    <span className="contact-info-card__label">Location &amp; Hours</span>
                    <p className="contact-info-card__value">{SITE_CONFIG.contact.city}</p>
                    <p className="contact-info-card__sub">
                      <Clock size={12} aria-hidden="true" /> {SITE_CONFIG.contact.studioHours}
                    </p>
                  </div>
                </div>
              </div>
            </aside>

            {/* Contact Form */}
            <div className="contact-form-card">
              <h2>Send a Note</h2>
              <p className="contact-form-card__sub">
                Fill out the form below to test frontend validation. No backend delivery service is
                connected yet in Milestone 1.
              </p>

              {submittedData ? (
                <div className="contact-success" role="status" aria-live="polite">
                  <CheckCircle2 size={28} className="contact-success__icon" aria-hidden="true" />
                  <h3>Form Validated (Preview Only)</h3>
                  <p>
                    Thank you, <strong>{submittedData.name}</strong>! Your message on &ldquo;
                    {submittedData.subject}&rdquo; passed frontend validation.
                  </p>
                  <p className="contact-success__disclaimer">
                    <strong>Important:</strong> No backend email service is connected in Milestone 1,
                    so this message has not been delivered. Please use the email or social channels
                    once live details are added.
                  </p>
                  <Button variant="secondary" onClick={() => setSubmittedData(null)}>
                    Write Another Message
                  </Button>
                </div>
              ) : (
                <form className="contact-form" onSubmit={handleSubmit} noValidate>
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
                      placeholder="Stationery inquiry, gift bundle, or feedback..."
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

                  <Button type="submit" variant="primary" size="lg">
                    Validate &amp; Preview Message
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
