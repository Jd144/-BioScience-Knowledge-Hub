/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * BioScience Hub - Safe API Utility
 * Resilient JSON fetcher with in-memory admin session token handling.
 */

export interface ApiResponse<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

const ADMIN_SESSION_STORAGE_KEY = 'bsh_admin_session_token';
let inMemoryAdminToken: string | null = null;

// Purge legacy persisted admin credential artifacts from browser storage
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('bioscience_admin_session_token');
    window.localStorage.removeItem('bioscience_admin_cached_user');
    window.localStorage.removeItem('bioscience_admin_custom_pass');
    window.sessionStorage.removeItem('bioscience_temp_token');
    window.sessionStorage.removeItem('bioscience_active_otp');

    const storedSessionToken = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (storedSessionToken && storedSessionToken.trim()) {
      inMemoryAdminToken = storedSessionToken.trim();
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
}

export function setInMemoryAdminToken(token: string | null): void {
  const clean = token && token.trim() ? token.trim() : null;
  inMemoryAdminToken = clean;
  if (typeof window !== 'undefined') {
    try {
      if (clean) {
        window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, clean);
      } else {
        window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors in restricted frames
    }
  }
}

export function getInMemoryAdminToken(): string | null {
  if (!inMemoryAdminToken && typeof window !== 'undefined') {
    try {
      const stored = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
      if (stored && stored.trim()) {
        inMemoryAdminToken = stored.trim();
      }
    } catch {
      // Ignore storage access errors in restricted frames
    }
  }
  return inMemoryAdminToken;
}

export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const headers = new Headers(options?.headers || {});
  const activeToken = getInMemoryAdminToken();

  // Automatically attach Admin Token from JS memory / sessionStorage if not specified
  if (!headers.has('Authorization') && activeToken) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  // Default to application/json for non-GET if body is a string
  if (options?.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, {
      credentials: options?.credentials ?? 'same-origin',
      ...options,
      headers,
    });

    const text = await res.text();
    let data: any = null;

    if (text && text.trim()) {
      try {
        data = JSON.parse(text);
      } catch {
        // Text is not JSON (e.g. "A server error occurred" or HTML page)
        const cleanMessage = text.replace(/<[^>]+>/g, '').trim().substring(0, 200);
        return {
          ok: false,
          status: res.status,
          data: null,
          error: cleanMessage || `Server responded with status ${res.status}`,
        };
      }
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data,
        error: data?.error || data?.message || `Request failed with status ${res.status}`,
      };
    }

    return {
      ok: true,
      status: res.status,
      data,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err?.message || 'Network communication error',
    };
  }
}
