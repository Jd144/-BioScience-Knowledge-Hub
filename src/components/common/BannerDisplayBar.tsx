import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';

export type BannerPlacement = 'above_footer' | 'dashboard_top';
export type BannerSizePreset = 'small' | 'medium' | 'large' | 'custom';

export interface BannerCustomDimensions {
  widthValue: number;
  widthUnit: 'px' | '%';
  heightPx: number;
  maxWidthValue: number;
  maxWidthUnit: 'px' | '%';
  paddingX: number;
  paddingY: number;
  marginY: number;
}

export interface BannerDisplayData {
  id?: string;
  placement: BannerPlacement;
  sizePreset: BannerSizePreset;
  customDimensions?: BannerCustomDimensions;
  sponsoredLabel: string;
  bannerText: string;
  buttonText: string;
  destinationUrl: string;
  bgColor?: string;
  textColor?: string;
  imageUrl?: string;
}

function isSafeExternalUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeImageUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return isSafeExternalUrl(trimmed);
}

function sanitizeColor(hex?: string): string | undefined {
  if (!hex || typeof hex !== 'string') return undefined;
  const t = hex.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t) ? t : undefined;
}

interface BannerDisplayBarProps {
  banner: BannerDisplayData | null | undefined;
  forceMobileStyle?: boolean;
}

