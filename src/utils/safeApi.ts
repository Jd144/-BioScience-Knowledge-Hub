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

let inMemoryAdminToken: string | null = null;

// Purge legacy persisted admin credential artifacts from browser storage
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('bioscience_admin_session_token');
    window.localStorage.removeItem('bioscience_admin_cached_user');
    window.localStorage.removeItem('bioscience_admin_custom_pass');
    window.sessionStorage.removeItem('bioscience_temp_token');
    window.sessionStorage.removeItem('bioscience_active_otp');
  } catch {
    // Ignore storage access errors in restricted frames
  }
}

export function setInMemoryAdminToken(token: string | null): void {
  inMemoryAdminToken = token && token.trim() ? token.trim() : null;
}

export function getInMemoryAdminToken(): string | null {
  return inMemoryAdminToken;
}

export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const headers = new Headers(options?.headers || {});

  // Automatically attach Admin Token from JS memory if not specified
  if (!headers.has('Authorization') && inMemoryAdminToken) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }

  // Default to application/json for non-GET if body is a string
  if (options?.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, {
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
