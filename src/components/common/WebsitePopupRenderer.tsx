/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BioScience Hub - Public Website Popup & Announcement Renderer
 * Renders active popups configured by Super Admin or AI Deadline Monitor,
 * strictly enforcing section/field route scoping and Home page isolation.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { X, ExternalLink, Clock, Calendar } from 'lucide-react';

import { useTheme } from '../../context/ThemeContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';

interface PopupButton {
  id: string;
  label: string;
  url: string;
  color: string;
  style: 'solid' | 'outline' | 'ghost';
  openInNewTab: boolean;
  enabled: boolean;
}

interface WebsitePopup {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  bgColor: string;
  textColor: string;
  position: 'center_modal' | 'toast_bottom_right' | 'toast_bottom_left' | 'top_banner' | 'bottom_banner';
  size: 'small' | 'medium' | 'large' | 'full';
  borderRadius: 'none' | 'rounded-lg' | 'rounded-xl' | 'rounded-2xl';
  startDateTime?: string;
  expiryDateTime?: string;
  displayDuration: number;
  frequency: 'once_per_session' | 'once_per_visitor' | 'every_page';
  enabled: boolean;
  showCancelButton: boolean;
  cancelButtonText?: string;
  buttons: PopupButton[];
  targetRoutes?: string[];
  excludeHome?: boolean;
  fieldCategory?: string;
  deadlineDate?: string;
  sourceEntityKey?: string;
  isAiDeadlineAlert?: boolean;
}

function isSafeClientUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function doesPopupMatchRoute(popup: WebsitePopup, pathname: string): boolean {
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  // Strict Home Page Isolation for deadline alerts or home-excluded popups
  if ((popup.excludeHome || popup.isAiDeadlineAlert) && normalizedPath === '/') {
    return false;
  }

  // If field/section routes are specified, only render on matching section routes
  if (Array.isArray(popup.targetRoutes) && popup.targetRoutes.length > 0) {
    return popup.targetRoutes.some((routePrefix) => {
      const cleanRoute = routePrefix === '/' ? '/' : routePrefix.replace(/\/+$/, '');
      if (cleanRoute === '/') return normalizedPath === '/';
      return normalizedPath === cleanRoute || normalizedPath.startsWith(`${cleanRoute}/`);
    });
  }

  return true;
}

