/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BioScience Hub — Admin Banner Management
 * Persistent backend-driven configuration for Above Footer & Authenticated Dashboard banners
 * with size presets, custom responsive dimensions, and Live Desktop + Mobile Preview.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Megaphone,
  Plus,
  Trash2,
  Edit,
  CheckCircle2,
  XCircle,
  Monitor,
  Smartphone,
  Star,
  ExternalLink,
  Image as ImageIcon,
  Palette,
  Sliders,
  RefreshCw,
  X,
  AlertCircle,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';
import {
  BannerDisplayBar,
  BannerPlacement,
  BannerSizePreset,
  BannerCustomDimensions,
} from '../../components/common/BannerDisplayBar.tsx';

export interface AdminBannerItem {
  id: string;
  name: string;
  placement: BannerPlacement;
  enabled: boolean;
  isPrimary: boolean;
  sizePreset: BannerSizePreset;
  customDimensions: BannerCustomDimensions;
  sponsoredLabel: string;
  bannerText: string;
  buttonText: string;
  destinationUrl: string;
  bgColor?: string;
  textColor?: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

interface MediaOption {
  id: string;
  originalName: string;
  url: string;
  mimeType: string;
}

const DEFAULT_CUSTOM_DIMENSIONS: BannerCustomDimensions = {
  widthValue: 100,
  widthUnit: '%',
  heightPx: 44,
  maxWidthValue: 1280,
  maxWidthUnit: 'px',
  paddingX: 14,
  paddingY: 6,
  marginY: 0,
};

function createEmptyForm(placement: BannerPlacement = 'above_footer'): Omit<AdminBannerItem, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    name: placement === 'above_footer' ? 'Footer Promotional Banner' : 'Dashboard Promotional Banner',
    placement,
    enabled: true,
    isPrimary: true,
    sizePreset: 'small',
    customDimensions: { ...DEFAULT_CUSTOM_DIMENSIONS },
    sponsoredLabel: 'Sponsored',
    bannerText: placement === 'dashboard_top' ? 'Recommended Resource' : '',
    buttonText: placement === 'above_footer' ? 'Explore' : 'Discover',
    destinationUrl: 'https://asiafilm.org/4/ba7f69bdd74423079a9c771b684fead9',
    bgColor: '',
    textColor: '',
    imageUrl: '',
  };
}

