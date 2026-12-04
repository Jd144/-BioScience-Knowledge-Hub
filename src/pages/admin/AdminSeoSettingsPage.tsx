import React, { useState, useEffect } from 'react';
import { Sliders, Save, AlertTriangle, Megaphone } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';

export const AdminSeoSettingsPage: React.FC = () => {
  const { token } = useAdminAuth();
  const { refreshSiteConfig } = useSiteConfig();

  const [settings, setSettings] = useState<any>({
    websiteTitle: '',
    metaDescription: '',
    ogTitle: '',
    ogDescription: '',
    siteName: '',
    tagline: '',
    officialEmail: '',
    socialLinks: { whatsappChannel: '', linkedinPage: '' },
    announcementBanner: { enabled: false, text: '', linkUrl: '' },
    footerNotice: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    safeFetchJson<any>('/api/admin/seo').then((res) => {
      if (res.ok && res.data) {
        setSettings({
          ...res.data,
          socialLinks: {
            whatsappChannel: res.data.socialLinks?.whatsappChannel || '',
            linkedinPage: res.data.socialLinks?.linkedinPage || res.data.socialLinks?.linkedin || '',
          },
          announcementBanner: {
            enabled: Boolean(res.data.announcementBanner?.enabled),
            text: res.data.announcementBanner?.text || '',
            linkUrl: res.data.announcementBanner?.linkUrl || '',
          },
          footerNotice: res.data.footerNotice || '',
        });
      } else if (!res.ok) {
        setErrorMsg(res.error || 'Failed to load SEO and website settings.');
      }
      setLoading(false);
    });
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    setSaving(true);

    try {
      const payload = {
        websiteTitle: settings.websiteTitle,
        metaDescription: settings.metaDescription,
        ogTitle: settings.ogTitle,
        ogDescription: settings.ogDescription,
        siteName: settings.siteName,
        tagline: settings.tagline,
        officialEmail: settings.officialEmail,
        footerNotice: settings.footerNotice,
        socialLinks: {
          whatsappChannel: settings.socialLinks?.whatsappChannel || '',
          linkedinPage: settings.socialLinks?.linkedinPage || '',
        },
        announcementBanner: {
          enabled: Boolean(settings.announcementBanner?.enabled),
          text: settings.announcementBanner?.text || '',
          linkUrl: settings.announcementBanner?.linkUrl || '',
        },
      };

      const res = await safeFetchJson<{ success?: boolean; seoSettings?: any; error?: string }>('/api/admin/seo', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to save SEO and website settings.');
        return;
      }

      const savedSeo = res.data?.seoSettings;
      if (savedSeo) {
        setSettings((prev: any) => ({ ...prev, ...savedSeo }));
      }
      setSuccessMsg('SEO metadata, announcement banner, footer notice, and social links saved and published.');
      await refreshSiteConfig();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while saving settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 font-serif">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-6 h-6 text-cyan-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">SEO & Website Settings</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Meta tags, OpenGraph sharing cards, sitewide announcement banner, footer notice, and social channels.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shrink-0 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)}>✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/40 rounded-xl text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)}>✕</button>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 text-xs font-sans">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
          Search Engine Optimization (SEO) & Meta Tags
        </h2>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Platform Brand Name</label>
              <input
                type="text"
                value={settings.siteName || ''}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                placeholder="BioScience Hub"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Official Contact Email</label>
              <input
                type="email"
                value={settings.officialEmail || ''}
                onChange={(e) => setSettings({ ...settings, officialEmail: e.target.value })}
                placeholder="contact@biosciencehub.edu.in"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">HTML Browser Title</label>
            <input
              type="text"
              value={settings.websiteTitle || ''}
              onChange={(e) => setSettings({ ...settings, websiteTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Search Engine Meta Description</label>
            <textarea
              rows={3}
              value={settings.metaDescription || ''}
              onChange={(e) => setSettings({ ...settings, metaDescription: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">OpenGraph Social Title</label>
              <input
                type="text"
                value={settings.ogTitle || ''}
                onChange={(e) => setSettings({ ...settings, ogTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">OpenGraph Description</label>
              <input
                type="text"
                value={settings.ogDescription || ''}
                onChange={(e) => setSettings({ ...settings, ogDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
              />
            </div>
          </div>
        </div>

        <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono pt-4 border-t border-slate-800 flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-cyan-400" />
          <span>Sitewide Top-Bar Announcement Banner & Footer Notice</span>
        </h2>

        <div className="space-y-4">
          <label className="flex items-center gap-2.5 text-slate-200 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.announcementBanner?.enabled)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  announcementBanner: { ...settings.announcementBanner, enabled: e.target.checked },
                })
              }
              className="rounded border-slate-600 bg-slate-800 text-cyan-500"
            />
            <span>Display Top Announcement Bar across all public pages</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-slate-300 font-semibold mb-1">Announcement Text</label>
              <input
                type="text"
                value={settings.announcementBanner?.text || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcementBanner: { ...settings.announcementBanner, text: e.target.value },
                  })
                }
                placeholder="e.g., GAT-B 2026 Official Notice & Syllabus Updated!"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Banner Action Link (Optional)</label>
              <input
                type="text"
                value={settings.announcementBanner?.linkUrl || ''}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcementBanner: { ...settings.announcementBanner, linkUrl: e.target.value },
                  })
                }
                placeholder="/exams/GAT-B or https://..."
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Public Footer Notice</label>
            <input
              type="text"
              value={settings.footerNotice || ''}
              onChange={(e) => setSettings({ ...settings, footerNotice: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
            />
          </div>
        </div>

        <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono pt-4 border-t border-slate-800">
          Official Community & Social Links
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Official WhatsApp Channel</label>
            <input
              type="url"
              value={settings.socialLinks?.whatsappChannel || ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  socialLinks: { ...settings.socialLinks, whatsappChannel: e.target.value },
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Official LinkedIn Company Page</label>
            <input
              type="url"
              value={settings.socialLinks?.linkedinPage || ''}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  socialLinks: { ...settings.socialLinks, linkedinPage: e.target.value },
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving || loading}
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save SEO Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
