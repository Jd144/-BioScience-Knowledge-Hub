import React, { useState, useEffect } from 'react';
import { ExternalLink, Save, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { BIOSCIENCE_MASTERY_URLS } from '../../data/ecosystemLinks.ts';
import { safeFetchJson } from '../../utils/safeApi.ts';

export const AdminEcosystemPage: React.FC = () => {
  const { token } = useAdminAuth();
  const { refreshSiteConfig } = useSiteConfig();

  const [urls, setUrls] = useState({
    home: BIOSCIENCE_MASTERY_URLS.HOME,
    examsPortal: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
    gatB: BIOSCIENCE_MASTERY_URLS.GAT_B_COURSE,
    dbtJrf: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
    gateBt: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
    iitJam: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
    cuetPg: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
    csirNet: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  });

  const [activeFlags, setActiveFlags] = useState({
    home: true,
    examsPortal: true,
    gatB: true,
    dbtJrf: true,
    gateBt: true,
    iitJam: true,
    cuetPg: true,
    csirNet: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    safeFetchJson<any>('/api/admin/ecosystem').then((res) => {
      if (res.ok && res.data) {
        setUrls({
          home: res.data.home || BIOSCIENCE_MASTERY_URLS.HOME,
          examsPortal: res.data.examsPortal || BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
          gatB: res.data.gatB || BIOSCIENCE_MASTERY_URLS.GAT_B_COURSE,
          dbtJrf: res.data.dbtJrf || BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
          gateBt: res.data.gateBt || BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
          iitJam: res.data.iitJam || BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
          cuetPg: res.data.cuetPg || BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
          csirNet: res.data.csirNet || BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
        });
        if (res.data.activeFlags) {
          setActiveFlags({
            home: res.data.activeFlags.home !== false,
            examsPortal: res.data.activeFlags.examsPortal !== false,
            gatB: res.data.activeFlags.gatB !== false,
            dbtJrf: res.data.activeFlags.dbtJrf !== false,
            gateBt: res.data.activeFlags.gateBt !== false,
            iitJam: res.data.activeFlags.iitJam !== false,
            cuetPg: res.data.activeFlags.cuetPg !== false,
            csirNet: res.data.activeFlags.csirNet !== false,
          });
        }
      } else if (!res.ok) {
        setErrorMsg(res.error || 'Failed to load BioScience Mastery integration settings.');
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
      const res = await safeFetchJson<{ success?: boolean; ecosystemSettings?: any; error?: string }>('/api/admin/ecosystem', {
        method: 'PUT',
        body: JSON.stringify({
          ...urls,
          activeFlags,
        }),
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to save BioScience Mastery ecosystem settings.');
        return;
      }

      setSuccessMsg('BioScience Mastery ecosystem destinations and active toggles saved and synced live.');
      await refreshSiteConfig();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while saving ecosystem configuration.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = (key: keyof typeof activeFlags) => {
    setActiveFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 font-serif">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <ExternalLink className="w-6 h-6 text-cyan-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">
              BioScience Mastery Integration
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Independent cross-platform deep links management for the 6 national competitive examinations.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md shrink-0 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Ecosystem Settings'}</span>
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

      {/* Architecture Notice */}
      <div className="p-4 bg-slate-900 border border-cyan-500/30 rounded-2xl text-xs text-slate-300 space-y-2 font-sans">
        <div className="flex items-center gap-2 text-cyan-400 font-bold">
          <ShieldCheck className="w-4 h-4" />
          <span>Independent Platform Architecture Guaranteed</span>
        </div>
        <p className="leading-relaxed">
          BioScience Hub and BioScience Mastery are strictly independent applications with distinct deployments, authentication systems, and databases. These controls only configure verified HTTPS routing destinations without transmitting user credentials or tokens.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 text-xs font-sans">
        <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
          Verified Cross-Platform Endpoints & Visibility Toggles
        </h2>

        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-slate-300 font-semibold">BioScience Mastery Homepage</label>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input type="checkbox" checked={activeFlags.home} onChange={() => toggleFlag('home')} />
                <span>Active</span>
              </label>
            </div>
            <input
              type="url"
              value={urls.home}
              onChange={(e) => setUrls({ ...urls, home: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-slate-300 font-semibold">Examination Preparation Landing Portal (Header / Footer CTA)</label>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input type="checkbox" checked={activeFlags.examsPortal} onChange={() => toggleFlag('examsPortal')} />
                <span>Active</span>
              </label>
            </div>
            <input
              type="url"
              value={urls.examsPortal}
              onChange={(e) => setUrls({ ...urls, examsPortal: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-slate-300 font-semibold">GAT-B Dedicated Course Deep Link</label>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input type="checkbox" checked={activeFlags.gatB} onChange={() => toggleFlag('gatB')} />
                <span>Active</span>
              </label>
            </div>
            <input
              type="url"
              value={urls.gatB}
              onChange={(e) => setUrls({ ...urls, gatB: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-slate-300 font-semibold">DBT-JRF Destination</label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={activeFlags.dbtJrf} onChange={() => toggleFlag('dbtJrf')} />
                  <span>Active</span>
                </label>
              </div>
              <input
                type="url"
                value={urls.dbtJrf}
                onChange={(e) => setUrls({ ...urls, dbtJrf: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-slate-300 font-semibold">GATE Biotechnology Destination</label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={activeFlags.gateBt} onChange={() => toggleFlag('gateBt')} />
                  <span>Active</span>
                </label>
              </div>
              <input
                type="url"
                value={urls.gateBt}
                onChange={(e) => setUrls({ ...urls, gateBt: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-slate-300 font-semibold">IIT JAM Destination</label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={activeFlags.iitJam} onChange={() => toggleFlag('iitJam')} />
                  <span>Active</span>
                </label>
              </div>
              <input
                type="url"
                value={urls.iitJam}
                onChange={(e) => setUrls({ ...urls, iitJam: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-slate-300 font-semibold">CUET-PG Destination</label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={activeFlags.cuetPg} onChange={() => toggleFlag('cuetPg')} />
                  <span>Active</span>
                </label>
              </div>
              <input
                type="url"
                value={urls.cuetPg}
                onChange={(e) => setUrls({ ...urls, cuetPg: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-slate-300 font-semibold">CSIR-NET Destination</label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={activeFlags.csirNet} onChange={() => toggleFlag('csirNet')} />
                  <span>Active</span>
                </label>
              </div>
              <input
                type="url"
                value={urls.csirNet}
                onChange={(e) => setUrls({ ...urls, csirNet: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving || loading}
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Ecosystem URLs'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
