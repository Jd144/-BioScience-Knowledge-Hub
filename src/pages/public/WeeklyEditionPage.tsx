import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  FlaskConical,
  HelpCircle,
  Layers,
  Search,
  Share2,
  ShieldCheck,
  Terminal,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { getSupabase } from '../../services/supabaseClient.ts';
import { safeFetchJson } from '../../utils/safeApi.ts';
import {
  WeeklyEdition,
  WeeklyEditionArchiveItem,
  WeeklyEditionNotification,
  WeeklyEditionSection,
  WeeklyEditionSectionKey,
  WeeklyEditionSource,
} from '../../types/weeklyEdition.ts';
import defaultEditorialCover from '../../assets/images/weekly_cover_editorial_1796047787912.jpg';

const SECTION_LABELS_SHORT: Record<WeeklyEditionSectionKey, string> = {
  '01_big_discovery': '01 Big Discovery',
  '02_research_spotlight': '02 Research Spotlight',
  '03_breakthrough_explained': '03 Explained',
  '04_industry_watch': '04 Industry Watch',
  '05_student_corner': '05 Student Corner',
  '06_tool_of_the_week': '06 Tool of the Week',
  '07_weekly_challenge': '07 Weekly Challenge',
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  peer_reviewed: 'Peer-Reviewed Journal',
  preprint: 'Preprint (Not Peer-Reviewed)',
  institutional_report: 'Institutional Report',
  official_programme: 'Official Academic Programme',
  press_release: 'Industry / Institutional Press Release',
  official_tool_docs: 'Official Software Documentation',
};

