import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  safeFetchJson,
  setInMemoryAdminToken,
  getInMemoryAdminToken,
} from '../utils/safeApi.ts';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'superadmin' | 'editor' | 'reviewer' | 'viewer';
  lastLoginAt?: string;
}

interface AdminAuthContextType {
  adminUser: AdminUser | null;
  token: string | null;
  loading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{
    success: boolean;
    error?: string;
    message?: string;
  }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (roles: ('superadmin' | 'editor' | 'reviewer' | 'viewer')[]) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [token, setTokenState] = useState<string | null>(() => getInMemoryAdminToken());
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((nextToken: string | null, nextUser: AdminUser | null) => {
    setInMemoryAdminToken(nextToken);
    setTokenState(nextToken);
    setAdminUser(nextUser);
  }, []);

  const fetchCurrentUser = useCallback(
    async (activeToken: string | null) => {
      const requestInit: RequestInit = activeToken
        ? { headers: { Authorization: `Bearer ${activeToken}` } }
        : {};

      try {
        let res = await safeFetchJson<AdminUser>('/api/admin/auth/me', requestInit);

        // Retry once on transient network or 5xx error when a session token is present
        if (!res.ok && activeToken && (res.status === 0 || res.status >= 500)) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          res = await safeFetchJson<AdminUser>('/api/admin/auth/me', requestInit);
        }

        if (res.ok && res.data && res.data.id) {
          setAdminUser(res.data);
        } else if (res.status === 401 || res.status === 403 || !activeToken) {
          applySession(null, null);
        }
      } catch {
        if (!activeToken) {
          applySession(null, null);
        }
      } finally {
        setLoading(false);
      }
    },
    [applySession]
  );

  useEffect(() => {
    fetchCurrentUser(token);
  }, [fetchCurrentUser, token]);

  const login = async (
    email: string,
    password: string
  ): Promise<{
    success: boolean;
    error?: string;
    message?: string;
  }> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password;

    const res = await safeFetchJson<{
      success?: boolean;
      message?: string;
      token?: string;
      user?: AdminUser;
      error?: string;
    }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail, password: cleanPass }),
    });

    if (res.ok && res.data && res.data.token && res.data.user) {
      applySession(res.data.token, res.data.user);
      return { success: true };
    }

    return {
      success: false,
      error: res.data?.error || res.error || 'Invalid credentials or authentication service unavailable.',
    };
  };

  const logout = async () => {
    try {
      await safeFetchJson('/api/admin/auth/logout', {
        method: 'POST',
      });
    } catch {
      // Proceed with local token clearance regardless of network errors
    } finally {
      applySession(null, null);
    }
  };

  const refreshUser = async () => {
    await fetchCurrentUser(token);
  };

  const hasRole = (roles: ('superadmin' | 'editor' | 'reviewer' | 'viewer')[]) => {
    if (!adminUser) return false;
    return roles.includes(adminUser.role);
  };

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        token,
        loading,
        login,
        logout,
        refreshUser,
        hasRole,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
};
