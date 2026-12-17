import React, { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminAuthApi } from '../services/adminApi';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/Button';
import '../pages/AuthPages.css';

export const AdminResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await adminAuthApi.resetPassword({
        token,
        newPassword,
        confirmNewPassword,
      });
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset administrator password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="auth-page" style={{ minHeight: '100vh' }}>
      <div className="container">
        <div className="auth-card">
          <div className="auth-card__head">
            <BrandLogo variant="horizontal" />
            <h1 className="auth-card__title">Set New Admin Password</h1>
          </div>

          {success ? (
            <div className="auth-form">
              <div className="auth-alert auth-alert--success">
                <CheckCircle2 size={16} />
                <span>{success}</span>
              </div>
              <Button to="/admin/login" variant="primary" fullWidth>
                Log In to Admin Dashboard
              </Button>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="auth-alert auth-alert--error">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}
              <div className="auth-field">
                <label htmlFor="adm-reset-1">New Password</label>
                <input
                  id="adm-reset-1"
                  type="password"
                  className="auth-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="auth-field">
                <label htmlFor="adm-reset-2">Confirm New Password</label>
                <input
                  id="adm-reset-2"
                  type="password"
                  className="auth-input"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" variant="primary" fullWidth disabled={saving}>
                {saving ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          )}

          <p className="auth-card__footer">
            <Link to="/admin/login" className="auth-link">
              Back to Admin Login
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};