function isSafeExternalHref(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatEditorialDate(iso?: string): string {
  if (!iso) return 'Scheduled Tuesday';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function renderCleanParagraphs(text?: string) {
  if (!text || !text.trim()) return null;
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((para, idx) => (
      <p key={idx} className="text-[15px] sm:text-base leading-[1.78] text-slate-800 dark:text-slate-200 mb-4 last:mb-0">
        {para}
      </p>
    ));
}

/**
 * Crisp inline scientific schematic diagram for Section 03 Breakthrough Explained
 */
const ScientificMechanismDiagram: React.FC<{ diagramType?: string; caption?: string }> = ({
  diagramType = 'general',
  caption,
}) => {
  const mode = String(diagramType || 'general').toLowerCase();

  return (
    <figure className="my-6 border border-slate-200 dark:border-slate-800 bg-[#0B192C] text-slate-100 rounded-sm overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-teal-300 font-semibold">
        <span>Mechanism Schematic · {mode.replace(/_/g, ' ')}</span>
        <span className="text-slate-400">Editorial Visual</span>
      </div>
      <div className="p-5 sm:p-8 flex items-center justify-center bg-gradient-to-br from-[#0B192C] to-[#0F2938]">
        {mode.includes('crispr') ? (
          <svg viewBox="0 0 640 180" className="w-full max-w-2xl h-auto" role="img" aria-label="CRISPR molecular mechanism schematic">
            <line x1="30" y1="75" x2="610" y2="75" stroke="#5EEAD4" strokeWidth="2.5" />
            <line x1="30" y1="105" x2="610" y2="105" stroke="#94A3B8" strokeWidth="2.5" />
            <rect x="210" y="42" width="210" height="96" rx="12" fill="none" stroke="#E2E8F0" strokeWidth="2" strokeDasharray="6 4" />
            <path d="M240 62 L390 62 L390 48" fill="none" stroke="#2DD4BF" strokeWidth="2.5" />
            <circle cx="315" cy="90" r="10" fill="#0F2938" stroke="#5EEAD4" strokeWidth="2.5" />
            <text x="55" y="58" fill="#CBD5E1" fontSize="11" fontFamily="serif">5&apos; Target DNA Locus</text>
            <text x="255" y="34" fill="#5EEAD4" fontSize="11" fontFamily="serif">Guide RNA + Effector Complex</text>
            <text x="455" y="132" fill="#94A3B8" fontSize="11" fontFamily="serif">PAM Recognition &amp; Edit</text>
          </svg>
        ) : mode.includes('protein') ? (
          <svg viewBox="0 0 640 180" className="w-full max-w-2xl h-auto" role="img" aria-label="Protein folding pathway schematic">
            <path d="M40 90 C 90 60, 120 120, 170 90" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
            <path d="M195 90 L245 90" stroke="#5EEAD4" strokeWidth="2" markerEnd="url(#arrow)" />
            <path d="M270 60 Q 320 130 370 60 Q 400 110 420 90" fill="none" stroke="#2DD4BF" strokeWidth="2.5" />
            <path d="M440 90 L490 90" stroke="#5EEAD4" strokeWidth="2" />
            <polygon points="520,55 585,75 565,130 505,115" fill="none" stroke="#F8FAFC" strokeWidth="2.2" />
            <circle cx="545" cy="92" r="14" fill="none" stroke="#5EEAD4" strokeWidth="1.8" />
            <text x="45" y="142" fill="#CBD5E1" fontSize="11" fontFamily="serif">Nascent Polypeptide</text>
            <text x="285" y="142" fill="#5EEAD4" fontSize="11" fontFamily="serif">Chaperone / Folding State</text>
            <text x="495" y="152" fill="#F8FAFC" fontSize="11" fontFamily="serif">Active 3D Conformation</text>
          </svg>
        ) : (
          <svg viewBox="0 0 640 165" className="w-full max-w-2xl h-auto" role="img" aria-label="Biological pathway schematic">
            <rect x="35" y="55" width="135" height="54" rx="4" fill="none" stroke="#94A3B8" strokeWidth="1.8" />
            <line x1="170" y1="82" x2="235" y2="82" stroke="#5EEAD4" strokeWidth="2" />
            <rect x="235" y="47" width="160" height="70" rx="4" fill="none" stroke="#5EEAD4" strokeWidth="2.2" />
            <line x1="395" y1="82" x2="460" y2="82" stroke="#5EEAD4" strokeWidth="2" />
            <rect x="460" y="55" width="145" height="54" rx="4" fill="none" stroke="#F8FAFC" strokeWidth="1.8" />
            <text x="102" y="86" textAnchor="middle" fill="#CBD5E1" fontSize="11.5" fontFamily="serif">Molecular Signal</text>
            <text x="315" y="78" textAnchor="middle" fill="#5EEAD4" fontSize="11.5" fontFamily="serif">Cellular Mechanism</text>
            <text x="315" y="96" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="serif">Validated Experimental Step</text>
            <text x="532" y="86" textAnchor="middle" fill="#F8FAFC" fontSize="11.5" fontFamily="serif">Biological Outcome</text>
          </svg>
        )}
      </div>
      {caption && (
        <figcaption className="px-4 py-2.5 text-xs text-slate-300 border-t border-slate-800/90 leading-relaxed">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

export const WeeklyEditionPage: React.FC = () => {
  const { issueNumber: routeIssueParam } = useParams<{ issueNumber?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [edition, setEdition] = useState<WeeklyEdition | null>(null);
  const [notification, setNotification] = useState<WeeklyEditionNotification | null>(null);
  const [nextScheduledIst, setNextScheduledIst] = useState<string>('');
  const [archiveItems, setArchiveItems] = useState<WeeklyEditionArchiveItem[]>([]);
  const [facets, setFacets] = useState<{ years: string[]; categories: string[]; topics: string[] }>({
    years: [],
    categories: [],
    topics: [],
  });

  const [loading, setLoading] = useState(true);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Archive Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterTopic, setFilterTopic] = useState('all');

  // Reader UX State
  const [readingProgress, setReadingProgress] = useState(0);
  const [activeSectionKey, setActiveSectionKey] = useState<string>('01_big_discovery');
  const [revealChallengeAnswer, setRevealChallengeAnswer] = useState(false);
  const [showChallengeHint, setShowChallengeHint] = useState(false);
  const [showVerificationPanel, setShowVerificationPanel] = useState(false);

  // Bookmark & Share State
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bookmarkMessage, setBookmarkMessage] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  // Build scholar auth headers for bookmarks
  const getScholarAuthHeaders = async (): Promise<Record<string, string>> => {
    if (!user) return {};
    const headers: Record<string, string> = {};
    const supabase = getSupabase();
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        headers['Authorization'] = `Bearer ${data.session.access_token}`;
        return headers;
      }
    }
    headers['x-scholar-id'] = user.id;
    headers['x-scholar-email'] = user.email;
    return headers;
  };

  // Load main edition (specific issue OR latest published)
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    setRevealChallengeAnswer(false);
    setShowChallengeHint(false);

    const loadEdition = async () => {
      const statusRes = await safeFetchJson<{
        notification: WeeklyEditionNotification | null;
      }>('/api/weekly-edition/status-notification', { cache: 'no-store' });

      if (active && statusRes.ok && statusRes.data?.notification) {
        setNotification(statusRes.data.notification);
      }

      if (routeIssueParam) {
        const res = await safeFetchJson<{ edition: WeeklyEdition }>(
          `/api/weekly-edition/edition/${encodeURIComponent(routeIssueParam)}`,
          { cache: 'no-store' }
        );
        if (!active) return;
        if (res.ok && res.data?.edition) {
          setEdition(res.data.edition);
        } else {
          setEdition(null);
          setErrorMsg(res.error || `Issue ${routeIssueParam} could not be found.`);
        }
        setLoading(false);
        return;
      }

      const res = await safeFetchJson<{
        edition: WeeklyEdition | null;
        notification: WeeklyEditionNotification | null;
        nextScheduledIst: string;
      }>('/api/weekly-edition/latest', { cache: 'no-store' });

      if (!active) return;
      if (res.ok && res.data) {
        setEdition(res.data.edition || null);
        setNotification(res.data.notification || null);
        setNextScheduledIst(res.data.nextScheduledIst || '');
      } else {
        setErrorMsg(res.error || 'Unable to load BioScience Weekly Edition.');
      }
      setLoading(false);
    };

    loadEdition();
    return () => {
      active = false;
    };
  }, [routeIssueParam]);

  // Load archive whenever filters change
  useEffect(() => {
    let active = true;
    setArchiveLoading(true);
    const params = new URLSearchParams();
    if (filterYear) params.set('year', filterYear);
    if (filterMonth) params.set('month', filterMonth);
    if (filterCategory && filterCategory !== 'all') params.set('category', filterCategory);
    if (filterTopic && filterTopic !== 'all') params.set('topic', filterTopic);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());

    safeFetchJson<{
      editions: WeeklyEditionArchiveItem[];
      facets: { years: string[]; categories: string[]; topics: string[] };
    }>(`/api/weekly-edition/archive?${params.toString()}`, { cache: 'no-store' }).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setArchiveItems(res.data.editions || []);
        setFacets(res.data.facets || { years: [], categories: [], topics: [] });
      }
      setArchiveLoading(false);
    });

    return () => {
      active = false;
    };
  }, [filterYear, filterMonth, filterCategory, filterTopic, searchQuery]);

  // Load user's saved bookmarks if signed in
  useEffect(() => {
    if (!user) {
      setBookmarkedIds(new Set());
      return;
    }
    let active = true;
    getScholarAuthHeaders().then((headers) => {
      safeFetchJson<{ bookmarks: { editionId: string }[] }>('/api/weekly-edition/bookmarks', {
        headers,
      }).then((res) => {
        if (active && res.ok && res.data?.bookmarks) {
          setBookmarkedIds(new Set(res.data.bookmarks.map((b) => b.editionId)));
        }
      });
    });
    return () => {
      active = false;
    };
  }, [user]);

  // Track reading progress & active section anchor on scroll
  useEffect(() => {
    const handleScroll = () => {
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)));
      setReadingProgress(pct);

      if (edition?.sections?.length) {
        for (let i = edition.sections.length - 1; i >= 0; i--) {
          const sec = edition.sections[i];
          const el = document.getElementById(`section-${sec.sectionKey}`);
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= 180) {
              setActiveSectionKey(sec.sectionKey);
              break;
            }
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [edition]);

  const sourceLookup = useMemo(() => {
    const map = new Map<string, WeeklyEditionSource>();
    if (edition?.sources) {
      for (const s of edition.sources) {
        map.set(s.id, s);
      }
    }
    return map;
  }, [edition]);

  const handleToggleBookmark = async () => {
    if (!edition) return;
    if (!user) {
      setBookmarkMessage('Sign in to your Student Hub account to bookmark editions.');
      setTimeout(() => setBookmarkMessage(''), 4000);
      return;
    }

    const headers = await getScholarAuthHeaders();
    const isSaved = bookmarkedIds.has(edition.id);

    if (isSaved) {
      const res = await safeFetchJson(`/api/weekly-edition/bookmarks/${encodeURIComponent(edition.id)}`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        const next = new Set(bookmarkedIds);
        next.delete(edition.id);
        setBookmarkedIds(next);
        setBookmarkMessage('Removed from saved editions.');
      }
    } else {
      const res = await safeFetchJson('/api/weekly-edition/bookmarks', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ editionId: edition.id }),
      });
      if (res.ok) {
        const next = new Set(bookmarkedIds);
        next.add(edition.id);
        setBookmarkedIds(next);
        setBookmarkMessage('Saved to your Student Hub bookmarks.');
      }
    }
    setTimeout(() => setBookmarkMessage(''), 3500);
  };

  const handleShareEdition = async () => {
    const shareUrl = window.location.href;
    const shareTitle = edition ? `BioScience Weekly #${edition.issueNumber}: ${edition.title}` : 'BioScience Weekly';
    const shareText = edition?.subtitle || 'The Weekly Science Brief — Biology is moving. Keep up.';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch {
        // User cancelled or share unsupported in iframe -> fall back cleanly to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2600);
    } catch {
      setShareCopied(false);
    }
  };

  const scrollToSection = (key: string) => {
    const el = document.getElementById(`section-${key}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const renderSectionSourcesInline = (sec: WeeklyEditionSection) => {
    const attached = (sec.sourceIds || [])
      .map((id) => sourceLookup.get(id))
      .filter((s): s is WeeklyEditionSource => Boolean(s));

    if (attached.length === 0) return null;

    return (
      <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
        <span className="uppercase tracking-[0.14em] text-[10px] font-bold text-slate-500 dark:text-slate-400">
          Section Sources:
        </span>
        {attached.map((src, idx) => (
          <span key={src.id} className="inline-flex items-center gap-1.5">
            {isSafeExternalHref(src.url) ? (
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-800 dark:text-teal-300 hover:underline font-medium inline-flex items-center gap-1"
              >
                <span>
                  [{idx + 1}] {src.publisherOrJournal}
                  {src.isPreprint ? ' (Preprint)' : src.isPressRelease ? ' (Press Release)' : ''}
                </span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ) : (
              <span>
                [{idx + 1}] {src.publisherOrJournal}
              </span>
            )}
          </span>
        ))}
      </div>
    );
  };

  const renderStructuredSection = (sec: WeeklyEditionSection) => {
    const meta = sec.metadata || {};

    return (
      <section
        key={sec.id}
        id={`section-${sec.sectionKey}`}
        className="scroll-mt-28 py-10 sm:py-12 border-b border-slate-200 dark:border-slate-800 last:border-b-0"
      >
        {/* Unboxed editorial section header */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold tracking-[0.2em] text-teal-800 dark:text-teal-300">
              SECTION {sec.sectionNumber}
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-slate-500 dark:text-slate-400">
              {sec.label}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {sec.verificationStatus === 'verified'
              ? 'Cross-checked against collected sources'
              : sec.verificationStatus === 'no_verified_data'
              ? 'Verification notice active'
              : 'Editorial review noted'}
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold text-[#0B192C] dark:text-slate-50 tracking-tight leading-snug mb-2">
          {sec.title}
        </h2>
        {sec.subtitle && (
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
            {sec.subtitle}
          </p>
        )}

        {/* Section-specific curated editorial blocks */}
        {sec.sectionKey === '01_big_discovery' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-y border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Original Source</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{meta.originalSource || 'Verified Journal Source'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Publication Date</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{meta.publicationDate || formatEditorialDate(edition?.publishedAt)}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Institution</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{meta.researchInstitution || 'Leading Research Group'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Research Team</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{meta.researchTeam || 'Listed in primary paper'}</div>
              </div>
            </div>

            {renderCleanParagraphs(sec.bodyMarkdown || sec.summary)}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {meta.scientificBackground && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Scientific Background
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{meta.scientificBackground}</p>
                </div>
              )}
              {meta.howStudyConducted && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Study Conduct &amp; Approach
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{meta.howStudyConducted}</p>
                </div>
              )}
              {meta.mainFindings && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Main Findings
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{meta.mainFindings}</p>
                </div>
              )}
              {meta.whyItMatters && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Why It Matters for Biotechnology
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{meta.whyItMatters}</p>
                </div>
              )}
            </div>

            {(meta.studentTakeaway || meta.limitations) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {meta.studentTakeaway && (
                  <div className="p-5 bg-[#0B192C] text-slate-100 rounded-sm">
                    <h3 className="text-[11px] uppercase tracking-[0.16em] font-bold text-teal-300 mb-2">
                      Student Takeaway (BSc / MSc / PhD)
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-200">{meta.studentTakeaway}</p>
                  </div>
                )}
                {meta.limitations && (
                  <div className="p-5 bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
                    <h3 className="text-[11px] uppercase tracking-[0.16em] font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Methodological Limitations &amp; Caveats
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{meta.limitations}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {sec.sectionKey === '02_research_spotlight' && (
          <div className="space-y-6">
            <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm space-y-3">
              {meta.paperTitle && (
                <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">{meta.paperTitle}</h3>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                {meta.authorsOrTeam && <span>Authors: {meta.authorsOrTeam}</span>}
                {meta.journalOrSource && <span>· Journal: {meta.journalOrSource}</span>}
                {meta.publicationDate && <span>· Published: {meta.publicationDate}</span>}
              </div>
              {meta.doi && (
                <div className="text-xs pt-1">
                  <span className="text-slate-500 dark:text-slate-400 mr-2">DOI / Identifier:</span>
                  {isSafeExternalHref(meta.doiUrl) ? (
                    <a
                      href={meta.doiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-teal-800 dark:text-teal-300 hover:underline inline-flex items-center gap-1"
                    >
                      <span>{meta.doi}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="font-mono text-slate-800 dark:text-slate-200">{meta.doi}</span>
                  )}
                </div>
              )}
            </div>

            {renderCleanParagraphs(sec.bodyMarkdown || sec.summary)}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {meta.studyDesign && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h4 className="text-xs uppercase tracking-[0.14em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Study Design
                  </h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{meta.studyDesign}</p>
                </div>
              )}
              {meta.methodsOverview && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h4 className="text-xs uppercase tracking-[0.14em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                    Methods Overview
                  </h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{meta.methodsOverview}</p>
                </div>
              )}
              {Array.isArray(meta.keyStrengths) && meta.keyStrengths.length > 0 && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h4 className="text-xs uppercase tracking-[0.14em] font-bold text-slate-900 dark:text-slate-100 mb-2">
                    Key Strengths
                  </h4>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {meta.keyStrengths.map((item: string, i: number) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {Array.isArray(meta.limitations) && meta.limitations.length > 0 && (
                <div className="p-5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <h4 className="text-xs uppercase tracking-[0.14em] font-bold text-slate-900 dark:text-slate-100 mb-2">
                    Critical Limitations
                  </h4>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {meta.limitations.map((item: string, i: number) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {meta.studentTakeaway && (
              <div className="p-5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm text-sm text-slate-800 dark:text-slate-200">
                <strong className="uppercase tracking-[0.12em] text-xs text-teal-800 dark:text-teal-300 block mb-1">
                  Key Takeaway for Students
                </strong>
                {meta.studentTakeaway}
              </div>
            )}
          </div>
        )}

        {sec.sectionKey === '03_breakthrough_explained' && (
          <div className="space-y-6">
            {renderCleanParagraphs(sec.bodyMarkdown || sec.summary)}

            <ScientificMechanismDiagram
              diagramType={meta.diagramType}
              caption={meta.visualDiagramCaption}
            />

            {Array.isArray(meta.stepByStepBreakdown) && meta.stepByStepBreakdown.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-teal-800 dark:text-teal-300">
                  Step-by-Step Mechanism Breakdown
                </h3>
                <ol className="space-y-3">
                  {meta.stepByStepBreakdown.map((step: string, idx: number) => (
                    <li
                      key={idx}
                      className="flex gap-4 p-4 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-sm"
                    >
                      <span className="font-mono text-xs font-bold text-teal-800 dark:text-teal-300 pt-0.5 shrink-0">
                        0{idx + 1}
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {Array.isArray(meta.technicalTerms) && meta.technicalTerms.length > 0 && (
              <div>
                <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-slate-800 dark:text-slate-200 mb-3">
                  Technical Terms Simplified
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {meta.technicalTerms.map((t: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm"
                    >
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{t.term}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{t.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(meta.realWorldApplications) && meta.realWorldApplications.length > 0 && (
              <div className="p-5 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-sm">
                <h3 className="text-xs uppercase tracking-[0.15em] font-bold text-teal-800 dark:text-teal-300 mb-2">
                  Real-World Applications
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {meta.realWorldApplications.map((appItem: string, idx: number) => (
                    <li key={idx}>{appItem}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {sec.sectionKey === '04_industry_watch' && (
          <div className="space-y-6">
            {renderCleanParagraphs(sec.bodyMarkdown || sec.summary)}
            {Array.isArray(meta.updates) && meta.updates.length > 0 && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {meta.updates.map((u: any, idx: number) => (
                  <div key={idx} className="py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="text-[11px] uppercase tracking-[0.14em] text-teal-800 dark:text-teal-300 font-semibold">
                        {u.companyOrAgency} · {u.category || 'Biotech Update'}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">{u.title}</h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{u.summary}</p>
                      {u.scientificContext && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Scientific context: {u.scientificContext}
                        </p>
                      )}
                    </div>
                    {isSafeExternalHref(u.sourceUrl) && (
                      <a
                        href={u.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>{u.sourceLabel || 'Verify Source'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {sec.sectionKey === '05_student_corner' && (
          <div className="space-y-6">
            {renderCleanParagraphs(sec.bodyMarkdown)}

            {meta.opportunitiesFound && Array.isArray(meta.opportunities) && meta.opportunities.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {meta.opportunities.map((opp: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-teal-800 dark:text-teal-300">
                        {opp.opportunityType || 'Academic Opportunity'} · {opp.sourceStatus || 'Verified'}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">{opp.title}</h3>
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-400">{opp.institution}</div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        <strong>Eligibility:</strong> {opp.eligibility}
                      </p>
                      <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1 pt-1">
                        {opp.stipendOrFunding && <span>Stipend/Funding: {opp.stipendOrFunding}</span>}
                        {opp.deadline && <span>Deadline: {opp.deadline}</span>}
                      </div>
                    </div>
                    {isSafeExternalHref(opp.officialUrl) && (
                      <a
                        href={opp.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-300 hover:underline pt-2 border-t border-slate-100 dark:border-slate-800"
                      >
                        <span>Official Application / Notice</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
                <div className="text-xs uppercase tracking-[0.14em] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Weekly Opportunity Verification Status
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200">
                  {meta.verificationStatement ||
                    "No sufficiently verified opportunity was confirmed for this week's verification window."}
                </p>
                <Link
                  to="/internships"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline"
                >
                  <span>Browse Active Verified Opportunities Archive</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        )}

        {sec.sectionKey === '06_tool_of_the_week' && (
          <div className="space-y-6">
            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-teal-800 dark:text-teal-300 font-semibold">
                    {meta.category || 'Bioinformatics Resource'} · {meta.pricingModel || 'Verified Licensing'}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {meta.toolName || sec.title}
                  </h3>
                  {meta.maintainedBy && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Maintained by {meta.maintainedBy}
                    </div>
                  )}
                </div>

                {isSafeExternalHref(meta.officialUrl) && (
                  <a
                    href={meta.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 text-xs font-bold bg-[#0B192C] text-white dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 rounded-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Open Official Tool</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {meta.pricingDetails && (
                <p className="text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <strong>Licensing &amp; Access:</strong> {meta.pricingDetails}
                </p>
              )}

              {renderCleanParagraphs(sec.bodyMarkdown || sec.summary)}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                {Array.isArray(meta.keyCapabilities) && meta.keyCapabilities.length > 0 && (
                  <div>
                    <h4 className="text-xs uppercase tracking-[0.14em] font-bold text-slate-800 dark:text-slate-200 mb-2">
                      Key Capabilities
                    </h4>
                    <ul className="list-disc pl-4 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {meta.keyCapabilities.map((c: string, i: number) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {Array.isArray(meta.beginnerSteps) && meta.beginnerSteps.length > 0 && (
                  <div>
                    <h4 className="text-xs uppercase tracking-[0.14em] font-bold text-slate-800 dark:text-slate-200 mb-2">
                      How to Get Started
                    </h4>
                    <ol className="list-decimal pl-4 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {meta.beginnerSteps.map((st: string, i: number) => (
                        <li key={i}>{st}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              {meta.practicalExample && (
                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  <strong className="uppercase tracking-[0.12em] block mb-1 text-teal-800 dark:text-teal-300">
                    Practical Workflow Example
                  </strong>
                  {meta.practicalExample}
                </div>
              )}
            </div>
          </div>
        )}

        {sec.sectionKey === '07_weekly_challenge' && (
          <div className="p-6 sm:p-8 bg-[#0B192C] text-slate-100 rounded-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-teal-300">
              <span className="uppercase tracking-[0.16em] font-bold">
                {meta.challengeType || 'Scientific Reasoning Challenge'}
              </span>
              <span className="text-slate-300">Level: {meta.difficulty || 'MSc / CSIR-NET'}</span>
            </div>

            {meta.scientificContext && (
              <p className="text-sm text-slate-300 leading-relaxed">{meta.scientificContext}</p>
            )}

            <div className="p-5 bg-slate-900/80 border border-slate-700/80 rounded-sm">
              <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-2">Problem Statement</div>
              <p className="text-base sm:text-lg font-semibold text-white leading-relaxed">
                {meta.questionPrompt || sec.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setRevealChallengeAnswer((v) => !v)}
                className="px-4 py-2 text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white rounded-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {revealChallengeAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{revealChallengeAnswer ? 'Hide Solution' : 'Reveal Answer'}</span>
              </button>

              {meta.hint && (
                <button
                  type="button"
                  onClick={() => setShowChallengeHint((v) => !v)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-600 text-slate-200 hover:bg-slate-800 rounded-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-teal-300" />
                  <span>{showChallengeHint ? 'Hide Hint' : 'Show Hint'}</span>
                </button>
              )}
            </div>

            {showChallengeHint && meta.hint && (
              <div className="p-4 bg-slate-900/60 border border-slate-700 text-xs text-slate-200 leading-relaxed rounded-sm">
                <strong className="text-teal-300 uppercase tracking-wider mr-2">Hint:</strong>
                {meta.hint}
              </div>
            )}

            {revealChallengeAnswer && (
              <div className="p-5 bg-slate-900 border border-teal-700/60 rounded-sm space-y-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-teal-300 font-bold mb-1">
                    Verified Answer
                  </div>
                  <p className="text-sm font-semibold text-white leading-relaxed">{meta.answer}</p>
                </div>
                {meta.explanation && (
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-slate-400 font-bold mb-1">
                      Detailed Scientific Explanation
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{meta.explanation}</p>
                  </div>
                )}
                {meta.learningObjective && (
                  <div className="pt-2 border-t border-slate-800 text-xs text-slate-400">
                    <strong>Learning Objective:</strong> {meta.learningObjective}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {renderSectionSourcesInline(sec)}
      </section>
    );
  };

  const activeCoverUrl = edition?.coverImageUrl || defaultEditorialCover;

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Reading Progress Indicator */}
      {edition && (
        <div
          className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-transparent pointer-events-none"
          role="progressbar"
          aria-valuenow={readingProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Weekly edition reading progress"
        >
          <div
            className="h-full bg-teal-600 dark:bg-teal-400 transition-[width] duration-150"
            style={{ width: `${readingProgress}%` }}
          />
        </div>
      )}

      {/* Subtle Live or Delayed Publication Notice Bar */}
      {notification && (
        <div
          className={`border-b px-4 py-2 text-xs ${
            notification.type === 'delayed' || notification.type === 'failed'
              ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
              : 'bg-[#0B192C] border-slate-800 text-slate-200'
          }`}
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="uppercase tracking-[0.16em] text-[10px] font-bold text-teal-400">
                {notification.type === 'delayed' ? 'Verification Notice' : 'Current Dispatch'}
              </span>
              <span className="text-slate-500">·</span>
              <span className="font-semibold">{notification.headline}</span>
              <span className="hidden sm:inline text-slate-400">— {notification.message}</span>
            </div>
            {notification.issueNumber && !routeIssueParam && (
              <span className="text-[11px] font-mono text-teal-300">Issue #{String(notification.issueNumber).padStart(2, '0')}</span>
            )}
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Compact Editorial Masthead */}
        <header className="border-b-2 border-[#0B192C] dark:border-slate-700 pb-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.26em] font-bold text-teal-800 dark:text-teal-300">
                BIOSCIENCE MASTERY
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0B192C] dark:text-white mt-1">
                THE WEEKLY / SCIENCE EDITION
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
                BioScience Weekly · The Weekly Science Brief — <span className="italic">Biology is moving. Keep up.</span>
              </p>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right space-y-1">
              <div>Every Tuesday · 06:00–07:00 IST</div>
              <div>For BSc, MSc, PhD Scholars &amp; Biotech Researchers</div>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="py-24 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
              Loading BioScience Weekly Edition...
            </p>
          </div>
        ) : edition ? (
          <>
            {/* Zero-pill Issue Metadata Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 mb-8">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                  ISSUE #{String(edition.issueNumber).padStart(2, '0')}
                </span>
                <span>·</span>
                <span>{formatEditorialDate(edition.publishedAt || edition.createdAt)}</span>
                <span>·</span>
                <span>{edition.editionWeekLabel}</span>
                <span>·</span>
                <span>{edition.readingTimeMinutes} min read</span>
                <span>·</span>
                <span className="text-teal-800 dark:text-teal-300 font-semibold">{edition.aiCuratedLabel}</span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      bookmarkedIds.has(edition.id) ? 'fill-teal-700 text-teal-700 dark:fill-teal-400 dark:text-teal-400' : ''
                    }`}
                  />
                  <span>{bookmarkedIds.has(edition.id) ? 'Saved' : 'Save Edition'}</span>
                </button>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={handleShareEdition}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0"
                >
                  {shareCopied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{shareCopied ? 'Link Copied' : 'Share'}</span>
                </button>
              </div>
            </div>

            {bookmarkMessage && (
              <div className="mb-6 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between">
                <span>{bookmarkMessage}</span>
                {!user && (
                  <Link to="/login" className="text-teal-800 dark:text-teal-300 font-bold hover:underline">
                    Log In →
                  </Link>
                )}
              </div>
            )}

            {/* Magazine Cover Spread */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-slate-200 dark:border-slate-800">
              <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="text-[11px] uppercase tracking-[0.18em] font-bold text-teal-800 dark:text-teal-300">
                    {edition.researchCategory}
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-[#0B192C] dark:text-white leading-[1.16] tracking-tight">
                    {edition.title}
                  </h2>
                  <p className="text-lg text-slate-700 dark:text-slate-300 leading-relaxed">
                    {edition.subtitle}
                  </p>
                  <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                    {edition.editorialIntro}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection('01_big_discovery')}
                    className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-bold uppercase tracking-[0.14em] rounded-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Read This Edition</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVerificationPanel((v) => !v)}
                    className="px-4 py-2.5 border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 rounded-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>About AI Verification</span>
                    {showVerificationPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Cover Illustration & Editorial Issue Highlights Rail */}
              <div className="lg:col-span-5 space-y-5">
                <figure className="border border-slate-200 dark:border-slate-800 bg-[#0B192C] rounded-sm overflow-hidden">
                  <img
                    src={activeCoverUrl}
                    alt={edition.title}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.src !== defaultEditorialCover) {
                        img.src = defaultEditorialCover;
                      }
                    }}
                    className="w-full aspect-video object-cover"
                  />
                  <figcaption className="px-3.5 py-2 text-[11px] text-slate-300 flex items-center justify-between border-t border-slate-800">
                    <span>{edition.coverImageCaption || `Issue #${edition.issueNumber} Cover Plate`}</span>
                    <span className="font-mono text-teal-300">{edition.editionWeekKey}</span>
                  </figcaption>
                </figure>

                <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <div className="text-[10px] uppercase tracking-[0.18em] font-bold text-slate-500 dark:text-slate-400 mb-3">
                    In This Brief (7 Sections)
                  </div>
                  <ul className="space-y-2 text-xs">
                    {edition.sections.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => scrollToSection(s.sectionKey)}
                          className="w-full text-left flex items-baseline gap-2.5 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 transition-colors"
                        >
                          <span className="font-mono text-[11px] font-bold text-teal-800 dark:text-teal-300 shrink-0">
                            {s.sectionNumber}
                          </span>
                          <span className="truncate font-medium">{s.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Expandable About AI Verification Drawer */}
            {showVerificationPanel && (
              <div className="my-6 p-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-sm space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B192C] dark:text-white">
                      Multi-Stage Verification &amp; Source Audit Log
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {edition.aiDisclosureText}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVerificationPanel(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-y border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Sources Checked</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {edition.verificationSummary?.accessibleSourcesCount ?? 0} accessible / {edition.verificationSummary?.totalSourcesChecked ?? edition.sources.length} total
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Verification Passes Completed</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {edition.verificationSummary?.passesCompleted?.length || edition.verificationLogs?.length || 0} stages
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Audit Timestamp</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatEditorialDate(edition.verificationSummary?.verifiedAt || edition.updatedAt)}
                    </span>
                  </div>
                </div>

                {Array.isArray(edition.verificationSummary?.warnings) && edition.verificationSummary.warnings.length > 0 && (
                  <div className="space-y-1 text-xs text-amber-800 dark:text-amber-300">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Editorial Caveats &amp; Notices</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1">
                      {edition.verificationSummary.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Sticky Anchor Navigation Across the 7 Weekly Sections */}
            <nav
              aria-label="Weekly Edition Section Anchors"
              className="sticky top-16 z-30 bg-[#FAF9F6]/95 dark:bg-slate-950/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 py-2.5 my-2 overflow-x-auto no-scrollbar"
            >
              <div className="flex items-center gap-2 min-w-max">
                {edition.sections.map((sec) => {
                  const isActive = activeSectionKey === sec.sectionKey;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => scrollToSection(sec.sectionKey)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#0B192C] text-white dark:bg-teal-600 dark:text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {SECTION_LABELS_SHORT[sec.sectionKey] || `${sec.sectionNumber} ${sec.label}`}
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Main 7-Section Editorial Reading Stream */}
            <article className="max-w-4xl">
              {edition.sections.map((sec) => renderStructuredSection(sec))}
            </article>

            {/* AI Disclosure Notice + Consolidated Sources & Further Reading Footer */}
            <section className="mt-12 pt-8 border-t-2 border-slate-200 dark:border-slate-800 space-y-8">
              <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="uppercase tracking-[0.14em] text-[#0B192C] dark:text-white block mb-1">
                  Editorial &amp; AI Transparency Notice
                </strong>
                {edition.aiDisclosureText}
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#0B192C] dark:text-white mb-4 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-teal-800 dark:text-teal-300" />
                  <span>Sources &amp; Further Reading</span>
                </h2>
                {edition.sources.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No external source URLs recorded for this draft.
                  </p>
                ) : (
                  <ol className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                    {edition.sources.map((src, idx) => (
                      <li key={src.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            [{idx + 1}] {src.title}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2">
                            <span>{src.publisherOrJournal}</span>
                            <span>·</span>
                            <span>{SOURCE_TYPE_LABELS[src.sourceType] || src.sourceType}</span>
                            {src.publicationDate && (
                              <>
                                <span>·</span>
                                <span>{src.publicationDate}</span>
                              </>
                            )}
                            {src.doi && (
                              <>
                                <span>·</span>
                                <span className="font-mono">DOI: {src.doi}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {isSafeExternalHref(src.url) && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-teal-800 dark:text-teal-300 hover:underline font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <span>Visit Source</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>
          </>
        ) : (
          /* Authentic Empty / Pre-Publication State (Never faked with pretend editions) */
          <section className="py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 border-b border-slate-200 dark:border-slate-800">
            <div className="lg:col-span-7 space-y-5">
              <div className="text-[11px] uppercase tracking-[0.2em] font-bold text-teal-800 dark:text-teal-300">
                Editorial Schedule Status
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B192C] dark:text-white leading-snug">
                {errorMsg || 'First Weekly Science Edition Awaits Verified Publication'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                BioScience Weekly autonomously collects primary literature from peer-reviewed journals, official institutional portals, and verified bioinformatics documentation every Tuesday morning (06:00–07:00 IST). Editions are only published once multi-stage verification checks succeed.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                    Next Scheduled Window
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>{nextScheduledIst || 'Every Tuesday · 06:00 IST'}</span>
                  </div>
                </div>
                <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                    Editorial Structure
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>7 Structured Scientific Sections</span>
                  </div>
                </div>
              </div>

              {routeIssueParam && (
                <button
                  type="button"
                  onClick={() => navigate('/weekly-edition')}
                  className="px-4 py-2 text-xs font-bold bg-[#0B192C] text-white dark:bg-teal-600 rounded-sm inline-flex items-center gap-2"
                >
                  <span>Return to Latest Edition View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="border border-slate-200 dark:border-slate-800 bg-[#0B192C] rounded-sm overflow-hidden">
                <img
                  src={defaultEditorialCover}
                  alt="BioScience Weekly Editorial Plate"
                  className="w-full aspect-video object-cover"
                />
                <div className="p-4 text-xs text-slate-300 border-t border-slate-800">
                  7 recurring sections: The Big Discovery · Research Spotlight · Breakthrough Explained · Industry Watch · Student Corner · Tool of the Week · Weekly Challenge.
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Permanent Searchable & Filterable Archive of Previous Editions */}
        <section className="mt-14 pt-10 border-t-2 border-[#0B192C] dark:border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] font-bold text-teal-800 dark:text-teal-300">
                Permanent Archive
              </div>
              <h2 className="text-2xl font-bold text-[#0B192C] dark:text-white mt-1">
                Previous Weekly Science Editions
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {archiveItems.length} published {archiveItems.length === 1 ? 'edition' : 'editions'} indexed
            </div>
          </div>

          {/* Archive Search & Facet Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headlines, topics, pathways..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-700"
              />
            </div>

            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              aria-label="Filter archive by year"
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-900 dark:text-white"
            >
              <option value="">All Years</option>
              {facets.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              aria-label="Filter archive by month"
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-900 dark:text-white"
            >
              <option value="">All Months</option>
              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => (
                <option key={m} value={m}>
                  Month {m}
                </option>
              ))}
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Filter archive by research category"
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm text-xs text-slate-900 dark:text-white"
            >
              <option value="all">All Categories</option>
              {facets.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {facets.topics.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Filter className="w-3 h-3" />
                <span>Topics:</span>
              </span>
              <button
                type="button"
                onClick={() => setFilterTopic('all')}
                className={`hover:underline ${filterTopic === 'all' ? 'font-bold text-teal-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
              >
                All
              </button>
              {facets.topics.slice(0, 10).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterTopic(t)}
                  className={`hover:underline ${filterTopic === t ? 'font-bold text-teal-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          {archiveLoading ? (
            <div className="py-8 text-xs text-slate-500">Searching edition archive...</div>
          ) : archiveItems.length === 0 ? (
            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span>No archived issues match the selected filters yet.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              {archiveItems.map((item) => (
                <div
                  key={item.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                      <span className="font-mono font-bold text-[#0B192C] dark:text-white">
                        ISSUE #{String(item.issueNumber).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span>{item.editionWeekLabel}</span>
                      <span>·</span>
                      <span className="text-teal-800 dark:text-teal-300 font-semibold">{item.researchCategory}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {item.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{item.readingTimeMinutes} min</span>
                    </span>
                    <Link
                      to={`/weekly-edition/${item.issueNumber}`}
                      className="px-3.5 py-2 text-xs font-bold bg-[#0B192C] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white rounded-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <span>Open Issue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
