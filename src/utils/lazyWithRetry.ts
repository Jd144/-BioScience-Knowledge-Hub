/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Resilient React.lazy wrapper that retries transient dynamic module fetch failures
 * (e.g., during dev server restarts or stale deployment chunk hashes) and performs a
 * guarded single-page reload if retries fail.
 */

import { lazy, ComponentType } from 'react';

function isDynamicImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\d]+ failed|Unable to preload CSS/i.test(
    msg
  );
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  moduleKey: string
) {
  return lazy(async () => {
    const retryDelaysMs = [350, 900];
    let lastError: unknown;

    for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          try {
            sessionStorage.removeItem(`bsh_chunk_reload_${moduleKey}`);
          } catch {
            // ignore storage errors
          }
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === retryDelaysMs.length) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
      }
    }

    if (typeof window !== 'undefined' && isDynamicImportError(lastError)) {
      try {
        const storageKey = `bsh_chunk_reload_${moduleKey}`;
        const prevTs = sessionStorage.getItem(storageKey);
        const now = Date.now();
        if (!prevTs || now - Number(prevTs) > 15000) {
          sessionStorage.setItem(storageKey, String(now));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // fall through to ErrorBoundary
      }
    }

    throw lastError;
  });
}
