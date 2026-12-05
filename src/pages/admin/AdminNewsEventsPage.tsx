import React, { useState, useEffect, useCallback } from 'react';
import {
  Newspaper,
  Calendar,
  Megaphone,
  Plus,
  ExternalLink,
  Trash2,
  Edit3,
  Save,
  X,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';

interface NewsDispatch {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: 'Biotechnology' | 'Genetics' | 'Policy' | 'Career' | 'Announcement';
  sourceName: string;
  sourceUrl?: string;
  publishedDate: string;
  isFeatured: boolean;
  status: 'published' | 'draft' | 'archived';
}

interface EventOpp {
  id: string;
  type: string;
  title: string;
  organization: string;
  description: string;
  location: string;
  deadline: string;
  officialNotificationUrl: string;
  publicationStatus: 'published' | 'draft' | 'archived';
}

const EVENT_TYPES = ['conference', 'workshop', 'award', 'event'];

export const AdminNewsEventsPage: React.FC = () => {
  const { token, hasRole } = useAdminAuth();
  const { refreshSiteConfig } = useSiteConfig();

  const [activeTab, setActiveTab] = useState<'news' | 'events' | 'announcements'>('news');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // News state
  const [newsList, setNewsList] = useState<NewsDispatch[]>([]);
  const [newsStatusFilter, setNewsStatusFilter] = useState<'all' | 'published' | 'draft' | 'archived'>('all');
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsForm, setNewsForm] = useState({
    title: '',
    summary: '',
    content: '',
    category: 'Biotechnology' as NewsDispatch['category'],
    sourceName: 'BioScience Hub Editorial',
    sourceUrl: '',
    publishedDate: new Date().toISOString().slice(0, 10),
    isFeatured: false,
    status: 'published' as NewsDispatch['status'],
  });

  // Events & Workshops state (persisted via /api/admin/cms/opportunities)
  const [eventsList, setEventsList] = useState<EventOpp[]>([]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({
    type: 'conference',
    title: '',
    organization: '',
    description: '',
    location: 'India',
    deadline: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
    officialNotificationUrl: 'https://rcb.res.in/',
    publicationStatus: 'published' as 'published' | 'draft' | 'archived',
  });

  // Top-bar announcement banner state (/api/admin/seo)
  const [banner, setBanner] = useState({
    enabled: false,
    text: '',
    linkUrl: '',
  });

  const canEdit = hasRole(['superadmin', 'editor']);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [newsRes, oppRes, seoRes] = await Promise.all([
      safeFetchJson<NewsDispatch[]>('/api/admin/cms/news'),
      safeFetchJson<EventOpp[]>('/api/admin/cms/opportunities'),
      safeFetchJson<any>('/api/admin/seo'),
    ]);

    if (newsRes.ok && Array.isArray(newsRes.data)) {
      setNewsList(newsRes.data);
    }
    if (oppRes.ok && Array.isArray(oppRes.data)) {
      setEventsList(oppRes.data.filter((o) => EVENT_TYPES.includes(String(o.type || '').toLowerCase())));
    }
    if (seoRes.ok && seoRes.data?.announcementBanner) {
      setBanner({
        enabled: Boolean(seoRes.data.announcementBanner.enabled),
        text: seoRes.data.announcementBanner.text || '',
        linkUrl: seoRes.data.announcementBanner.linkUrl || '',
      });
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // --- NEWS HANDLERS ---
  const resetNewsForm = () => {
    setEditingNewsId(null);
    setNewsForm({
      title: '',
      summary: '',
      content: '',
      category: 'Biotechnology',
      sourceName: 'BioScience Hub Editorial',
      sourceUrl: '',
      publishedDate: new Date().toISOString().slice(0, 10),
      isFeatured: false,
      status: 'published',
    });
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    setSaving(true);

    try {
      const endpoint = editingNewsId ? `/api/admin/cms/news/${editingNewsId}` : '/api/admin/cms/news';
      const res = await safeFetchJson<{ success?: boolean; error?: string }>(endpoint, {
        method: editingNewsId ? 'PUT' : 'POST',
        body: JSON.stringify(newsForm),
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to save news dispatch.');
        return;
      }

      setSuccessMsg(editingNewsId ? 'News dispatch updated and published.' : 'News dispatch created and published.');
      setShowNewsForm(false);
      resetNewsForm();
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while saving news.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNews = async (id: string, title: string) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    const res = await safeFetchJson<{ success?: boolean; error?: string }>(`/api/admin/cms/news/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      setErrorMsg(res.error || `Failed to delete "${title}".`);
      return;
    }
    setSuccessMsg(`Deleted news dispatch "${title}".`);
    await loadAll();
  };

  const handleToggleNewsStatus = async (item: NewsDispatch) => {
    const nextStatus = item.status === 'published' ? 'draft' : 'published';
    const res = await safeFetchJson<{ success?: boolean; error?: string }>(`/api/admin/cms/news/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to toggle publication status.');
      return;
    }
    setSuccessMsg(`Updated "${item.title}" status to ${nextStatus}.`);
    await loadAll();
  };

  // --- EVENTS / WORKSHOPS HANDLERS ---
  const resetEventForm = () => {
    setEditingEventId(null);
    setEventForm({
      type: 'conference',
      title: '',
      organization: '',
      description: '',
      location: 'India',
      deadline: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
      officialNotificationUrl: 'https://rcb.res.in/',
      publicationStatus: 'published',
    });
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    setSaving(true);

    try {
      const endpoint = editingEventId ? `/api/admin/cms/opportunities/${editingEventId}` : '/api/admin/cms/opportunities';
      const res = await safeFetchJson<{ success?: boolean; error?: string }>(endpoint, {
        method: editingEventId ? 'PUT' : 'POST',
        body: JSON.stringify(eventForm),
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to save conference / workshop.');
        return;
      }

      setSuccessMsg(editingEventId ? 'Event updated on live Events & Workshops page.' : 'New workshop/conference published.');
      setShowEventForm(false);
      resetEventForm();
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while saving event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (id: string, title: string) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    const res = await safeFetchJson<{ success?: boolean; error?: string }>(`/api/admin/cms/opportunities/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      setErrorMsg(res.error || `Failed to delete "${title}".`);
      return;
    }
    setSuccessMsg(`Removed event "${title}".`);
    await loadAll();
  };

  // --- ANNOUNCEMENT BANNER HANDLER ---
  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    setSaving(true);

    try {
      const res = await safeFetchJson<{ success?: boolean; error?: string }>('/api/admin/seo', {
        method: 'POST',
        body: JSON.stringify({
          announcementBanner: {
            enabled: Boolean(banner.enabled),
            text: banner.text,
            linkUrl: banner.linkUrl,
          },
        }),
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to save announcement banner.');
        return;
      }

      setSuccessMsg('Homepage top-bar announcement banner saved and applied across public pages.');
      await refreshSiteConfig();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while saving announcement banner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-serif">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-cyan-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">News, Events & Banners</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Verified biotechnology breakthroughs, academic workshops, conferences, and top-bar announcement alerts.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('news')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
              activeTab === 'news' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            News ({newsList.length})
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
              activeTab === 'events' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Workshops & Conferences ({eventsList.length})
          </button>
          <button
            onClick={() => setActiveTab('announcements')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
              activeTab === 'announcements' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Top-Bar Announcement
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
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

      {/* TAB 1: BIOTECH NEWS */}
      {activeTab === 'news' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
              {(
                [
                  { id: 'all', label: `All (${newsList.length})` },
                  { id: 'published', label: `Published (${newsList.filter((n) => n.status === 'published').length})` },
                  { id: 'draft', label: `Drafts (${newsList.filter((n) => n.status === 'draft').length})` },
                  { id: 'archived', label: `Archived (${newsList.filter((n) => n.status === 'archived').length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setNewsStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors ${
                    newsStatusFilter === tab.id
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {canEdit && (
              <button
                onClick={() => {
                  resetNewsForm();
                  setShowNewsForm((v) => !v);
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                {showNewsForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{showNewsForm ? 'Close Form' : 'Publish News Dispatch'}</span>
              </button>
            )}
          </div>

          {showNewsForm && (
            <form onSubmit={handleSaveNews} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 text-xs font-sans">
              <h3 className="text-sm font-bold text-white">{editingNewsId ? 'Edit News Dispatch' : 'New Biotech News Dispatch'}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-slate-300 font-semibold mb-1">Headline *</label>
                  <input
                    required
                    value={newsForm.title}
                    onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Category</label>
                  <select
                    value={newsForm.category}
                    onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value as NewsDispatch['category'] })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  >
                    <option value="Biotechnology">Biotechnology</option>
                    <option value="Genetics">Genetics</option>
                    <option value="Policy">Policy</option>
                    <option value="Career">Career</option>
                    <option value="Announcement">Announcement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Published Date</label>
                  <input
                    type="date"
                    value={newsForm.publishedDate}
                    onChange={(e) => setNewsForm({ ...newsForm, publishedDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Source / Gazette Name</label>
                  <input
                    value={newsForm.sourceName}
                    onChange={(e) => setNewsForm({ ...newsForm, sourceName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Source Circular URL (Optional)</label>
                  <input
                    type="url"
                    value={newsForm.sourceUrl}
                    onChange={(e) => setNewsForm({ ...newsForm, sourceUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-slate-300 font-semibold mb-1">Executive Summary *</label>
                  <textarea
                    required
                    rows={2}
                    value={newsForm.summary}
                    onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-slate-300 font-semibold mb-1">Full Briefing Details</label>
                  <textarea
                    rows={4}
                    value={newsForm.content}
                    onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Publication Status</label>
                  <select
                    value={newsForm.status}
                    onChange={(e) => setNewsForm({ ...newsForm, status: e.target.value as NewsDispatch['status'] })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  >
                    <option value="published">Published (Live)</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newsForm.isFeatured}
                      onChange={(e) => setNewsForm({ ...newsForm, isFeatured: e.target.checked })}
                    />
                    <span>Feature prominently on Biotech News page</span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : editingNewsId ? 'Update Dispatch' : 'Publish Dispatch'}</span>
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="text-xs text-slate-400 py-8 text-center">Loading news dispatches...</div>
          ) : newsList.filter((n) => newsStatusFilter === 'all' || n.status === newsStatusFilter).length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
              No news dispatches match this filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {newsList
                .filter((n) => newsStatusFilter === 'all' || n.status === newsStatusFilter)
                .map((item) => (
                <div
                  key={item.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 hover:border-cyan-500/40 transition-colors shadow-md text-xs font-sans"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                        {item.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleNewsStatus(item)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                          item.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {item.status}
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">{item.publishedDate}</span>
                  </div>
                  <h3 className="font-bold text-white text-sm leading-snug">{item.title}</h3>
                  <p className="text-slate-400 text-xs line-clamp-3 leading-relaxed">{item.summary}</p>
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Source: {item.sourceName}</span>
                    <div className="flex items-center gap-3">
                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-400 hover:underline flex items-center gap-1"
                        >
                          <span>Gazette</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {canEdit && (
                        <>
                          <button
                            onClick={() => {
                              setEditingNewsId(item.id);
                              setNewsForm({
                                title: item.title,
                                summary: item.summary,
                                content: item.content || item.summary,
                                category: item.category,
                                sourceName: item.sourceName,
                                sourceUrl: item.sourceUrl || '',
                                publishedDate: item.publishedDate,
                                isFeatured: Boolean(item.isFeatured),
                                status: item.status,
                              });
                              setShowNewsForm(true);
                            }}
                            className="text-slate-300 hover:text-cyan-400 flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteNews(item.id, item.title)}
                            className="text-slate-400 hover:text-rose-400 flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EVENTS & WORKSHOPS */}
      {activeTab === 'events' && (
        <div className="space-y-4 font-sans text-xs">
          {canEdit && (
            <div className="flex justify-end">
              <button
                onClick={() => {
                  resetEventForm();
                  setShowEventForm((v) => !v);
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                {showEventForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{showEventForm ? 'Close Form' : 'Add Workshop / Conference'}</span>
              </button>
            </div>
          )}

          {showEventForm && (
            <form onSubmit={handleSaveEvent} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-white">{editingEventId ? 'Edit Event' : 'Add Verified Academic Event'}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Event Type</label>
                  <select
                    value={eventForm.type}
                    onChange={(e) => setEventForm({ ...eventForm, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  >
                    <option value="conference">Conference / Symposium</option>
                    <option value="workshop">Hands-on Workshop</option>
                    <option value="award">Scientific Award / Grant</option>
                    <option value="event">Academic Seminar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Registration Deadline *</label>
                  <input
                    required
                    type="date"
                    value={eventForm.deadline}
                    onChange={(e) => setEventForm({ ...eventForm, deadline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-slate-300 font-semibold mb-1">Event Title *</label>
                  <input
                    required
                    value={eventForm.title}
                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Organizing Institution *</label>
                  <input
                    required
                    value={eventForm.organization}
                    onChange={(e) => setEventForm({ ...eventForm, organization: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Venue / Mode</label>
                  <input
                    value={eventForm.location}
                    onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-slate-300 font-semibold mb-1">Official Circular URL *</label>
                  <input
                    required
                    type="url"
                    value={eventForm.officialNotificationUrl}
                    onChange={(e) => setEventForm({ ...eventForm, officialNotificationUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-slate-300 font-semibold mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={eventForm.description}
                    onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : editingEventId ? 'Update Event' : 'Publish Event'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-slate-300 space-y-4">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
              <Calendar className="w-5 h-5" />
              <span>National Biotechnology Conferences & Hands-On Workshops</span>
            </div>

            {eventsList.length === 0 ? (
              <p className="text-slate-400">No active conferences or workshops added yet.</p>
            ) : (
              <div className="space-y-3">
                {eventsList.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 bg-slate-800/80 rounded-xl border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-white text-sm">{ev.title}</div>
                      <div className="text-slate-400">
                        {ev.organization} • {ev.location}
                      </div>
                      <div className="text-cyan-400 font-mono text-[11px]">
                        Type: {ev.type} • Deadline: {ev.deadline} • Status: {ev.publicationStatus}
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            setEditingEventId(ev.id);
                            setEventForm({
                              type: ev.type || 'conference',
                              title: ev.title,
                              organization: ev.organization,
                              description: ev.description || '',
                              location: ev.location || 'India',
                              deadline: ev.deadline,
                              officialNotificationUrl: ev.officialNotificationUrl,
                              publicationStatus: ev.publicationStatus || 'published',
                            });
                            setShowEventForm(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteEvent(ev.id, ev.title)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TOP-BAR ANNOUNCEMENT BANNER */}
      {activeTab === 'announcements' && (
        <form onSubmit={handleSaveBanner} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-xs text-slate-300 font-sans space-y-4">
          <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
            <Megaphone className="w-5 h-5" />
            <span>Active Homepage Top-Bar Announcement</span>
          </div>
          <p className="text-slate-400">
            This banner appears immediately at the very top of the navigation bar across all public pages when enabled.
          </p>

          <label className="flex items-center gap-2 text-white font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={banner.enabled}
              onChange={(e) => setBanner({ ...banner, enabled: e.target.checked })}
            />
            <span>Enable Sitewide Top Announcement Bar</span>
          </label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-slate-300 font-semibold mb-1">Banner Message</label>
              <input
                type="text"
                value={banner.text}
                onChange={(e) => setBanner({ ...banner, text: e.target.value })}
                placeholder="e.g., GAT-B 2026 Application Portal & Syllabus Updated!"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Destination Link (Optional)</label>
              <input
                type="text"
                value={banner.linkUrl}
                onChange={(e) => setBanner({ ...banner, linkUrl: e.target.value })}
                placeholder="/exams/GAT-B or https://..."
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono"
              />
            </div>
          </div>

          {canEdit && (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Top-Bar Announcement'}</span>
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
