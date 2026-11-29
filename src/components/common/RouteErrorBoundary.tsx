import React from 'react';
import { RefreshCw, Home, AlertTriangle } from 'lucide-react';

interface RouteErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isRecoveringReload: boolean;
}

function isVersionOrChunkMismatchError(message: string): boolean {
  return /dynamically imported module|Importing a module script failed|Loading chunk|Unable to preload CSS|Invalid hook call|Cannot read properties of null \(reading 'use(Context|State|Effect|Ref|Memo|Callback|Reducer|LayoutEffect|Id)?'\)/i.test(
    message
  );
}

export class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  RouteErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isRecoveringReload: false,
    };
  }

  static getDerivedStateFromError(error: unknown): RouteErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Unable to load this section.';
    return {
      hasError: true,
      errorMessage: message,
      isRecoveringReload: false,
    };
  }

  componentDidCatch(error: unknown) {
    const message = error instanceof Error ? error.message : String(error || '');
    console.error('[RouteErrorBoundary] Route load failure:', error);

    if (typeof window !== 'undefined' && isVersionOrChunkMismatchError(message)) {
      try {
        const storageKey = 'bsh_route_recovery_reload_ts';
        const prevTs = sessionStorage.getItem(storageKey);
        const now = Date.now();
        if (!prevTs || now - Number(prevTs) > 15000) {
          sessionStorage.setItem(storageKey, String(now));
          this.setState({ isRecoveringReload: true });
          window.location.reload();
        }
      } catch {
        // Fallback to manual reload button below
      }
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.state.isRecoveringReload) {
        return (
          <div className="min-h-[55vh] flex flex-col items-center justify-center p-8 font-serif">
            <div className="w-9 h-9 border-3 border-cyan-500/30 border-t-cyan-600 rounded-full animate-spin mb-3" />
            <span className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold">
              Syncing latest BioScience Hub version...
            </span>
          </div>
        );
      }

      const isModuleMismatch = isVersionOrChunkMismatchError(this.state.errorMessage);

      return (
        <div className="min-h-[55vh] flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center shadow-sm space-y-4">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isModuleMismatch ? 'Page Update Available' : 'Unable to Load Page'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {isModuleMismatch
                  ? 'A newer version of this page was loaded or the session updated. Please reload to continue cleanly.'
                  : 'An unexpected error occurred while rendering this section.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload Page</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '', isRecoveringReload: false });
                  window.location.assign('/');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Go Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