export const BannerDisplayBar: React.FC<BannerDisplayBarProps> = ({
  banner,
  forceMobileStyle = false,
}) => {
  const { effectiveTheme, effectiveAdminTheme } = useTheme();
  if (!banner || !isSafeExternalUrl(banner.destinationUrl)) {
    return null;
  }

  const label = (banner.sponsoredLabel || 'Sponsored').trim();
  const text = (banner.bannerText || '').trim();
  const cta = (banner.buttonText || 'Explore').trim();
  const rawBg = sanitizeColor(banner.bgColor);
  const rawFg = sanitizeColor(banner.textColor);
  const isAdminPath =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  const isDark = (isAdminPath ? effectiveAdminTheme : effectiveTheme) === 'dark';
  const isDefaultLightBg = rawBg ? ['#fff', '#ffffff', '#f8fafc', '#f1f5f9'].includes(rawBg.toLowerCase()) : false;
  const isDefaultDarkFg = rawFg ? ['#000', '#000000', '#0f172a', '#1e293b'].includes(rawFg.toLowerCase()) : false;
  // Let default light colors adapt cleanly to dark theme
  const bg = isDark && isDefaultLightBg ? undefined : rawBg;
  const fg = isDark && (!rawBg || isDefaultLightBg) && isDefaultDarkFg ? undefined : rawFg;
  const safeImg = isSafeImageUrl(banner.imageUrl) ? banner.imageUrl!.trim() : '';
  const preset = banner.sizePreset || 'small';
  const custom = banner.customDimensions || {
    widthValue: 100,
    widthUnit: '%',
    heightPx: 44,
    maxWidthValue: 1280,
    maxWidthUnit: 'px',
    paddingX: 14,
    paddingY: 6,
    marginY: 0,
  };

  // Compact default (~40-44px height)
  if (preset === 'small') {
    if (banner.placement === 'above_footer') {
      return (
        <div
          className="w-full max-w-full overflow-hidden border-t border-slate-200 dark:border-slate-800 bg-slate-100/75 dark:bg-slate-900/60 px-3 sm:px-4 py-1.5 box-border"
          style={{
            ...(bg ? { backgroundColor: bg } : {}),
            ...(fg ? { color: fg } : {}),
          }}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 min-h-[28px] max-h-[38px]">
            {safeImg && (
              <img
                src={safeImg}
                alt={label}
                className="w-5 h-5 rounded object-cover shrink-0 border border-slate-300/60"
                loading="lazy"
              />
            )}
            {text && (
              <span
                className={`text-[11px] truncate ${
                  forceMobileStyle ? 'max-w-[140px]' : 'max-w-[160px] sm:max-w-sm'
                } ${fg ? '' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {text}
              </span>
            )}
            <a
              href={banner.destinationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-cyan-500/60 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors leading-none whitespace-nowrap shrink-0"
            >
              <span>
                {label} · {cta}
              </span>
              <ExternalLink className="w-3 h-3 opacity-75" />
            </a>
          </div>
        </div>
      );
    }

    // dashboard_top compact default
    return (
      <div
        className="w-full max-w-full overflow-hidden mb-4 flex items-center justify-between gap-2 px-3 py-1.5 min-h-[38px] max-h-[46px] rounded-lg bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 text-[11px] box-border"
        style={{
          ...(bg ? { backgroundColor: bg } : {}),
          ...(fg ? { color: fg } : {}),
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {safeImg && (
            <img
              src={safeImg}
              alt={label}
              className="w-5 h-5 rounded object-cover shrink-0 border border-slate-300/60"
              loading="lazy"
            />
          )}
          <span
            className={`truncate ${
              fg ? '' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {text || label}
          </span>
        </div>
        <a
          href={banner.destinationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold text-cyan-700 dark:text-cyan-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-cyan-500/60 transition-colors leading-none shrink-0 whitespace-nowrap"
        >
          <span>
            {label} · {cta}
          </span>
          <ExternalLink className="w-3 h-3 opacity-75" />
        </a>
      </div>
    );
  }

  // Medium, Large, and Custom Presets (always viewport-clamped on mobile)
  const isCustom = preset === 'custom';
  const isLarge = preset === 'large';

  const outerWrapperStyle: React.CSSProperties = isCustom
    ? {
        marginTop: `${custom.marginY}px`,
        marginBottom: `${custom.marginY}px`,
      }
    : {};

  const containerStyle: React.CSSProperties = {
    ...(bg ? { backgroundColor: bg } : {}),
    ...(fg ? { color: fg } : {}),
    ...(isCustom
      ? {
          width: `min(100%, ${custom.widthValue}${custom.widthUnit})`,
          maxWidth: `min(100%, ${custom.maxWidthValue}${custom.maxWidthUnit})`,
          minHeight: `${custom.heightPx}px`,
          padding: `${custom.paddingY}px ${custom.paddingX}px`,
        }
      : {}),
  };

  return (
    <div
      className={`w-full max-w-full overflow-hidden box-border ${
        banner.placement === 'above_footer'
          ? 'border-t border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 px-3 sm:px-4 py-2'
          : 'mb-4'
      }`}
      style={outerWrapperStyle}
    >
      <div
        className={`mx-auto max-w-7xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs transition-colors flex flex-wrap items-center justify-between gap-2.5 box-border overflow-hidden ${
          !isCustom
            ? isLarge
              ? 'px-4 sm:px-6 py-4 min-h-[84px]'
              : 'px-3.5 sm:px-5 py-2.5 min-h-[58px]'
            : ''
        }`}
        style={containerStyle}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {safeImg && (
            <img
              src={safeImg}
              alt={label}
              className={`rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700 ${
                isLarge ? 'w-12 h-12' : 'w-8 h-8'
              }`}
              loading="lazy"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-50 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border border-cyan-200/80 dark:border-cyan-800/70 shrink-0">
                {label}
              </span>
              {text && (
                <span
                  className={`font-semibold truncate max-w-full ${
                    isLarge ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
                  } ${fg ? '' : 'text-slate-800 dark:text-slate-100'}`}
                >
                  {text}
                </span>
              )}
            </div>
          </div>
        </div>

        <a
          href={banner.destinationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 font-semibold rounded-lg bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white transition-colors shrink-0 whitespace-nowrap ${
            isLarge ? 'px-4 py-2 text-xs sm:text-sm' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <span>{cta}</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-85" />
        </a>
      </div>
    </div>
  );
};