function formatDeadlineDisplay(isoDate?: string): string {
  if (!isoDate) return '';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export const WebsitePopupRenderer: React.FC = () => {
  const location = useLocation();
  const { effectiveTheme } = useTheme();
  const [activePopup, setActivePopup] = useState<WebsitePopup | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  useEffect(() => {
    let isMounted = true;
    const currentPath = location.pathname || '/';

    // Immediately hide any previously visible popup when route changes until evaluated for new route
    setIsVisible(false);
    setActivePopup(null);
    setRemainingSeconds(null);

    async function evaluatePopupsForRoute() {
      try {
        const res = await safeFetchJson<WebsitePopup[]>(
          `/api/popups/active?route=${encodeURIComponent(currentPath)}`
        );
        let popups: WebsitePopup[] = [];

        // Check tombstone of deleted IDs
        let deletedIds = new Set<string>();
        if (typeof window !== 'undefined') {
          try {
            const delRaw = localStorage.getItem('bsh_deleted_popups');
            if (delRaw) {
              const arr = JSON.parse(delRaw);
              if (Array.isArray(arr)) deletedIds = new Set(arr);
            }
          } catch {}
        }

        if (res.ok && Array.isArray(res.data)) {
          popups = res.data.filter((p) => !deletedIds.has(p.id));
        } else if (typeof window !== 'undefined') {
          // Offline fallback only if server request failed
          const cached = localStorage.getItem('bsh_admin_popups_cache');
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              if (Array.isArray(parsed)) {
                const now = new Date();
                popups = parsed.filter((p) => {
                  if (!p.enabled || deletedIds.has(p.id)) return false;
                  if (p.startDateTime && now < new Date(p.startDateTime)) return false;
                  if (p.expiryDateTime && now > new Date(p.expiryDateTime)) return false;
                  return true;
                });
              }
            } catch {}
          }
        }

        if (!isMounted || !popups || popups.length === 0) return;

        // Enforce strict client-side route & Home-exclusion filter
        const routeMatching = popups
          .filter((p) => doesPopupMatchRoute(p, currentPath))
          .sort(
            (a, b) => Number(Boolean(b.isAiDeadlineAlert)) - Number(Boolean(a.isAiDeadlineAlert))
          );

        for (const popup of routeMatching) {
          const sessionKey = `bsh_popup_session_${popup.id}`;
          const visitorKey = `bsh_popup_visitor_${popup.id}`;

          if (popup.frequency === 'once_per_session' && sessionStorage.getItem(sessionKey)) {
            continue;
          }
          if (popup.frequency === 'once_per_visitor' && localStorage.getItem(visitorKey)) {
            continue;
          }

          if (!isMounted) return;

          setActivePopup(popup);
          setIsVisible(true);

          if (popup.frequency === 'once_per_session') {
            sessionStorage.setItem(sessionKey, 'true');
          } else if (popup.frequency === 'once_per_visitor') {
            localStorage.setItem(visitorKey, 'true');
          }

          if (popup.displayDuration > 0) {
            setRemainingSeconds(popup.displayDuration);
          }
          break;
        }
      } catch {
        // silent fail for public stability
      }
    }

    evaluatePopupsForRoute();

    return () => {
      isMounted = false;
    };
  }, [location.pathname]);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    setActivePopup(null);
  }, []);

  // Escape key listener to close modal
  useEffect(() => {
    if (!isVisible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVisible, handleClose]);

  // Automatic countdown timer
  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds <= 0 || !isVisible) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          handleClose();
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingSeconds, isVisible, handleClose]);

  if (!isVisible || !activePopup) return null;

  // Double-guard render check against Home page
  if (!doesPopupMatchRoute(activePopup, location.pathname || '/')) return null;

  // Size mapping
  const sizeClasses =
    {
      small: 'max-w-sm',
      medium: 'max-w-lg',
      large: 'max-w-2xl',
      full: 'max-w-4xl w-full',
    }[activePopup.size] || 'max-w-lg';

  // Border radius mapping
  const radiusClass =
    {
      none: 'rounded-none',
      'rounded-lg': 'rounded-lg',
      'rounded-xl': 'rounded-xl',
      'rounded-2xl': 'rounded-2xl',
    }[activePopup.borderRadius] || 'rounded-2xl';

  const isModal = activePopup.position === 'center_modal';
  const isTopBanner = activePopup.position === 'top_banner';
  const isBottomBanner = activePopup.position === 'bottom_banner';
  const isToastRight = activePopup.position === 'toast_bottom_right';
  const isToastLeft = activePopup.position === 'toast_bottom_left';

  let containerWrapper = '';
  if (isModal) {
    containerWrapper =
      'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200';
  } else if (isTopBanner) {
    containerWrapper =
      'fixed top-0 left-0 right-0 z-50 p-2 sm:p-3 animate-in slide-in-from-top duration-300';
  } else if (isBottomBanner) {
    containerWrapper =
      'fixed bottom-0 left-0 right-0 z-50 p-2 sm:p-3 animate-in slide-in-from-bottom duration-300';
  } else if (isToastRight) {
    containerWrapper =
      'fixed bottom-5 right-5 z-50 max-w-md w-full p-2 animate-in slide-in-from-bottom-5 duration-300';
  } else if (isToastLeft) {
    containerWrapper =
      'fixed bottom-5 left-5 z-50 max-w-md w-full p-2 animate-in slide-in-from-bottom-5 duration-300';
  }

  const rawBg = (activePopup.bgColor || '').trim().toLowerCase();
  const rawFg = (activePopup.textColor || '').trim().toLowerCase();
  const isDefaultLightPopup = !rawBg || rawBg === '#ffffff' || rawBg === '#fff' || rawBg === '#f8fafc';
  const isDefaultDarkText = !rawFg || rawFg === '#0f172a' || rawFg === '#1e293b' || rawFg === '#000000' || rawFg === '#000';
  const useDarkAdaptedSurface = effectiveTheme === 'dark' && isDefaultLightPopup;
  const resolvedBg = useDarkAdaptedSurface ? '#0f172a' : (activePopup.bgColor || '#ffffff');
  const resolvedFg = useDarkAdaptedSurface && isDefaultDarkText ? '#f1f5f9' : (activePopup.textColor || '#0f172a');
  const isDarkSurface =
    useDarkAdaptedSurface ||
    ['#0f172a', '#020617', '#1e293b', '#111827', '#000000', '#000'].includes(rawBg);

  return (
    <div
      className={containerWrapper}
      onClick={(e) => {
        if (isModal && e.target === e.currentTarget) {
          handleClose();
        }
      }}
      role="region"
      aria-label={activePopup.isAiDeadlineAlert ? 'Field Deadline Reminder' : 'Website Announcement'}
    >
      <div
        className={`w-full ${sizeClasses} ${radiusClass} shadow-2xl border ${
          activePopup.isAiDeadlineAlert
            ? 'border-amber-400/50'
            : isDarkSurface
            ? 'border-slate-700/80'
            : 'border-slate-200/60'
        } relative overflow-hidden transition-all`}
        style={{
          backgroundColor: resolvedBg,
          color: resolvedFg,
        }}
      >
        {/* Auto-close Progress Bar */}
        {remainingSeconds !== null && (
          <div className={`absolute top-0 left-0 right-0 h-1 ${isDarkSurface ? 'bg-white/10' : 'bg-black/10'}`}>
            <div
              className="h-full bg-cyan-500 transition-all ease-linear"
              style={{
                width: `${(remainingSeconds / (activePopup.displayDuration || 1)) * 100}%`,
              }}
            />
          </div>
        )}

        {/* Close (×) Button */}
        <button
          onClick={handleClose}
          className={`absolute top-3 right-3 p-1.5 rounded-full transition-colors z-10 cursor-pointer ${
            isDarkSurface ? 'hover:bg-white/10' : 'hover:bg-black/10'
          }`}
          style={{ color: resolvedFg }}
          aria-label="Close Announcement"
          title="Close (Esc)"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Optional Banner Image */}
        {activePopup.imageUrl && isSafeClientUrl(activePopup.imageUrl) && (
          <div
            className={`w-full max-h-48 overflow-hidden border-b ${
              isDarkSurface ? 'bg-slate-800 border-white/10' : 'bg-slate-100 border-black/5'
            }`}
          >
            <img
              src={activePopup.imageUrl}
              alt={activePopup.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-3">
          {/* Field-Scoped Deadline Alert Header Strip */}
          {activePopup.isAiDeadlineAlert && (
            <div className="flex flex-wrap items-center gap-2 pr-6">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[10px] font-mono font-bold uppercase tracking-wider ${
                  isDarkSurface
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                    : 'bg-amber-500/15 text-amber-800 border-amber-400/50'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>{activePopup.fieldCategory || 'Field'} Deadline Alert</span>
              </span>
              {activePopup.deadlineDate && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono opacity-80">
                  <Calendar className="w-3 h-3" />
                  <span>Closes {formatDeadlineDisplay(activePopup.deadlineDate)}</span>
                </span>
              )}
            </div>
          )}

          {/* Title */}
          <div className="flex items-start justify-between gap-4 pr-6">
            <h3 className="text-base sm:text-lg font-bold leading-snug">{activePopup.title}</h3>
            {remainingSeconds !== null && (
              <span className="text-[10px] opacity-60 font-mono shrink-0">
                Auto-closes in {remainingSeconds}s
              </span>
            )}
          </div>

          {/* Message */}
          <div className="text-xs sm:text-sm leading-relaxed opacity-90 whitespace-pre-line">
            {activePopup.message}
          </div>

          {/* CTA Buttons & Cancel */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            {activePopup.buttons &&
              activePopup.buttons
                .filter((btn) => btn.enabled && isSafeClientUrl(btn.url))
                .map((btn) => {
                  const isExternal = btn.url.startsWith('http://') || btn.url.startsWith('https://');
                  return (
                    <a
                      key={btn.id}
                      href={btn.url}
                      target={btn.openInNewTab ? '_blank' : '_self'}
                      rel={btn.openInNewTab ? 'noopener noreferrer' : undefined}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs hover:opacity-90 active:scale-95"
                      style={{
                        backgroundColor:
                          btn.style === 'solid' ? btn.color || '#0284c7' : 'transparent',
                        color: btn.style === 'solid' ? '#ffffff' : btn.color || '#0284c7',
                        border:
                          btn.style !== 'solid'
                            ? `1.5px solid ${btn.color || '#0284c7'}`
                            : 'none',
                      }}
                    >
                      <span>{btn.label}</span>
                      {isExternal && <ExternalLink className="w-3 h-3 opacity-80" />}
                    </a>
                  );
                })}

            {activePopup.showCancelButton && (
              <button
                type="button"
                onClick={handleClose}
                className={`px-3 py-2 rounded-xl text-xs font-semibold opacity-75 hover:opacity-100 transition-colors cursor-pointer ${
                  isDarkSurface ? 'hover:bg-white/10' : 'hover:bg-black/5'
                }`}
                style={{ color: resolvedFg }}
              >
                {activePopup.cancelButtonText || 'Dismiss'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
