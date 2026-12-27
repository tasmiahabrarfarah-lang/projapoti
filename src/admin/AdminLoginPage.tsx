import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { adminAuthApi } from '../services/adminApi';
import { BrandLogo, useBrandIdentity } from '../components/BrandLogo';
import { Button } from '../components/Button';
import '../pages/AuthPages.css';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading, login } = useAdminAuth();
  const { storeName } = useBrandIdentity();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotResult, setForgotResult] = useState<{
    message: string;
    devResetUrl?: string;
  } | null>(null);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your administrator email and password.');
      return;
    }
    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await adminAuthApi.forgotPassword(forgotEmail.trim());
      setForgotResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process reset request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-page" style={{ minHeight: '100vh' }}>
      <div className="container">
        <div className="auth-card">
          <div className="auth-card__head">
            <BrandLogo variant="horizontal" showTagline />
            <span className="admin-role-pill" style={{ marginTop: '0.5rem' }}>
              <Lock size={11} style={{ display: 'inline', marginRight: 4 }} />
              Private Admin Portal
            </span>
            <h1 className="auth-card__title" style={{ marginTop: '0.35rem' }}>
              {forgotMode ? 'Admin Password Recovery' : 'Administrator Sign In'}
            </h1>
            <p className="auth-card__sub">
              Restricted to authorized {storeName} store owners and staff.
            </p>
          </div>

          {error && (
            <div className="auth-alert auth-alert--error" role="alert" style={{ marginBottom: '1rem' }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {forgotMode ? (
            forgotResult ? (
              <div className="auth-form">
                <div className="auth-alert auth-alert--success">
                  <CheckCircle2 size={16} />
                  <span>{forgotResult.message}</span>
                </div>
                {forgotResult.devResetUrl && (
                  <div className="auth-dev-reset-box">
                    <strong>Local Dev Reset Link:</strong>
                    <Link
                      to={forgotResult.devResetUrl.replace(/^https?:\/\/[^/]+/, '')}
                      className="auth-link"
                    >
                      Open Admin Password Reset →
                    </Link>
                  </div>
                )}
                <Button variant="outline" onClick={() => { setForgotMode(false); setForgotResult(null); }}>
                  Return to Admin Login
                </Button>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleForgot} noValidate>
                <div className="auth-field">
                  <label htmlFor="admin-forgot-email">Administrator Email</label>
                  <input
                    id="admin-forgot-email"
                    type="email"
                    className="auth-input"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" variant="primary" fullWidth disabled={isSubmitting}>
                  {isSubmitting ? 'Sending...' : 'Request Reset Link'}
                </Button>
                <Button variant="ghost" fullWidth onClick={() => setForgotMode(false)}>
                  Back to Sign In
                </Button>
              </form>
            )
          ) : (
            <form className="auth-form" onSubmit={handleLogin} noValidate>
              <div className="auth-field">
                <label htmlFor="admin-email">Email Address</label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="auth-input"
                  placeholder="owner@projapoti.com"
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="admin-pw">Password</label>
                <div className="auth-input-wrap">
                  <input
                    id="admin-pw"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="auth-input auth-input--with-toggle"
                    required
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="auth-row-between">
                <span style={{ color: 'var(--color-slate-400)' }}>No public admin registration</span>
                <button
                  type="button"
                  className="auth-link"
                  style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer' }}
                  onClick={() => setForgotMode(true)}
                >
                  Forgot password?
                </button>
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth disabled={isSubmitting}>
                {isSubmitting ? 'Signing In...' : 'Sign In to Dashboard'}
              </Button>
            </form>
          )}

          <p className="auth-card__footer">
            <Link to="/" className="auth-link">
              ← Return to {storeName} Storefront
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};
