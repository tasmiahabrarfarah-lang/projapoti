import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { adminAuthApi, AdminUser } from '../services/adminApi';

interface AdminAuthContextValue {
  admin: AdminUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (permissionKey: string) => boolean;
  login: (email: string, password: string) => Promise<AdminUser>;
  logout: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshAdmin = useCallback(async () => {
    try {
      const res = await adminAuthApi.me();
      setAdmin(res.admin);
    } catch {
      setAdmin(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAdmin();
  }, [refreshAdmin]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await adminAuthApi.login({ email, password });
    setAdmin(res.admin);
    return res.admin;
  }, []);

  const logout = useCallback(async () => {
    await adminAuthApi.logout();
    setAdmin(null);
  }, []);

  const hasPermission = useCallback(
    (permissionKey: string) => {
      if (!admin || admin.status !== 'active') return false;
      if (admin.role === 'super_admin') return true;
      return admin.permissions.includes(permissionKey);
    },
    [admin]
  );

  const value = useMemo(
    () => ({
      admin,
      isLoading,
      isAuthenticated: Boolean(admin),
      hasPermission,
      login,
      logout,
      refreshAdmin,
    }),
    [admin, isLoading, hasPermission, login, logout, refreshAdmin]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
