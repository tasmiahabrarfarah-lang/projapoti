import React, { useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { Button } from './Button';
import './NewsletterForm.css';

export const NewsletterForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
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
    setSubmittedEmail(trimmed);
    setEmail('');
  };

  if (submittedEmail) {
    return (
      <div className="newsletter-success" role="status" aria-live="polite">
        <CheckCircle2 size={22} className="newsletter-success__icon" aria-hidden="true" />
        <div>
          <p className="newsletter-success__title">
            Thank you for joining the preview list, <strong>{submittedEmail}</strong>!
          </p>
          <p className="newsletter-success__note">
            Preview interaction only: no backend mailing list is connected in Milestone 1, so your email has not been stored on a server.
          </p>
          <button
            type="button"
            className="newsletter-success__reset"
            onClick={() => setSubmittedEmail(null)}
          >
            Try another email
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
        <Button type="submit" variant="primary" size="lg">
          Subscribe
        </Button>
      </div>
      {error ? (
        <p id="newsletter-error" className="newsletter-form__error" role="alert">
          {error}
        </p>
      ) : (
        <p id="newsletter-hint" className="newsletter-form__hint">
          Frontend validation preview — mailing list storage will be connected in a future milestone.
        </p>
      )}
    </form>
  );
};
