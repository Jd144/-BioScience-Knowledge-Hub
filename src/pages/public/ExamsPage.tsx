import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { COMPETITIVE_EXAMINATIONS } from '../../data/examsData.ts';
import { GraduationCap, ArrowRight, ShieldCheck, Calendar } from 'lucide-react';

export const ExamsPage: React.FC = () => {
  const { language, t, tr } = useLanguage();
  const { ecosystem, getExamMasteryUrl } = useSiteConfig();
  const [liveExams, setLiveExams] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    safeFetchJson<{ examinations: any[] }>('/api/public/exams', { cache: 'no-store' })
      .then((res) => {
        if (active && res.ok && res.data && Array.isArray(res.data.examinations)) {
          setLiveExams(res.data.examinations);
        }
      })
      .catch((e) => console.warn('Could not load live exam config:', e));
    return () => {
      active = false;
    };
  }, []);

  const mergedExams = useMemo(() => {
    return COMPETITIVE_EXAMINATIONS.map((exam) => {
      const live = liveExams.find((l) => l.code === exam.code);
      const masteryFallback = getExamMasteryUrl(exam.code);
      if (!live) {
        return {
          ...exam,
          masteryUrl: masteryFallback.url,
          masteryActive: masteryFallback.active,
        };
      }
      return {
        ...exam,
        fullName: {
          ...exam.fullName,
          en: live.fullName || exam.fullName.en,
        },
        conductingBody: live.conductingAgency || exam.conductingBody,
        officialWebsite: live.officialPortalUrl || exam.officialWebsite,
        statusNote: live.statusNote || live.importantDatesText || exam.statusNote,
        bulletinEdition: live.verificationDate ? `Verified ${live.verificationDate}` : exam.bulletinEdition,
        examPattern: {
          ...exam.examPattern,
          durationMinutes:
            typeof live.durationMinutes === 'number' && live.durationMinutes > 0
              ? live.durationMinutes
              : exam.examPattern.durationMinutes,
        },
        masteryUrl: live.masteryDestinationUrl || masteryFallback.url,
        masteryActive:
          typeof live.masteryActive === 'boolean' ? live.masteryActive && masteryFallback.active : masteryFallback.active,
      };
    });
  }, [liveExams, getExamMasteryUrl]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
          {tr('exams.badge')}
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {tr('exams.title')}
        </h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {tr('exams.subtitle')}
        </p>
      </div>

      {/* Official Audit & Anti-Speculation Policy Notice */}
      <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-500/30">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
              {t('Official Information Guarantee & Zero Speculation Policy', 'Official Bulletin Guarantee • Zero Speculation Policy')}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              {t(
                'BioScience Hub audits every examination detail directly against official NTA, IIT, and CSIR notifications. We strictly refrain from publishing unverified rumors or guessing test schedules for upcoming 2027 sessions until official public notices are issued.',
                'BioScience Hub sabhi exam details ko directly official NTA, IIT aur CSIR bulletins se verify karta hai. Unofficial blogs ki tarah hum koi bhi tentative ya speculative exam dates publish nahi karte.'
              )}
            </p>
          </div>
        </div>
        <div className="text-xs text-slate-400 font-mono shrink-0 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
          {t('6 Official Portals Verified', '6 Official Portals Verified')}
        </div>
      </div>

      {/* Connected Ecosystem Callout to BioScience Mastery */}
      {ecosystem.activeFlags?.examsPortal !== false && (
        <div className="bg-gradient-to-r from-cyan-950 to-slate-900 border border-cyan-500/40 rounded-2xl p-6 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-[11px] font-mono text-cyan-400 uppercase tracking-wider font-bold">
                {t('Connected Education Ecosystem', 'Connected Education Ecosystem')}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              {tr('exams.practiceBridgeTitle')}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t(
                'While BioScience Hub maintains verified syllabi, official eligibility rules, and academic references, you can prepare with structured question practice, worked examples, and learning modules on BioScience Mastery.',
                'BioScience Hub par verified syllabus aur eligibility guidelines padhein, aur BioScience Mastery par full-length mock tests, PYQs aur structured revision modules practice karein.'
              )}
            </p>
          </div>

          <a
            href={ecosystem.examsPortal}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all shrink-0 shadow-xs"
          >
            <GraduationCap className="w-4 h-4" />
            <span>{t('Launch Mastery Exam Portal →', 'Mastery Exam Portal Kholein →')}</span>
          </a>
        </div>
      )}

      {/* Grid of 6 Examinations */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {mergedExams.map((exam) => (
          <div
            key={exam.code}
            className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between hover:shadow-sm transition-shadow"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-lg font-mono font-bold text-slate-900">
                  {exam.code}
                </span>
                <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> {exam.bulletinEdition ? exam.bulletinEdition : t('Verified', 'Verified')}
                </span>
              </div>

              <h2 className="text-sm font-bold text-slate-900 leading-snug">
                {language === 'hinglish' ? exam.fullName.hinglish || exam.fullName.en : exam.fullName.en}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {tr('exams.conductingBody')}: <span className="text-slate-700 font-medium">{exam.conductingBody}</span>
              </p>

              {exam.cycleYear && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 px-2 py-1 bg-slate-100 rounded text-[11px] font-mono text-slate-700 border border-slate-200">
                  <Calendar className="w-3 h-3 text-slate-500" />
                  <span>{exam.cycleYear}</span>
                </div>
              )}

              <p className="text-xs text-slate-600 mt-3 leading-relaxed line-clamp-3">
                {language === 'hinglish' ? exam.overview.hinglish : exam.overview.en}
              </p>

              {exam.statusNote && (
                <p className="mt-3 text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded border border-slate-100 italic leading-relaxed">
                  {exam.statusNote}
                </p>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
                <div className="flex justify-between">
                  <span>{t('Exam Duration:', 'Samay (Duration):')}</span>
                  <span className="text-slate-800 font-mono font-medium">
                    {exam.examPattern.durationMinutes} {t('minutes', 'mins')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{tr('exams.colMarks')}:</span>
                  <span className="text-slate-800 font-mono font-medium">{exam.examPattern.totalMarks} {t('Marks', 'Marks')}</span>
                </div>
                <div className="flex justify-between">
                  <span>{tr('exams.colQuestions')}:</span>
                  <span className="text-slate-800 font-mono font-medium">{exam.examPattern.totalQuestions} {t('Questions', 'Sawaal')}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <Link
                to={`/exams/${exam.code.toLowerCase()}`}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <span>{tr('exams.viewDetails')}</span>
                <ArrowRight className="w-3.5 h-3.5 text-cyan-600" />
              </Link>

              {exam.masteryActive && (
                <a
                  href={exam.masteryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                  title={`Prepare for ${exam.code} on BioScience Mastery`}
                >
                  <GraduationCap className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('Prepare on Mastery →', 'Mastery par Practice →')}</span>
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