export const AdminBannersPage: React.FC = () => {
  const { token, hasRole } = useAdminAuth();
  const canEdit = hasRole(['superadmin', 'editor']);

  const [banners, setBanners] = useState<AdminBannerItem[]>([]);
  const [activeSummary, setActiveSummary] = useState<{ above_footer: string | null; dashboard_top: string | null }>({
    above_footer: null,
    dashboard_top: null,
  });
  const [mediaImages, setMediaImages] = useState<MediaOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterPlacement, setFilterPlacement] = useState<'all' | BannerPlacement>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Omit<AdminBannerItem, 'id' | 'createdAt' | 'updatedAt'>>(
    createEmptyForm('above_footer')
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const authHeaders = useCallback((): Record<string, string> => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  const showNotice = (text: string, type: 'success' | 'error') => {
    setStatusMessage({ text, type });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const fetchBanners = useCallback(async () => {
    setLoading(true);
    const res = await safeFetchJson<{
      banners: AdminBannerItem[];
      activeSummary: { above_footer: string | null; dashboard_top: string | null };
    }>('/api/admin/banners', {
      headers: authHeaders(),
    });

    if (res.ok && res.data) {
      setBanners(Array.isArray(res.data.banners) ? res.data.banners : []);
      if (res.data.activeSummary) {
        setActiveSummary(res.data.activeSummary);
      }
    } else {
      showNotice(res.error || 'Failed to load banners from server.', 'error');
    }
    setLoading(false);
  }, [authHeaders]);

  const fetchMediaImages = useCallback(async () => {
    const res = await safeFetchJson<MediaOption[]>('/api/admin/cms/media', {
      headers: authHeaders(),
    });
    if (res.ok && Array.isArray(res.data)) {
      setMediaImages(res.data.filter((m) => m.mimeType?.startsWith('image/')));
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchBanners();
    fetchMediaImages();
  }, [fetchBanners, fetchMediaImages]);

  const openNewBannerEditor = (placement: BannerPlacement = 'above_footer') => {
    setEditingBannerId(null);
    setFormError(null);
    setFormData(createEmptyForm(placement));
    setEditorOpen(true);
  };

  const openEditBannerEditor = (banner: AdminBannerItem) => {
    setEditingBannerId(banner.id);
    setFormError(null);
    setFormData({
      name: banner.name,
      placement: banner.placement,
      enabled: banner.enabled,
      isPrimary: banner.isPrimary,
      sizePreset: banner.sizePreset,
      customDimensions: {
        ...DEFAULT_CUSTOM_DIMENSIONS,
        ...(banner.customDimensions || {}),
      },
      sponsoredLabel: banner.sponsoredLabel || 'Sponsored',
      bannerText: banner.bannerText || '',
      buttonText: banner.buttonText || 'Explore',
      destinationUrl: banner.destinationUrl || '',
      bgColor: banner.bgColor || '',
      textColor: banner.textColor || '',
      imageUrl: banner.imageUrl || '',
    });
    setEditorOpen(true);
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const urlTrim = formData.destinationUrl.trim();
    if (!urlTrim || !/^https?:\/\//i.test(urlTrim)) {
      setFormError('Please enter a valid HTTP or HTTPS destination URL.');
      return;
    }
    if (!formData.buttonText.trim() && !formData.bannerText.trim()) {
      setFormError('Please enter Banner Text or Button Text.');
      return;
    }

    setSaving(true);
    const endpoint = editingBannerId ? `/api/admin/banners/${editingBannerId}` : '/api/admin/banners';
    const method = editingBannerId ? 'PUT' : 'POST';

    const res = await safeFetchJson<{ success: boolean; banner: AdminBannerItem; error?: string }>(endpoint, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(),
      },
      body: JSON.stringify(formData),
    });

    setSaving(false);

    if (res.ok && res.data?.success) {
      setEditorOpen(false);
      await fetchBanners();
      showNotice(
        editingBannerId ? 'Banner updated & saved to database.' : 'New banner created & saved to database.',
        'success'
      );
    } else {
      setFormError(res.data?.error || res.error || 'Could not save banner configuration.');
    }
  };

  const handleToggleBanner = async (banner: AdminBannerItem) => {
    const res = await safeFetchJson<{ success: boolean; banner: AdminBannerItem }>(
      `/api/admin/banners/${banner.id}/toggle`,
      {
        method: 'POST',
        headers: authHeaders(),
      }
    );
    if (res.ok && res.data?.success) {
      await fetchBanners();
      showNotice(
        `${banner.name} is now ${res.data.banner.enabled ? 'ENABLED' : 'DISABLED'}.`,
        'success'
      );
    } else {
      showNotice(res.error || 'Failed to toggle banner status.', 'error');
    }
  };

  const handleSetActiveBanner = async (banner: AdminBannerItem) => {
    const res = await safeFetchJson<{ success: boolean; banner: AdminBannerItem }>(
      `/api/admin/banners/${banner.id}/set-active`,
      {
        method: 'POST',
        headers: authHeaders(),
      }
    );
    if (res.ok && res.data?.success) {
      await fetchBanners();
      showNotice(
        `"${banner.name}" is now active on ${banner.placement === 'above_footer' ? 'Above Footer' : 'Dashboard Top'}.`,
        'success'
      );
    } else {
      showNotice(res.error || 'Failed to set active banner.', 'error');
    }
  };

  const handleDeleteBanner = async (bannerId: string) => {
    const res = await safeFetchJson<{ success: boolean }>(`/api/admin/banners/${bannerId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setConfirmDeleteId(null);
    if (res.ok && res.data?.success) {
      await fetchBanners();
      showNotice('Banner deleted permanently.', 'success');
    } else {
      showNotice(res.error || 'Failed to delete banner.', 'error');
    }
  };

  const activeFooterBanner = banners.find((b) => b.id === activeSummary.above_footer) || null;
  const activeDashboardBanner = banners.find((b) => b.id === activeSummary.dashboard_top) || null;

  const filteredBanners =
    filterPlacement === 'all' ? banners : banners.filter((b) => b.placement === filterPlacement);

  const formatSizeBadge = (b: AdminBannerItem) => {
    if (b.sizePreset === 'small') return 'Small (~40px)';
    if (b.sizePreset === 'medium') return 'Medium';
    if (b.sizePreset === 'large') return 'Large';
    const d = b.customDimensions || DEFAULT_CUSTOM_DIMENSIONS;
    return `Custom (${d.widthValue}${d.widthUnit} × ${d.heightPx}px)`;
  };

  const updateCustomDim = <K extends keyof BannerCustomDimensions>(key: K, value: BannerCustomDimensions[K]) => {
    setFormData((prev) => ({
      ...prev,
      customDimensions: {
        ...prev.customDimensions,
        [key]: value,
      },
    }));
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-serif">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Banner Management
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Control footer & authenticated dashboard promotional banners, sizes, styling, and live URLs dynamically without redeploying.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={fetchBanners}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => openNewBannerEditor('above_footer')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 text-white shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Banner</span>
            </button>
          )}
        </div>
      </div>

      {/* Status Toast */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Placement Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Placement 1: Above Footer */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-cyan-700 dark:text-cyan-400">
                Placement 1 · Global Site
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Immediately Above Footer
              </h2>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                activeFooterBanner
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {activeFooterBanner ? 'VISIBLE ON SITE' : 'HIDDEN'}
            </span>
          </div>

          {activeFooterBanner ? (
            <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-white truncate">{activeFooterBanner.name}</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {activeFooterBanner.sponsoredLabel} · {activeFooterBanner.buttonText} · {formatSizeBadge(activeFooterBanner)}
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditBannerEditor(activeFooterBanner)}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 shrink-0"
                >
                  Edit
                </button>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 flex items-center justify-between gap-2">
              <span>No active banner enabled for footer placement.</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openNewBannerEditor('above_footer')}
                  className="text-cyan-700 dark:text-cyan-400 font-semibold hover:underline shrink-0"
                >
                  + Add Footer Banner
                </button>
              )}
            </div>
          )}
        </div>

        {/* Placement 2: Authenticated Dashboard Top */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-indigo-700 dark:text-indigo-400">
                Placement 2 · Auth Only
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                Dashboard Top (Below Navbar)
              </h2>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                activeDashboardBanner
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {activeDashboardBanner ? 'VISIBLE ON DASHBOARD' : 'HIDDEN'}
            </span>
          </div>

          {activeDashboardBanner ? (
            <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {activeDashboardBanner.name}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {activeDashboardBanner.sponsoredLabel} · {activeDashboardBanner.buttonText} · {formatSizeBadge(activeDashboardBanner)}
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditBannerEditor(activeDashboardBanner)}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 shrink-0"
                >
                  Edit
                </button>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 flex items-center justify-between gap-2">
              <span>No active banner enabled for authenticated dashboard.</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openNewBannerEditor('dashboard_top')}
                  className="text-cyan-700 dark:text-cyan-400 font-semibold hover:underline shrink-0"
                >
                  + Add Dashboard Banner
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Editor + Live Desktop & Mobile Preview Drawer */}
      {editorOpen && (
        <div className="bg-white dark:bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingBannerId ? 'Edit Banner & Live Preview' : 'Create New Banner & Live Preview'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
              aria-label="Close banner editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveBanner} className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left: Form Controls */}
            <div className="xl:col-span-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Internal Banner Name
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Footer Adsterra Smartlink"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Placement
                  </label>
                  <select
                    value={formData.placement}
                    onChange={(e) =>
                      setFormData({ ...formData, placement: e.target.value as BannerPlacement })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    <option value="above_footer">Global · Immediately Above Footer</option>
                    <option value="dashboard_top">Auth Dashboard · Below Navbar</option>
                  </select>
                </div>
              </div>

              {/* Status Checkboxes */}
              <div className="flex flex-wrap items-center gap-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={formData.enabled}
                    onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                    className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                  />
                  <span>Enable Banner</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={formData.isPrimary}
                    onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
                    className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                  />
                  <span>Set as Active Primary for this Placement</span>
                </label>
              </div>

              {/* Size Controls */}
              <div className="space-y-2.5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  Size Preset (Default: Small ~40–44px)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['small', 'medium', 'large', 'custom'] as BannerSizePreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFormData({ ...formData, sizePreset: preset })}
                      className={`py-2 px-2 rounded-xl border font-bold capitalize transition-all ${
                        formData.sizePreset === preset
                          ? 'bg-slate-900 dark:bg-cyan-600 text-white border-slate-900 dark:border-cyan-500 shadow-xs'
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {/* Custom Size Dimensions Panel */}
                {formData.sizePreset === 'custom' && (
                  <div className="p-3.5 rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-cyan-50/40 dark:bg-cyan-950/20 space-y-3">
                    <div className="text-[11px] font-bold text-cyan-900 dark:text-cyan-300 uppercase tracking-wider">
                      Custom Responsive Dimensions (Viewport-Protected on Mobile)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                          Width
                        </label>
                        <div className="flex">
                          <input
                            type="number"
                            min={formData.customDimensions.widthUnit === '%' ? 20 : 160}
                            max={formData.customDimensions.widthUnit === '%' ? 100 : 1600}
                            value={formData.customDimensions.widthValue}
                            onChange={(e) => updateCustomDim('widthValue', Number(e.target.value) || 100)}
                            className="w-full px-2 py-1.5 rounded-l-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <select
                            value={formData.customDimensions.widthUnit}
                            onChange={(e) => {
                              const unit = e.target.value as 'px' | '%';
                              updateCustomDim('widthUnit', unit);
                              updateCustomDim('widthValue', unit === '%' ? 100 : 720);
                            }}
                            className="px-2 py-1.5 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono"
                          >
                            <option value="%">%</option>
                            <option value="px">px</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                          Height (px)
                        </label>
                        <input
                          type="number"
                          min={28}
                          max={320}
                          value={formData.customDimensions.heightPx}
                          onChange={(e) => updateCustomDim('heightPx', Number(e.target.value) || 44)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                          Max Width
                        </label>
                        <div className="flex">
                          <input
                            type="number"
                            min={formData.customDimensions.maxWidthUnit === '%' ? 20 : 200}
                            max={formData.customDimensions.maxWidthUnit === '%' ? 100 : 1920}
                            value={formData.customDimensions.maxWidthValue}
                            onChange={(e) => updateCustomDim('maxWidthValue', Number(e.target.value) || 1280)}
                            className="w-full px-2 py-1.5 rounded-l-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <select
                            value={formData.customDimensions.maxWidthUnit}
                            onChange={(e) => {
                              const unit = e.target.value as 'px' | '%';
                              updateCustomDim('maxWidthUnit', unit);
                              updateCustomDim('maxWidthValue', unit === '%' ? 100 : 1280);
                            }}
                            className="px-2 py-1.5 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono"
                          >
                            <option value="px">px</option>
                            <option value="%">%</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                          Padding X (px)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={64}
                          value={formData.customDimensions.paddingX}
                          onChange={(e) => updateCustomDim('paddingX', Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                          Padding Y (px)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={48}
                          value={formData.customDimensions.paddingY}
                          onChange={(e) => updateCustomDim('paddingY', Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                          Margin Y (px)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={48}
                          value={formData.customDimensions.marginY}
                          onChange={(e) => updateCustomDim('marginY', Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Content Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Sponsored Label
                  </label>
                  <input
                    type="text"
                    value={formData.sponsoredLabel}
                    onChange={(e) => setFormData({ ...formData, sponsoredLabel: e.target.value })}
                    placeholder="Sponsored"
                    maxLength={32}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Button Text
                  </label>
                  <input
                    type="text"
                    value={formData.buttonText}
                    onChange={(e) => setFormData({ ...formData, buttonText: e.target.value })}
                    placeholder="Explore"
                    maxLength={60}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Banner Text (Optional headline/note)
                </label>
                <input
                  type="text"
                  value={formData.bannerText}
                  onChange={(e) => setFormData({ ...formData, bannerText: e.target.value })}
                  placeholder="Optional concise message (leave blank for ultra-compact pill)"
                  maxLength={220}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Destination URL (Opens in new tab)
                </label>
                <input
                  type="url"
                  value={formData.destinationUrl}
                  onChange={(e) => setFormData({ ...formData, destinationUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  required
                />
              </div>

              {/* Optional Colors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <Palette className="w-3.5 h-3.5" />
                    <span>Background Color (Optional)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#([0-9a-fA-F]{6})$/.test(formData.bgColor || '') ? formData.bgColor : '#f1f5f9'}
                      onChange={(e) => setFormData({ ...formData, bgColor: e.target.value })}
                      className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.bgColor || ''}
                      onChange={(e) => setFormData({ ...formData, bgColor: e.target.value })}
                      placeholder="Theme default or #hex"
                      className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                    {formData.bgColor && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, bgColor: '' })}
                        className="text-[11px] text-slate-500 hover:text-rose-600"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <Palette className="w-3.5 h-3.5" />
                    <span>Text Color (Optional)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#([0-9a-fA-F]{6})$/.test(formData.textColor || '') ? formData.textColor : '#0f172a'}
                      onChange={(e) => setFormData({ ...formData, textColor: e.target.value })}
                      className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.textColor || ''}
                      onChange={(e) => setFormData({ ...formData, textColor: e.target.value })}
                      placeholder="Theme default or #hex"
                      className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                    {formData.textColor && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, textColor: '' })}
                        className="text-[11px] text-slate-500 hover:text-rose-600"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Optional Image */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Optional Banner Image URL</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={formData.imageUrl || ''}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    placeholder="https://... or /api/admin/media-file/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                  {mediaImages.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setFormData({ ...formData, imageUrl: e.target.value });
                      }}
                      className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      <option value="">Pick from Media Library...</option>
                      {mediaImages.map((img) => (
                        <option key={img.id} value={img.url}>
                          {img.originalName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold shadow-xs disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingBannerId ? 'Save Changes' : 'Create Banner'}
                </button>
              </div>
            </div>

            {/* Right: Live Desktop & Mobile Previews */}
            <div className="xl:col-span-6 space-y-5">
              {/* Desktop Live Preview */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Monitor className="w-4 h-4 text-cyan-600" />
                    <span>Live Desktop Preview</span>
                  </span>
                  <span className="text-[10px] font-mono uppercase text-slate-500">
                    {formData.placement === 'above_footer' ? 'Placement: Above Footer' : 'Placement: Dashboard Top'}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
                  {formData.placement === 'dashboard_top' ? (
                    <>
                      <div className="h-8 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-3 flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>BioScience Hub Navbar</span>
                        <span>Authenticated Student</span>
                      </div>
                      <div className="p-3">
                        <BannerDisplayBar banner={formData} />
                        <div className="h-12 rounded-lg bg-slate-900/90 text-slate-300 px-3 flex items-center text-[11px]">
                          Welcome back, Scholar · Dashboard Workspace
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="h-10 px-3 flex items-center justify-center text-[11px] text-slate-400">
                        Main Page Content Area
                      </div>
                      <BannerDisplayBar banner={formData} />
                      <div className="h-9 bg-slate-900 text-slate-400 px-3 flex items-center justify-between text-[10px] font-mono">
                        <span>BioScience Hub Footer</span>
                        <span>© 2026</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Mobile Live Preview (375px frame) */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-cyan-600" />
                    <span>Live Mobile Preview (375px Viewport)</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                    Overflow Safe
                  </span>
                </div>

                <div className="mx-auto w-full max-w-[375px] rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
                  {formData.placement === 'dashboard_top' ? (
                    <>
                      <div className="h-7 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-2.5 flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>Mobile Navbar</span>
                        <span>Menu</span>
                      </div>
                      <div className="p-2.5">
                        <BannerDisplayBar banner={formData} forceMobileStyle />
                        <div className="h-10 rounded-lg bg-slate-900/90 text-slate-300 px-2.5 flex items-center text-[10px]">
                          Dashboard Cards
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="h-8 px-2.5 flex items-center justify-center text-[10px] text-slate-400">
                        Mobile Content
                      </div>
                      <BannerDisplayBar banner={formData} forceMobileStyle />
                      <div className="h-8 bg-slate-900 text-slate-400 px-2.5 flex items-center justify-between text-[10px] font-mono">
                        <span>Footer</span>
                        <span>Links</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Placement Filter + Banner List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            {(
              [
                { id: 'all', label: `All Banners (${banners.length})` },
                { id: 'above_footer', label: 'Above Footer' },
                { id: 'dashboard_top', label: 'Dashboard Top' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterPlacement(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  filterPlacement === tab.id
                    ? 'bg-slate-900 dark:bg-cyan-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-[11px] text-slate-500 font-mono">
            Multiple enabled? Click "Set Active" to switch which banner shows.
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading banners from database...</div>
        ) : filteredBanners.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No banners found for this view
            </div>
            <p className="text-xs text-slate-500">
              Create a new banner to configure promotional links above the footer or on the student dashboard.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredBanners.map((banner) => {
              const isCurrentlyActive =
                activeSummary[banner.placement] === banner.id && banner.enabled;

              return (
                <div
                  key={banner.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {banner.name}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${
                          banner.placement === 'above_footer'
                            ? 'bg-cyan-50 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800'
                            : 'bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                        }`}
                      >
                        {banner.placement === 'above_footer' ? 'Above Footer' : 'Dashboard Top'}
                      </span>

                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {formatSizeBadge(banner)}
                      </span>

                      {isCurrentlyActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          ACTIVE ON SITE
                        </span>
                      ) : banner.enabled ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                          ENABLED (STANDBY)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          <XCircle className="w-3 h-3" />
                          DISABLED
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
                      <span className="font-semibold">
                        [{banner.sponsoredLabel} · {banner.buttonText}]
                      </span>
                      {banner.bannerText && <span className="text-slate-500">— {banner.bannerText}</span>}
                    </div>

                    <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 truncate">
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <a
                        href={banner.destinationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline truncate"
                      >
                        {banner.destinationUrl}
                      </a>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-2 flex-wrap shrink-0 text-xs">
                      {!isCurrentlyActive && (
                        <button
                          type="button"
                          onClick={() => handleSetActiveBanner(banner)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-semibold hover:bg-cyan-100 transition-colors"
                          title="Make this the primary active banner for its placement"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>Set Active</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleBanner(banner)}
                        className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors ${
                          banner.enabled
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {banner.enabled ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditBannerEditor(banner)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === banner.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteBanner(banner.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(banner.id)}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          title="Delete Banner"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
