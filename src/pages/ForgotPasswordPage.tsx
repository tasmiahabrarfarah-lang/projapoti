import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import { authApi } from '../services/api';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import './AuthPages.css';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{
    emailDelivered: boolean;
    smtpConfigured: boolean;
    message: string;
    devResetUrl?: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter your registered email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="container">
        <div className="auth-card">
          <div className="auth-card__head">
            <ButterflyMark size={40} />
            <h1 className="auth-card__title">Recover Account Access</h1>
            <p className="auth-card__sub">
              Enter your registered email address to receive a secure password reset link.
            </p>
          </div>

          {result ? (
            <div className="auth-form">
              <div
                className={`auth-alert ${
                  result.emailDelivered ? 'auth-alert--success' : 'auth-alert--info'
                }`}
                role="status"
              >
                {result.emailDelivered ? (
                  <CheckCircle2 size={18} aria-hidden="true" />
                ) : (
                  <Info size={18} aria-hidden="true" />
                )}
                <span>{result.message}</span>
              </div>

              {!result.smtpConfigured && (
                <div className="auth-dev-reset-box">
                  <strong>External SMTP Setup Required for Live Emails:</strong>
                  <span>
                    Configure your server&apos;s SMTP mail host and credentials in <code>.env</code>{' '}
                    (see <code>.env.example</code>) to deliver real password reset emails.
                  </span>
                  {result.devResetUrl && (
                    <>
                      <span>Local development reset link generated for testing:</span>
                      <Link
                        to={result.devResetUrl.replace(/^https?:\/\/[^/]+/, '')}
                        className="auth-link"
                      >
                        Open Password Reset Link →
                      </Link>
                    </>
                  )}
                </div>
              )}

              <Button variant="outline" onClick={() => setResult(null)}>
                Try Another Email
              </Button>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="auth-alert auth-alert--error" role="alert">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="forgot-email">Registered Email Address</label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="auth-input"
                  required
                />
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth disabled={isSubmitting}>
                {isSubmitting ? 'Requesting Reset Link...' : 'Send Reset Link'}
              </Button>
            </form>
          )}

          <p className="auth-card__footer">
            Remembered your password?{' '}
            <Link to="/login" className="auth-link">
              Return to Log In
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};
