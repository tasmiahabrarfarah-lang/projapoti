import React, { useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { communityApi } from '../services/api';
import { Button } from './Button';
import './NewsletterForm.css';

export const NewsletterForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ email: string; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!trimmed) {
      setError('Please enter your email address.');
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(trimmed)) {
      setError('Please enter a valid email address (e.g., name@example.com).');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await communityApi.subscribeNewsletter(trimmed);
      setResult({ email: res.email, message: res.message });
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscription right now.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="newsletter-success" role="status" aria-live="polite">
        <CheckCircle2 size={22} className="newsletter-success__icon" aria-hidden="true" />
        <div>
          <p className="newsletter-success__title">
            Thank you for joining, <strong>{result.email}</strong>!
          </p>
          <p className="newsletter-success__note">{result.message}</p>
          <button
            type="button"
            className="newsletter-success__reset"
            onClick={() => setResult(null)}
          >
            Subscribe another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="newsletter-form" onSubmit={handleSubmit} noValidate>
      <div className="newsletter-form__row">
        <div className="newsletter-form__field">
          <Mail size={18} className="newsletter-form__icon" aria-hidden="true" />
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Enter your email address..."
            className={`newsletter-form__input ${error ? 'has-error' : ''}`}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'newsletter-error' : 'newsletter-hint'}
          />
        </div>
        <Button type="submit" variant="primary" size="lg" disabled={submitting}>
          {submitting ? 'Subscribing...' : 'Subscribe'}
        </Button>
      </div>
      {error ? (
        <p id="newsletter-error" className="newsletter-form__error" role="alert">
          {error}
        </p>
      ) : (
        <p id="newsletter-hint" className="newsletter-form__hint">
          Receive gentle updates on new stationery arrivals, restocks, and curated collections.
        </p>
      )}
    </form>
  );
};
