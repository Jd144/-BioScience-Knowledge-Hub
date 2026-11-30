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
    require2FA?: boolean;
    tempToken?: string;
    email?: string;
    error?: string;
    setupPending?: boolean;
    message?: string;
  }>;
  verify2FA: (tempToken: string, code: string) => Promise<{ success: boolean; error?: string }>;
  sendOtp: (tempToken: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  setup: (
    email: string,
    password: string,
    fullName?: string
  ) => Promise<{ success: boolean; error?: string; setupLocked?: boolean }>;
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
      if (!activeToken) {
        applySession(null, null);
        setLoading(false);
        return;
      }

      try {
        const res = await safeFetchJson<AdminUser>('/api/admin/auth/me', {
          headers: {
            Authorization: `Bearer ${activeToken}`,
          },
        });

        if (res.ok && res.data && res.data.id) {
          setAdminUser(res.data);
        } else {
          applySession(null, null);
        }
      } catch {
        applySession(null, null);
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
    require2FA?: boolean;
    tempToken?: string;
    email?: string;
    error?: string;
    setupPending?: boolean;
    message?: string;
  }> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password;

    const res = await safeFetchJson<{
      success?: boolean;
      require2FA?: boolean;
      tempToken?: string;
      email?: string;
      message?: string;
      token?: string;
      user?: AdminUser;
      error?: string;
      setupPending?: boolean;
    }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: cleanEmail, password: cleanPass }),
    });

    if (res.ok && res.data) {
      if (res.data.require2FA && res.data.tempToken) {
        return {
          success: true,
          require2FA: true,
          tempToken: res.data.tempToken,
          email: res.data.email,
          message: res.data.message,
        };
      }

      if (res.data.token && res.data.user) {
        applySession(res.data.token, res.data.user);
        return { success: true };
      }
    }

    return {
      success: false,
      error: res.data?.error || res.error || 'Invalid credentials or authentication service unavailable.',
      setupPending: res.data?.setupPending,
    };
  };

  const sendOtp = async (tempToken: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    const res = await safeFetchJson<{ message?: string; error?: string }>('/api/admin/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ tempToken }),
    });

    if (res.ok && res.data) {
      return { success: true, message: res.data.message };
    }

    return {
      success: false,
      error: res.data?.error || res.error || 'Unable to dispatch OTP.',
    };
  };

  const verify2FA = async (tempToken: string, code: string): Promise<{ success: boolean; error?: string }> => {
    const cleanCode = code.trim();

    const res = await safeFetchJson<{ token?: string; user?: AdminUser; error?: string }>('/api/admin/auth/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ tempToken, code: cleanCode }),
    });

    if (res.ok && res.data && res.data.token && res.data.user) {
      applySession(res.data.token, res.data.user);
      return { success: true };
    }

    return {
      success: false,
      error: res.data?.error || res.error || 'Invalid verification code.',
    };
  };

  const setup = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{ success: boolean; error?: string; setupLocked?: boolean }> => {
    const res = await safeFetchJson<{ token?: string; user?: AdminUser; error?: string; setupLocked?: boolean }>(
      '/api/admin/auth/setup',
      {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          fullName: fullName?.trim() || 'Super Administrator',
        }),
      }
    );

    if (res.ok && res.data && res.data.token && res.data.user) {
      applySession(res.data.token, res.data.user);
      return { success: true, setupLocked: true };
    }

    return {
      success: false,
      error: res.data?.error || res.error || 'Administrator setup could not be completed.',
      setupLocked: Boolean(res.data?.setupLocked || res.status === 403 || res.status === 409),
    };
  };

  const logout = async () => {
    try {
      if (token) {
        await safeFetchJson('/api/admin/auth/logout', {
          method: 'POST',
        });
      }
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
        verify2FA,
        sendOtp,
        setup,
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
