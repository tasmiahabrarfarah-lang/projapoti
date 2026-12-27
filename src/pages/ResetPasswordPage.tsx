import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../services/api';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import { Button } from '../components/Button';
import './AuthPages.css';

export const ResetPasswordPage: React.FC = () => {
  const { storeName } = useBrandIdentity();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('Reset token is missing from this link. Please request a new password reset.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('New password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.resetPassword({
        token,
        newPassword,
        confirmNewPassword,
      });
      setSuccessMessage(res.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'This reset link may be invalid or expired. Please request a new one.'
      );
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
            <h1 className="auth-card__title">Create a New Password</h1>
            <p className="auth-card__sub">
              Choose a fresh password for your {storeName} account.
            </p>
          </div>

          {successMessage ? (
            <div className="auth-form">
              <div className="auth-alert auth-alert--success" role="status">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
              <Button to="/login" variant="primary" size="lg" fullWidth>
                Log In With New Password
              </Button>
            </div>
          ) : !token ? (
            <div className="auth-form">
              <div className="auth-alert auth-alert--error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>
                  Invalid or incomplete password reset link. Please request a fresh reset link.
                </span>
              </div>
              <Button to="/forgot-password" variant="primary" fullWidth>
                Request New Reset Link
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
                <label htmlFor="reset-new-pw">New Password</label>
                <div className="auth-input-wrap">
                  <input
                    id="reset-new-pw"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters with letters & numbers"
                    className="auth-input auth-input--with-toggle"
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                  >
                    {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="reset-confirm-pw">Confirm New Password</label>
                <div className="auth-input-wrap">
                  <input
                    id="reset-confirm-pw"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="auth-input auth-input--with-toggle"
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth disabled={isSubmitting}>
                {isSubmitting ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>
          )}

          <p className="auth-card__footer">
            <Link to="/login" className="auth-link">
              Back to Log In
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};
