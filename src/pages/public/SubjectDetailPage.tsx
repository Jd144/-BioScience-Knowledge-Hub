import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { CORE_SUBJECTS } from '../../data/subjectsData.ts';
import type { Subject } from '../../types/index.ts';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { getSubjectDisplayUnits, getActualSubjectCounts, getSubjectStudyMeta } from '../../utils/subjectCounts.ts';
import { formatPlural } from '../../utils/opportunityStatus.ts';
import { MathFormula } from '../../components/common/MathFormula.tsx';
import { ArrowLeft, ArrowRight, CheckCircle2, GraduationCap, FileText, ExternalLink, Clock, Award } from 'lucide-react';

interface PublicArticleSummary {
  id: string;
  slug: string;
  title: string;
  subjectSlug: string;
  topicSlug?: string;
  summary: string;
  content: string;
  sourceUrl?: string;
  lastVerifiedDate: string;
  author: string;
}

export const SubjectDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { language } = useLanguage();
  const { ecosystem } = useSiteConfig();

  const staticMatch = CORE_SUBJECTS.find((s) => s.slug === slug) || null;
  const [subject, setSubject] = useState<Subject | null>(staticMatch);
  const [loading, setLoading] = useState<boolean>(!staticMatch);
  const [publishedArticles, setPublishedArticles] = useState<PublicArticleSummary[]>([]);

  useEffect(() => {
    setSubject(CORE_SUBJECTS.find((s) => s.slug === slug) || null);
    if (!slug) {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      safeFetchJson<Subject & { units?: any[] }>(`/api/public/subjects/${encodeURIComponent(slug)}`, { cache: 'no-store' }),
      safeFetchJson<{ articles: PublicArticleSummary[] }>(
        `/api/public/articles?subjectSlug=${encodeURIComponent(slug)}`,
        { cache: 'no-store' }
      ),
    ])
      .then(([subRes, artRes]) => {
        if (!active) return;
        if (subRes.ok && subRes.data) {
          setSubject(subRes.data);
        } else if (subRes.status === 404) {
          setSubject(null);
        }
        if (artRes.ok && artRes.data && Array.isArray(artRes.data.articles)) {
          setPublishedArticles(artRes.data.articles);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-xs text-slate-500">
        Loading subject syllabus...
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900">Subject Not Found</h2>
        <p className="text-xs text-slate-500 mt-2">The requested biotechnology subject does not exist or is currently unpublished.</p>
        <Link to="/subjects" className="mt-4 inline-block text-xs text-cyan-700 underline">
          ← Return to Subjects Directory
        </Link>
      </div>
    );
  }

  // Build authoritative display units and synced counts
  const displayUnits = getSubjectDisplayUnits(subject as Subject & { units?: any[] }, language);
  const { unitsCount, topicsCount } = getActualSubjectCounts(subject as Subject & { units?: any[] });
  const studyMeta = getSubjectStudyMeta(subject as Subject & { units?: any[] });

  const objectives = subject.learningObjectives?.[language === 'hinglish' ? 'hinglish' : 'en'] || [];
  const masteryExamsUrl = ecosystem.examsPortal;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/subjects" className="hover:text-slate-900 flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Subjects
        </Link>
        <span>/</span>
        <span className="text-slate-900 font-medium">{subject.name.en}</span>
      </div>

      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-700 font-bold">
          <span>SUBJECT {String(subject.orderIndex || 1).padStart(2, '0')}</span>
          <span>·</span>
          <span>{formatPlural(unitsCount, 'UNIT').toUpperCase()}</span>
          <span>·</span>
          <span>{formatPlural(topicsCount, 'TOPIC').toUpperCase()}</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {language === 'hinglish' ? subject.name.hinglish : subject.name.en}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-4xl">
          {language === 'hinglish' ? subject.overview?.hinglish || subject.overview?.en : subject.overview?.en}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            Est. ~{studyMeta.totalReadTimeMin} min total ({studyMeta.avgReadTimeMin} min/topic)
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
              studyMeta.examWeightage === 'High'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            CSIR-NET / GATE Weightage: {studyMeta.examWeightage}
          </span>
        </div>
      </div>

      {/* Learning Objectives Grid */}
      {objectives.length > 0 && (
        <div className="bg-white p-6 rounded-xl border border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
            Core Academic Learning Objectives
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {objectives.map((obj: string, i: number) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                <CheckCircle2 className="w-4 h-4 text-cyan-600 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-700 leading-relaxed">{obj}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Formulas Section */}
      {subject.keyFormulas && subject.keyFormulas.length > 0 && (
        <div className="bg-slate-900 text-white p-6 rounded-xl border border-slate-800">
          <h2 className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-semibold mb-3">
            Essential Quantitative Equations & Kinetics
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subject.keyFormulas.map((form: any, i: number) => (
              <div key={i} className="p-4 bg-slate-800/80 rounded-lg border border-slate-700">
                <div className="text-xs font-semibold text-slate-200">{form.name}</div>
                <div className="text-cyan-300 text-sm my-2 py-3 px-3.5 bg-slate-950/60 rounded overflow-x-auto overflow-y-hidden">
                  <MathFormula formula={form.formula} />
                </div>
                <div className="text-[11px] text-slate-400">
                  {language === 'hinglish' ? form.description.hinglish : form.description.en}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Units & Topics Hierarchy */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Units & Chapter Syllabus Breakdown
          </h2>
          <span className="text-xs text-slate-500">
            A–Z Topic Hierarchy
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {displayUnits.map((unit: any) => (
            <div key={unit.unitNum} className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mb-1">
                <span>UNIT {String(unit.unitNum).padStart(2, '0')}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                {unit.title}
              </h3>
              {unit.topics.length === 0 ? (
                <p className="text-xs text-slate-400 italic">Topics for this unit are being curated.</p>
              ) : (
                <ul className="space-y-2.5">
                  {unit.topics.map((t: any, idx: number) => (
                    <li key={t.slug || idx}>
                      <Link
                        to={`/subjects/${subject.slug}/${t.slug}`}
                        className="p-3 rounded-xl border border-slate-100 hover:border-cyan-200 bg-slate-50/70 hover:bg-cyan-50/40 hover:-translate-y-0.5 hover:shadow-xs transition-all flex items-center justify-between gap-3 group"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-semibold text-slate-800 group-hover:text-cyan-800 transition-colors leading-snug">
                            {t.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 font-medium">
                              <Clock className="w-2.5 h-2.5 text-slate-400" />
                              {t.readTimeMin || 14} min read
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border ${
                                t.examWeightage === 'High'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              CSIR-NET / GATE: {t.examWeightage || 'High'}
                            </span>
                          </div>
                        </div>
                        <span className="text-xs text-cyan-700 font-semibold flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
                          <span>Read</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Published Subject Articles from Editorial CMS */}
      {publishedArticles.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-cyan-700" />
              <span>Published Study Articles & Briefings</span>
            </h2>
            <span className="text-xs text-slate-500 font-mono">{publishedArticles.length} Published</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {publishedArticles.map((art) => (
              <div key={art.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                  <span>By {art.author}</span>
                  <span>Verified {art.lastVerifiedDate}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{art.title}</h3>
                {art.summary && <p className="text-xs text-slate-600 leading-relaxed">{art.summary}</p>}
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{art.content}</p>
                <div className="pt-2 flex items-center justify-between text-xs">
                  {art.topicSlug ? (
                    <Link to={`/subjects/${subject.slug}/${art.topicSlug}`} className="text-cyan-700 font-semibold hover:underline">
                      Open Related Topic →
                    </Link>
                  ) : (
                    <span />
                  )}
                  {art.sourceUrl && (
                    <a
                      href={art.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-cyan-700 inline-flex items-center gap-1"
                    >
                      <span>Source Reference</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BioScience Mastery Practice Bridge */}
      {ecosystem.activeFlags?.examsPortal !== false && (
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-6 text-white border border-cyan-500/30 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold">
                Cross-Platform Learning Bridge
              </span>
            </div>
            <h3 className="text-base font-bold text-white">
              Practice {subject.name.en} for National Examinations
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Apply {subject.name.en} concepts to high-yield competitive question patterns, worked solutions, and mock exam assessments on BioScience Mastery.
            </p>
          </div>

          <a
            href={masteryExamsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <GraduationCap className="w-4 h-4 text-slate-950" />
            <span>Practice on BioScience Mastery →</span>
          </a>
        </div>
      )}

      {/* Academic References */}
      {subject.references && subject.references.length > 0 && (
        <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">
            Verified Academic Literature & Textbooks
          </h3>
          <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
            {subject.references.map((ref: any, idx: number) => (
              <li key={idx}>
                <span className="font-medium text-slate-800">{ref.citation}</span>
                {ref.year && <span className="text-slate-400 ml-1">({ref.year})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
