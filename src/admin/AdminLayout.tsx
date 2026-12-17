import React, { useState } from 'react';
import {
  BarChart3,
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { BrandLogo } from '../components/BrandLogo';
import './Admin.css';

export type AdminSectionKey =
  | 'overview'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'promotions'
  | 'delivery'
  | 'analytics'
  | 'settings';

export const ADMIN_NAV_ITEMS: {
  key: AdminSectionKey;
  label: string;
  permission?: string;
  icon: React.ReactNode;
}[] = [
  { key: 'overview', label: 'Overview', icon: <LayoutDashboard size={17} /> },
  { key: 'products', label: 'Products', permission: 'products', icon: <ShoppingBag size={17} /> },
  { key: 'categories', label: 'Categories', permission: 'categories', icon: <FolderTree size={17} /> },
  { key: 'inventory', label: 'Inventory', permission: 'inventory', icon: <Boxes size={17} /> },
  { key: 'orders', label: 'Orders', permission: 'orders', icon: <Package size={17} /> },
  { key: 'customers', label: 'Customers', permission: 'customers', icon: <Users size={17} /> },
  {
    key: 'promotions',
    label: 'Promotions & Homepage',
    permission: 'promotions',
    icon: <Megaphone size={17} />,
  },
  { key: 'delivery', label: 'Delivery Settings', permission: 'delivery', icon: <Truck size={17} /> },
  {
    key: 'analytics',
    label: 'Reports & Analytics',
    permission: 'analytics',
    icon: <BarChart3 size={17} />,
  },
  { key: 'settings', label: 'Admin Settings', icon: <Settings size={17} /> },
];

interface AdminLayoutProps {
  activeSection: AdminSectionKey;
  onSelectSection: (key: AdminSectionKey) => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeSection,
  onSelectSection,
  children,
}) => {
  const { admin, hasPermission, logout } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );
  const currentItem = visibleItems.find((i) => i.key === activeSection) ?? visibleItems[0];

  const renderSidebarBody = (onPick?: () => void) => (
    <>
      <div className="admin-sidebar__brand">
        <BrandLogo variant="horizontal" tone="dark" />
        <span className="admin-sidebar__badge">Admin Workspace</span>
      </div>

      <nav className="admin-nav-list" aria-label="Admin sections">
        {visibleItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`admin-nav-btn ${activeSection === item.key ? 'is-active' : ''}`}
            onClick={() => {
              onSelectSection(item.key);
              onPick?.();
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="admin-sidebar__footer">
        <Link to="/" className="admin-store-link" target="_blank" rel="noreferrer">
          <span>View Storefront</span>
          <ExternalLink size={13} />
        </Link>
        <button
          type="button"
          className="admin-nav-btn"
          onClick={() => void logout()}
          style={{ color: '#f3b7c4' }}
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">{renderSidebarBody()}</aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button
              type="button"
              className="admin-topbar__menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="admin-topbar__title">{currentItem?.label || 'Dashboard'}</h1>
          </div>

          <div className="admin-topbar__user">
            <span className="admin-role-pill">
              {admin?.role === 'super_admin' ? 'Owner / Super Admin' : 'Staff'}
            </span>
            <strong>{admin?.fullName}</strong>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>

      {drawerOpen && (
        <div
          className="admin-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <aside className="admin-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
              >
                <X size={16} />
              </button>
            </div>
            {renderSidebarBody(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}
    </div>
  );
};
