import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { CORE_SUBJECTS } from '../../data/subjectsData.ts';
import type { Subject } from '../../types/index.ts';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { getActualSubjectCounts, getSubjectStudyMeta } from '../../utils/subjectCounts.ts';
import { formatPlural } from '../../utils/opportunityStatus.ts';
import { Search, ArrowRight, Clock, Award } from 'lucide-react';

export const SubjectsPage: React.FC = () => {
  const { language, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [search, setSearch] = useState(initialQuery);
  const [subjects, setSubjects] = useState<Subject[]>(CORE_SUBJECTS);

  useEffect(() => {
    let active = true;
    safeFetchJson<{ subjects: Subject[] }>('/api/public/subjects', { cache: 'no-store' })
      .then((res) => {
        if (active && res.ok && res.data && Array.isArray(res.data.subjects)) {
          const sorted = [...res.data.subjects].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
          setSubjects(sorted);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredSubjects = subjects.filter((sub) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      sub.name.en.toLowerCase().includes(q) ||
      sub.name.hinglish.toLowerCase().includes(q) ||
      sub.description.en.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Page Header */}
      <div className="max-w-3xl">
        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
          {t('Knowledge Base Directory', 'Knowledge Base Directory (Bilingual)')}
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {t(`${subjects.length} Core Biotechnology Subjects`, `${subjects.length} Core Biotechnology Subjects`)}
        </h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {t(
            'Comprehensive academic curriculum designed for undergraduate and postgraduate life sciences scholars. Complete with unit breakdowns, mechanisms, equations, and verified references.',
            'B.Sc. aur M.Sc. students ke liye complete subject curriculum. Har subject me units, chapters, molecular mechanisms, aur standard textbook references included hain.'
          )}
        </p>
      </div>

      {/* Search Input Bar */}
      <div className="max-w-md relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Filter subjects or terms...', 'Subjects filter karein...')}
          className="w-full pl-10 pr-4 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white"
        />
      </div>

      {/* Grid of Core Subjects */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredSubjects.map((sub) => {
          const objectives = sub.learningObjectives?.[language === 'hinglish' ? 'hinglish' : 'en'] || [];
          const refsCount = Array.isArray(sub.references) ? sub.references.length : 0;
          const { unitsCount, topicsCount } = getActualSubjectCounts(sub as Subject & { units?: any[] });
          const studyMeta = getSubjectStudyMeta(sub as Subject & { units?: any[] });

          return (
            <div
              key={sub.id}
              className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between hover:border-slate-300 hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono text-cyan-700 font-bold bg-cyan-50 px-2 py-0.5 rounded">
                    {String(sub.orderIndex || 1).padStart(2, '0')}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {formatPlural(unitsCount, 'Unit')} · {formatPlural(topicsCount, 'Topic')}
                  </span>
                </div>

                <h2 className="text-base font-bold text-slate-900">
                  <Link to={`/subjects/${sub.slug}`} className="hover:text-cyan-700 transition-colors">
                    {language === 'hinglish' ? sub.name.hinglish : sub.name.en}
                  </Link>
                </h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-3">
                  {language === 'hinglish' ? sub.description.hinglish : sub.description.en}
                </p>

                {/* Read Time & Exam Weightage Badges */}
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                    <Clock className="w-3 h-3 text-slate-500" />
                    ~{studyMeta.avgReadTimeMin} min/topic
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      studyMeta.examWeightage === 'High'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-blue-50 text-blue-800 border-blue-200'
                    }`}
                  >
                    <Award className="w-3 h-3" />
                    CSIR-NET / GATE: {studyMeta.examWeightage}
                  </span>
                </div>

                {objectives.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                      {t('Key Focus Areas:', 'Important Topics:')}
                    </div>
                    <ul className="text-xs text-slate-500 space-y-1">
                      {objectives.slice(0, 2).map((obj: string, i: number) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-cyan-600 mt-0.5">·</span>
                          <span className="line-clamp-1">{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  {formatPlural(refsCount, 'Reference Work')}
                </span>
                <Link
                  to={`/subjects/${sub.slug}`}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <span>{t('Enter Subject', 'Subject Padhein')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
