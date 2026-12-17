import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AdminLayout, AdminSectionKey } from './AdminLayout';
import '../pages/AuthPages.css';
import './Admin.css';
import { AdminOverviewSection } from './sections/AdminOverviewSection';
import { AdminProductsSection } from './sections/AdminProductsSection';
import { AdminCategoriesSection } from './sections/AdminCategoriesSection';
import { AdminInventorySection } from './sections/AdminInventorySection';
import { AdminOrdersSection } from './sections/AdminOrdersSection';
import { AdminCustomersSection } from './sections/AdminCustomersSection';
import { AdminPromotionsSection } from './sections/AdminPromotionsSection';
import { AdminDeliverySection } from './sections/AdminDeliverySection';
import { AdminReportsSection } from './sections/AdminReportsSection';
import { AdminSettingsSection } from './sections/AdminSettingsSection';

const SECTION_PERMISSIONS: Partial<Record<AdminSectionKey, string>> = {
  products: 'products',
  categories: 'categories',
  inventory: 'inventory',
  orders: 'orders',
  customers: 'customers',
  promotions: 'promotions',
  delivery: 'delivery',
  analytics: 'analytics',
};

export const AdminDashboardPage: React.FC = () => {
  const { admin, isLoading, isAuthenticated, hasPermission } = useAdminAuth();
  const [activeSection, setActiveSection] = useState<AdminSectionKey>('overview');

  if (isLoading) {
    return (
      <div className="auth-page" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div className="auth-card" style={{ maxWidth: '420px', textAlign: 'center' }}>
          <p className="text-sm text-muted">Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !admin) {
    return <Navigate to="/admin/login" replace />;
  }

  const requiredPerm = SECTION_PERMISSIONS[activeSection];
  const isAllowed = !requiredPerm || hasPermission(requiredPerm);

  const renderSection = () => {
    if (!isAllowed) {
      return (
        <div className="admin-card">
          <h2>Access Restricted</h2>
          <p className="text-sm text-muted">
            Your administrator role does not include permission for this section. Contact the Super Admin if you need access.
          </p>
        </div>
      );
    }

    switch (activeSection) {
      case 'overview':
        return <AdminOverviewSection onNavigateSection={setActiveSection} />;
      case 'products':
        return <AdminProductsSection />;
      case 'categories':
        return <AdminCategoriesSection />;
      case 'inventory':
        return <AdminInventorySection />;
      case 'orders':
        return <AdminOrdersSection />;
      case 'customers':
        return <AdminCustomersSection />;
      case 'promotions':
        return <AdminPromotionsSection />;
      case 'delivery':
        return <AdminDeliverySection />;
      case 'analytics':
        return <AdminReportsSection />;
      case 'settings':
        return <AdminSettingsSection />;
      default:
        return <AdminOverviewSection onNavigateSection={setActiveSection} />;
    }
  };

  return (
    <AdminLayout activeSection={activeSection} onSelectSection={setActiveSection}>
      {renderSection()}
    </AdminLayout>
  );
};
