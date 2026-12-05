import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { CORE_SUBJECTS } from '../../data/subjectsData.ts';
import type { Subject } from '../../types/index.ts';
import { COMPETITIVE_EXAMINATIONS } from '../../data/examsData.ts';
import { resolveOpportunityStatus, formatPlural } from '../../utils/opportunityStatus.ts';
import { getActualSubjectCounts } from '../../utils/subjectCounts.ts';
import {
  Layers,
  Atom,
  GitFork,
  Dna,
  Bug,
  Shield,
  Cpu,
  FlaskConical,
  Binary,
  Sprout,
  Scale,
  Search,
  ArrowRight,
  BookOpen,
  GraduationCap,
  Wrench,
  Calculator,
  CheckCircle2,
  ExternalLink,
  ChevronDown,
  Briefcase,
  Zap,
  Award,
  Calendar,
  Building2,
  Newspaper,
  Compass,
  Download,
  Users,
  BellRing,
  MapPin,
  Clock,
  ShieldCheck
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { language, t, tr } = useLanguage();
  const { seo, ecosystem, getExamMasteryUrl } = useSiteConfig();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>(CORE_SUBJECTS);
  const [liveExams, setLiveExams] = useState<any[]>([]);
  const [liveNews, setLiveNews] = useState<any[] | null>(null);
  const [liveOpportunities, setLiveOpportunities] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      safeFetchJson<{ subjects: Subject[] }>('/api/public/subjects', { cache: 'no-store' }),
      safeFetchJson<{ examinations: any[] }>('/api/public/exams', { cache: 'no-store' }),
      safeFetchJson<{ news: any[] }>('/api/public/news', { cache: 'no-store' }),
      safeFetchJson<{ opportunities: any[] }>('/api/public/opportunities', { cache: 'no-store' }),
    ])
      .then(([subRes, examRes, newsRes, oppRes]) => {
        if (!active) return;
        if (subRes.ok && subRes.data && Array.isArray(subRes.data.subjects)) {
          setSubjects([...subRes.data.subjects].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0)));
        }
        if (examRes.ok && examRes.data && Array.isArray(examRes.data.examinations)) {
          setLiveExams(examRes.data.examinations);
        }
        if (newsRes.ok && newsRes.data && Array.isArray(newsRes.data.news)) {
          setLiveNews(newsRes.data.news);
        }
        if (oppRes.ok && oppRes.data && Array.isArray(oppRes.data.opportunities)) {
          setLiveOpportunities(oppRes.data.opportunities);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const mergedJobs = useMemo(() => {
    return liveOpportunities
      .filter((o) => o.type === 'job')
      .map((o) => ({
        ...o,
        resolvedStatus: resolveOpportunityStatus(o),
      }));
  }, [liveOpportunities]);

  const mergedInternships = useMemo(() => {
    return liveOpportunities
      .filter((o) => o.type === 'internship')
      .map((o) => ({
        ...o,
        resolvedStatus: resolveOpportunityStatus(o),
      }));
  }, [liveOpportunities]);

  const mergedScholarships = useMemo(() => {
    return liveOpportunities
      .filter((o) => ['scholarship', 'admission', 'fellowship'].includes(o.type))
      .map((o) => ({
        ...o,
        resolvedStatus: resolveOpportunityStatus(o),
      }));
  }, [liveOpportunities]);

  const mergedGrants = useMemo(() => {
    return liveOpportunities
      .filter((o) => o.type === 'research')
      .map((opp) => ({
        id: opp.id,
        schemeName: opp.title,
        fundingAgency: opp.organization,
        grantBudgetRange: opp.salaryOrStipend || 'As per official guidelines',
        submissionDeadline: opp.applicationDeadline,
        officialCallUrl: opp.officialApplicationUrl || opp.officialNotificationUrl,
        resolvedStatus: resolveOpportunityStatus(opp),
      }));
  }, [liveOpportunities]);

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
        lastVerifiedDate: live.verificationDate || exam.lastVerifiedDate,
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

  const activeJobsCount = mergedJobs.filter((j) => j.resolvedStatus === 'OPEN').length;
  const activeInternshipsCount = mergedInternships.filter((i) => i.resolvedStatus === 'OPEN').length;
  const activeOrUpcomingSchCount = mergedScholarships.filter(
    (s) => s.resolvedStatus === 'OPEN' || s.resolvedStatus === 'UPCOMING'
  ).length;

  const liveAlertsText = useMemo(() => {
    const alerts: string[] = [];
    const activeExams = mergedExams.filter(
      (e) =>
        e.officialNotificationStatus === 'ACTIVE_NOTIFICATION' ||
        e.officialNotificationStatus === 'BIANNUAL_CYCLE'
    );
    activeExams.slice(0, 2).forEach((ex) => {
      alerts.push(
        language === 'hinglish'
          ? `${ex.code} (${ex.bulletinEdition || 'Active Portal'})`
          : `${ex.code} (${ex.bulletinEdition || 'Active Portal'})`
      );
    });

    const openInterns = mergedInternships.filter((i) => i.resolvedStatus === 'OPEN');
    const openGrants = mergedGrants.filter((g) => g.resolvedStatus === 'OPEN');
    const openJobs = mergedJobs.filter((j) => j.resolvedStatus === 'OPEN');

    if (openInterns.length > 0) {
      alerts.push(openInterns[0].title);
    }
    if (openGrants.length > 0) {
      alerts.push(openGrants[0].schemeName);
    }
    if (openJobs.length > 0) {
      alerts.push(
        language === 'hinglish'
          ? `${formatPlural(openJobs.length, 'Rolling Biotech Opening')} (${openJobs[0].organization})`
          : `${formatPlural(openJobs.length, 'Open Biotech Listing')} (${openJobs[0].organization})`
      );
    }

    if (alerts.length === 0) {
      return language === 'hinglish'
        ? 'CSIR-NET aur GATE-BT exam portals active hain · Expired deadlines automatically archive ho chuki hain'
        : 'CSIR-NET & GATE-BT portals active · All past 2026 cycles automatically moved to archive';
    }
    return alerts.slice(0, 3).join(' · ');
  }, [mergedExams, mergedInternships, mergedGrants, mergedJobs, language]);

  const homeNewsSpotlights = useMemo(() => {
    const src = Array.isArray(liveNews) ? liveNews : [];
    return src.slice(0, 2).map((n) => ({
      id: n.id,
      category: n.category || 'Biotechnology',
      publishedDate: n.publishedDate || '',
      title: n.title,
      summary: n.summary,
      sourceOutlet: n.sourceName || n.sourceOutlet || 'BioScience Hub Editorial',
    }));
  }, [liveNews]);

  const siteBrandName = seo.siteName || 'BioScience Hub';
  const whatsappUrl = seo.socialLinks?.whatsappChannel || '';
  const linkedinUrl = seo.socialLinks?.linkedinPage || '';

  const getSubjectIcon = (iconName: string) => {
    switch (iconName) {
      case 'Layers': return <Layers className="w-5 h-5 text-cyan-600" />;
      case 'Atom': return <Atom className="w-5 h-5 text-indigo-600" />;
      case 'GitFork': return <GitFork className="w-5 h-5 text-emerald-600" />;
      case 'Dna': return <Dna className="w-5 h-5 text-blue-600" />;
      case 'Bug': return <Bug className="w-5 h-5 text-amber-600" />;
      case 'Shield': return <Shield className="w-5 h-5 text-rose-600" />;
      case 'Cpu': return <Cpu className="w-5 h-5 text-purple-600" />;
      case 'FlaskConical': return <FlaskConical className="w-5 h-5 text-teal-600" />;
      case 'Binary': return <Binary className="w-5 h-5 text-sky-600" />;
      case 'Sprout': return <Sprout className="w-5 h-5 text-emerald-600" />;
      case 'Scale': return <Scale className="w-5 h-5 text-slate-700" />;
      default: return <BookOpen className="w-5 h-5 text-cyan-600" />;
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/subjects?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const faqs = [
    {
      q: t(
        'Which competitive examinations are covered on BioScience Hub?',
        'BioScience Hub par kaun-kaun se competitive exams cover kiye gaye hain?'
      ),
      a: t(
        'The platform strictly supports the 6 major Indian national examinations: GAT-B (DBT NTA), DBT-JRF / BET, GATE Biotechnology, IIT JAM Biotechnology, CUET-PG Life Sciences, and CSIR-NET Life Sciences. All syllabus details, exam patterns, and eligibility mappings are verified against official bulletins.',
        'Platform par India ke 6 major national exams cover hain: GAT-B, DBT-JRF / BET, GATE Biotechnology, IIT JAM Biotechnology, CUET-PG Life Sciences, aur CSIR-NET Life Sciences — sabhi official bulletins se verified.'
      ),
    },
    {
      q: t(
        'Are the biotechnology job vacancies and internship calls authentic?',
        'Kya yahan listed biotechnology jobs aur internship calls authentic hain?'
      ),
      a: t(
        'Yes. Verified official calls link directly to CSIR, DBT, ICMR, NII, or national academies, while corporate rolling talent pools are transparently marked Unverified. Expired deadlines automatically switch to Expired / Archived status.',
        'Haan. Official government circulars ko Verified mark kiya jaata hai aur rolling corporate listings ko clearly Unverified badge diya jaata hai. Purani deadlines automatically Expired ho jaati hain.'
      ),
    },
    {
      q: t(
        'How does the bilingual English and Hinglish learning system work?',
        'Bilingual English aur Hinglish learning mode kaise kaam karta hai?'
      ),
      a: t(
        'Students can toggle between English and conversational Roman-script Hinglish at any moment using the top-bar switcher. Hinglish explains complex molecular pathways and biochemical reactions using natural Hindi-English terms in Roman script (no Devanagari), ideal for intuitive conceptual mastery.',
        'Top navbar ke EN / HI-EN button se aap kabhi bhi English ya Roman-script Hinglish mode choose kar sakte hain. Hinglish me concepts aur UI dono simple aur clear language me samjhaye jaate hain.'
      ),
    },
    {
      q: t(
        'Are the formulas and calculation tools experimentally accurate?',
        'Kya Lab Zone ke formulas aur scientific calculators experimentally accurate hain?'
      ),
      a: t(
        'Yes. All 9 laboratory calculators (Molarity, Normality, Dilutions C1V1=C2V2, RPM-to-RCF, Beer-Lambert protein quantification, DNA A260/A280 purity, and Buffer preparation) are grounded in verified biophysical chemistry equations with full dimensional analysis and unit validation.',
        'Bilkul. Sabhi 9 lab calculators (Molarity, Normality, C1V1=C2V2, RPM-to-RCF, Beer-Lambert, DNA purity, Buffer pH) verified biophysical equations aur unit validation par based hain.'
      ),
    },
    {
      q: t(
        'Is login or payment required to access educational notes or opportunity listings?',
        'Kya study notes aur opportunity alerts dekhne ke liye login ya payment zaroori hai?'
      ),
      a: t(
        'No. BioScience Hub educational notes and opportunities are 100% free and open. We also provide an optional Student Sign In to save your personalized study preferences, college profile, and exam goals.',
        'Bilkul nahi. BioScience Hub ke sabhi notes, calculators aur career alerts 100% free aur open hain. Optional Student Sign In sirf aapki saved preferences aur bookmarks ke liye hai.'
      ),
    },
  ];

  return (
    <div className="space-y-16 sm:space-y-24 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative pt-12 sm:pt-20 pb-12 overflow-hidden border-b border-slate-200 bg-linear-to-b from-slate-100/70 to-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-6">
            {/* Academic Tagline Kicker */}
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium flex-wrap">
              <span>BioScience Hub</span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-700 font-semibold">{tr('home.badge')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('100% Public Access', '100% Free Public Access')}</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
              {tr('home.heroTitle')}
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              {tr('home.heroSubtitle')}
            </p>

            {/* Search Bar in Hero */}
            <form onSubmit={handleSearchSubmit} className="pt-2">
              <div className="flex max-w-xl shadow-xs rounded-xl overflow-hidden border border-slate-300 bg-white focus-within:border-cyan-600 focus-within:ring-2 focus-within:ring-cyan-500/20">
                <div className="pl-4 flex items-center text-slate-400">
                  <Search className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(
                    'Search subjects, jobs, exams, internships, news, or lab tools...',
                    'Subjects, jobs, exams, internships, ya lab tools search karein...'
                  )}
                  className="w-full px-3 py-3 text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {t('Search Hub', 'Search Karein')}
                </button>
              </div>
            </form>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/subjects"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-2"
              >
                <span>{tr('home.ctaExploreSubjects')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/jobs"
                className="px-5 py-2.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 rounded-lg border border-slate-300 transition-colors flex items-center gap-1.5"
              >
                <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                <span>{t('Biotech Jobs & JRF', 'Biotech Jobs aur JRF')}</span>
              </Link>
              <Link
                to="/exams"
                className="px-5 py-2.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 rounded-lg border border-slate-300 transition-colors flex items-center gap-1.5"
              >
                <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                <span>{tr('home.ctaExamPortal')}</span>
              </Link>
              <Link
                to="/lab-zone"
                className="px-5 py-2.5 text-xs font-semibold text-cyan-800 bg-cyan-50 hover:bg-cyan-100 rounded-lg border border-cyan-200 transition-colors flex items-center gap-1.5"
              >
                <FlaskConical className="w-3.5 h-3.5 text-cyan-700" />
                <span>{tr('home.ctaLabZone')}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. URGENT DEADLINES & LIVE ALERTS STRIP (Synced with Active Open Opportunities) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg shrink-0 text-amber-800">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-2">
                <span>{tr('home.alertsTitle')}</span>
                <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded font-mono font-semibold">Live</span>
              </div>
              <p className="text-xs text-amber-800 mt-0.5">
                {liveAlertsText}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/exams"
              className="px-3.5 py-1.5 text-xs font-semibold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap"
            >
              {t('View Exam Alerts', 'Exam Alerts Dekhein')}
            </Link>
            <Link
              to="/jobs"
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-amber-300 rounded-lg transition-colors whitespace-nowrap"
            >
              {tr('home.exploreOpportunities')}
            </Link>
          </div>
        </div>
      </section>

      {/* 3. 4-QUADRANT OPPORTUNITY & ACADEMIC MATRIX */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8">
          <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
            {t('Biotechnology Opportunity Ecosystem', 'Biotechnology Career aur Opportunity Ecosystem')}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {t('Explore Audited Opportunities', 'Audited Opportunities aur Careers Dekhein')}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {t(
              'Source-verified career openings, summer research programs, national fellowships, and doctoral admissions with automatic deadline checks.',
              'CSIR, DBT, ICMR aur industry ke jobs, fellowships, scholarships aur Ph.D. admissions live deadline sync ke saath.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Quadrant 1: Jobs & JRF */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-blue-50 text-blue-700 rounded-lg border border-blue-100">
                  <Briefcase className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono text-slate-500 font-semibold">
                  {formatPlural(activeJobsCount, 'Open Role')} · {formatPlural(mergedJobs.length, 'Total')}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('Biotech Jobs & JRF', 'Biotech Jobs aur JRF')}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {t(
                  'Listings across CSIR-IGIB, ACTREC, Biocon, Syngene, and national research centers with verified vs rolling status labels.',
                  'CSIR-IGIB, ACTREC, Biocon aur Syngene ke research aur industry positions verified eligibility ke saath.'
                )}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div>• {t('JRF & Project Associates', 'JRF aur Project Associates')}</div>
                <div>• {t('QA/QC & Regulatory Executives', 'QA/QC aur Regulatory Roles')}</div>
                <div>• {t('Bioinformatics Pipelines', 'Bioinformatics Pipelines')}</div>
              </div>
            </div>
            <Link
              to="/jobs"
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 flex items-center justify-between pt-2 border-t border-slate-100"
            >
              <span>{t('Browse Jobs Portal', 'Jobs Portal Kholein')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Quadrant 2: Internships */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-100">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono text-slate-500 font-semibold">
                  {activeInternshipsCount > 0
                    ? `${formatPlural(activeInternshipsCount, 'Open Program')}`
                    : `${formatPlural(mergedInternships.length, 'Program')} Tracked`}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('Summer Internships', 'Summer Internships')}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {t(
                  'Science Academies SRFP, CSIR-SRTP, IIT Bombay BSBE, and TIFR VSRP with real stipend details and auto-synced deadlines.',
                  'Science Academies SRFP, CSIR-SRTP, IIT Bombay BSBE aur TIFR VSRP ke fellowships aur archive records.'
                )}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div>• {t('IASc-INSA-NASI Fellowship', 'IASc-INSA-NASI Fellowship')}</div>
                <div>• {t('CSIR Laboratory Training', 'CSIR Laboratory Training')}</div>
                <div>• {t('Industry Immersion Programs', 'Industry Immersion Programs')}</div>
              </div>
            </div>
            <Link
              to="/internships"
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800 flex items-center justify-between pt-2 border-t border-slate-100"
            >
              <span>{t('Explore Internships', 'Internships Dekhein')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Quadrant 3: Exam Alerts */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-amber-50 text-amber-700 rounded-lg border border-amber-100">
                  <Zap className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono text-slate-500 font-semibold">
                  {t('6 Portals', '6 Portals')}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('Entrance Exam Alerts', 'Entrance Exam Alerts')}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {t(
                  'Authoritative syllabi and pattern guides for GAT-B, DBT-JRF, GATE BT, IIT JAM, CUET-PG, and CSIR-NET.',
                  'GAT-B, DBT-JRF, GATE BT, IIT JAM, CUET-PG aur CSIR-NET ke verified syllabus aur pattern guides.'
                )}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div>• {t('Exact marking schemes', 'Exact marking schemes')}</div>
                <div>• {t('Verified eligibility criteria', 'Verified eligibility rules')}</div>
                <div>• {t('Direct NTA & agency links', 'Direct NTA aur agency links')}</div>
              </div>
            </div>
            <Link
              to="/exams"
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 flex items-center justify-between pt-2 border-t border-slate-100"
            >
              <span>{t('Access Exam Portals', 'Exam Portals Kholein')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Quadrant 4: Scholarships & Admissions */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-teal-50 text-teal-700 rounded-lg border border-teal-100">
                  <Award className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-mono text-slate-500 font-semibold">
                  {activeOrUpcomingSchCount > 0
                    ? `${formatPlural(activeOrUpcomingSchCount, 'Upcoming Call')} · ${mergedScholarships.length} Total`
                    : formatPlural(mergedScholarships.length, 'Call')}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('Scholarships & Ph.D.', 'Scholarships aur Ph.D.')}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {t(
                  'DBT-JRF, DST-INSPIRE, ICMR Fellowships, and IISc / JNU / TIFR JGEEBILS doctoral admission announcements.',
                  'DBT-JRF, DST-INSPIRE, ICMR Fellowships aur IISc / JNU / TIFR JGEEBILS Ph.D. admissions.'
                )}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div>• {t('₹37,000/mo + HRA Fellowships', '₹37,000/mo + HRA Fellowships')}</div>
                <div>• {t('Integrated Ph.D. calls', 'Integrated Ph.D. calls')}</div>
                <div>• {t("Master's degree stipends", "M.Sc. degree stipends")}</div>
              </div>
            </div>
            <Link
              to="/scholarships"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 flex items-center justify-between pt-2 border-t border-slate-100"
            >
              <span>{t('View Scholarships', 'Scholarships Dekhein')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. CORE SUBJECTS EXPLORER (11 SUBJECTS) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
              {t('Curriculum Architecture', 'Curriculum Architecture')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {tr('home.subjectsTitle')}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {tr('home.subjectsSubtitle')}
            </p>
          </div>
          <Link
            to="/subjects"
            className="text-xs font-semibold text-cyan-700 hover:underline flex items-center gap-1 shrink-0"
          >
            <span>{tr('home.viewAllSubjects')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {subjects.map((subject) => {
            const { unitsCount, topicsCount } = getActualSubjectCounts(subject as Subject & { units?: any[] });
            return (
              <Link
                key={subject.id}
                to={`/subjects/${subject.slug}`}
                className="group bg-white p-6 rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 group-hover:bg-slate-100 transition-colors">
                      {getSubjectIcon(subject.icon)}
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      {formatPlural(unitsCount, 'Unit')} · {formatPlural(topicsCount, 'Topic')}
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-cyan-700 transition-colors">
                    {language === 'hinglish' ? subject.name.hinglish : subject.name.en}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-2 line-clamp-3">
                    {language === 'hinglish' ? subject.description.hinglish : subject.description.en}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    {String(subject.orderIndex || 1).padStart(2, '0')}
                  </span>
                  <span className="font-medium text-slate-700 group-hover:text-cyan-600 flex items-center gap-1">
                    {tr('home.openModule')} <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. COMPETITIVE EXAMS MODULE (6 SUPPORTED EXAMS) */}
      <section className="bg-slate-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <div className="text-xs text-cyan-400 uppercase tracking-wider font-mono font-medium mb-1">
              {t('Examination Portals', 'National Exam Portals')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {tr('home.examsTitle')}
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              {tr('home.examsSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {mergedExams.map((exam) => (
              <div
                key={exam.code}
                className="bg-slate-800/80 rounded-xl p-6 border border-slate-700 hover:border-slate-600 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-lg font-mono font-bold text-cyan-400">
                      {exam.code}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Verified {exam.lastVerifiedDate}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-white leading-snug">
                    {language === 'hinglish' ? exam.fullName.hinglish || exam.fullName.en : exam.fullName.en}
                  </h3>
                  {exam.bulletinEdition && (
                    <div className="mt-2 inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/80">
                      {exam.bulletinEdition}
                    </div>
                  )}
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed line-clamp-3">
                    {language === 'hinglish' ? exam.overview.hinglish : exam.overview.en}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-700/60 space-y-1.5 text-xs text-slate-400">
                    <div className="flex justify-between">
                      <span>{t('Exam Mode:', 'Exam Mode:')}</span>
                      <span className="text-slate-200 font-medium">{exam.examPattern.mode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{tr('exams.colMarks')}:</span>
                      <span className="text-slate-200 font-mono">{exam.examPattern.totalMarks} Marks ({exam.examPattern.durationMinutes} min)</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-700/60 flex items-center justify-between text-xs gap-2">
                  <Link
                    to={`/exams/${exam.code.toLowerCase()}`}
                    className="font-medium text-slate-300 hover:text-white flex items-center gap-1 text-[11px]"
                  >
                    <span>{t('Syllabus & Pattern', 'Syllabus Dekhein')}</span>
                    <ArrowRight className="w-3 h-3 text-cyan-400" />
                  </Link>

                  {exam.masteryActive && (
                    <a
                      href={exam.masteryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold text-cyan-900 bg-cyan-400 hover:bg-cyan-300 flex items-center gap-1 transition-all shadow-2xs"
                      title={`Start ${exam.code} Exam Preparation on BioScience Mastery`}
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-slate-900" />
                      <span>{t('Practice (Mastery) →', 'Practice (Mastery) →')}</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* BIO SCIENCE MASTERY PROMOTIONAL & EXAM PREPARATION CTA SECTION */}
          <div className="mt-12 bg-gradient-to-r from-slate-800 to-slate-800/90 rounded-2xl p-6 sm:p-8 border border-cyan-500/30 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-xl">
            <div className="space-y-2 max-w-2xl">
              <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-wider font-bold">
                {t('Connected Education Ecosystem', 'Connected Education Ecosystem')}
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {t('BioScience Mastery — Purpose-Built Exam Preparation', 'BioScience Mastery — Dedicated Exam Preparation Portal')}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t(
                  `Connect your conceptual theory on ${siteBrandName} with targeted question analysis, structured revision frameworks, and competitive entrance preparation on BioScience Mastery.`,
                  `${siteBrandName} par conceptual theory padhein aur BioScience Mastery par mock tests, PYQs aur targeted revision solve karein.`
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-slate-300 font-mono">
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">✓ GAT-B Course</span>
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">✓ CSIR-NET Life Sciences</span>
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">✓ GATE Biotechnology</span>
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">✓ DBT-JRF / BET</span>
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700">✓ IIT JAM & CUET-PG</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto shrink-0">
              {ecosystem.activeFlags?.examsPortal !== false && (
                <a
                  href={ecosystem.examsPortal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-md group"
                >
                  <GraduationCap className="w-4 h-4 text-slate-950" />
                  <span>{t('Explore Exam Preparation Portal', 'Exam Preparation Portal Kholein')}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </a>
              )}

              {ecosystem.activeFlags?.gatB !== false && (
                <a
                  href={ecosystem.gatB}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-950 text-cyan-300 hover:text-white border border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>{t('View GAT-B Course →', 'GAT-B Course Dekhein →')}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. LABORATORY KNOWLEDGE HUB */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
            {t('Practical Biotechnology', 'Practical Lab Science')}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {tr('home.labTitle')}
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            {tr('home.labSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1: Instruments */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-700 mb-4">
                <Wrench className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('18 Laboratory Instruments', '18 Laboratory Instruments')}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t(
                  'UV-Vis Spectrophotometers, Ultracentrifuges, qPCR machines, Biosafety Cabinets (Class II A2/B2), Electron Microscopes, Bioreactors, and CD Spectrometers with operating mechanisms and precautions.',
                  'UV-Vis Spectrophotometer, Ultracentrifuge, qPCR, Biosafety Cabinets, Electron Microscopes aur Bioreactors ke operating steps aur SOPs.'
                )}
              </p>
            </div>
            <Link
              to="/lab-zone/instruments"
              className="mt-6 text-xs font-semibold text-cyan-700 hover:underline flex items-center gap-1"
            >
              {t('Explore Instruments Directory →', 'Instruments Directory Kholein →')}
            </Link>
          </div>

          {/* Card 2: Protocols */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mb-4">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('Validated Laboratory Protocols', 'Verified Lab Protocols')}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t(
                  'Alkaline lysis plasmid extraction, Laemmli SDS-PAGE protein electrophoresis, competent cell preparation, and Bradford assays with troubleshooting matrix and safety controls.',
                  'Plasmid extraction, SDS-PAGE electrophoresis, competent cell preparation aur Bradford assay ke step-by-step protocols aur troubleshooting.'
                )}
              </p>
            </div>
            <Link
              to="/lab-zone/protocols"
              className="mt-6 text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
            >
              {t('Browse Protocols Library →', 'Protocols Library Dekhein →')}
            </Link>
          </div>

          {/* Card 3: Calculators */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 mb-4">
                <Calculator className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{t('9 Scientific Calculators', '9 Scientific Calculators')}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t(
                  'Molarity, Normality, Dilutions (C1V1=C2V2), Centrifuge RPM-to-RCF, A260 DNA purity, Beer-Lambert protein concentration, and Henderson-Hasselbalch buffer preparation.',
                  'Molarity, Normality, C1V1=C2V2 Dilutions, Centrifuge RPM-RCF, DNA purity aur Buffer pH calculators.'
                )}
              </p>
            </div>
            <Link
              to="/lab-zone/calculators"
              className="mt-6 text-xs font-semibold text-indigo-700 hover:underline flex items-center gap-1"
            >
              {t('Open Interactive Calculators →', 'Calculators Open Karein →')}
            </Link>
          </div>
        </div>
      </section>

      {/* 7. BIOTECHNOLOGY NEWS & REGULATORY DISPATCHES SPOTLIGHT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
              {t('Scientific Journalism & Policy', 'Science News aur Policy')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {t('Biotechnology News & Regulatory Dispatches', 'Biotechnology News aur Policy Updates')}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {t(
                'Objective coverage of CDSCO/DCGI drug approvals, BIRAC bioeconomy metrics, and CRISPR clinical guidelines.',
                'CDSCO/DCGI drug approvals, BIRAC bioeconomy reports aur CRISPR guidelines ki verified news.'
              )}
            </p>
          </div>
          <Link
            to="/news"
            className="text-xs font-semibold text-cyan-700 hover:underline flex items-center gap-1 shrink-0"
          >
            <span>{t('View All News Dispatches', 'Sabhi News Dekhein')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {homeNewsSpotlights.length === 0 ? (
            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 text-center space-y-1.5">
              <Newspaper className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-xs font-semibold text-slate-800">
                {t('Verified news dispatches are being audited', 'Verified news dispatches audit ki ja rahi hain')}
              </p>
              <p className="text-[11px] text-slate-500">
                {t(
                  'Only verified, active official dispatches published through Admin CMS appear here.',
                  'Sirf verified aur published official dispatches hi yahan display ki jaati hain.'
                )}
              </p>
            </div>
          ) : (
            homeNewsSpotlights.map((news) => (
              <div
                key={news.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded">
                      {news.category}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {news.publishedDate}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {news.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {news.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400 truncate max-w-[200px]">
                    {t('Source:', 'Source:')} {news.sourceOutlet}
                  </span>
                  <Link
                    to="/news"
                    className="font-medium text-cyan-700 hover:text-cyan-800 flex items-center gap-1"
                  >
                    <span>{t('Read Dispatch', 'News Padhein')}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 8. RESEARCH PROPOSALS & SCIENTIFIC GRANTS SPOTLIGHT */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-100/80 rounded-2xl p-6 sm:p-10 border border-slate-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-cyan-700 font-semibold">
                {t('Extramural Research Funding', 'Research Funding aur Grants')}
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                {t('National Research Proposals & Grant Schemes', 'National Research Proposals aur Grant Schemes')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl">
                {t(
                  'Track funding opportunities from BIRAC, DST-SERB, and DBT/Wellcome Trust India Alliance with budget ranges, deadline status, and portal guidelines.',
                  'BIRAC, DST-SERB aur DBT/Wellcome Trust India Alliance ke grant schemes, budget aur deadline status.'
                )}
              </p>
            </div>
            <Link
              to="/research-proposals"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
            >
              <span>{t('Explore All Grants', 'Sabhi Grants Dekhein')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mergedGrants.length === 0 ? (
              <div className="md:col-span-3 bg-white p-6 rounded-xl border border-slate-200 text-center space-y-1">
                <p className="text-xs font-semibold text-slate-800">
                  {t('No active verified grant calls published right now', 'Abhi koi active verified grant call published nahi hai')}
                </p>
                <p className="text-[11px] text-slate-500">
                  {t(
                    'Expired cycles are kept in Admin drafts while active official BIRAC/SERB/DBT grant openings are re-verified.',
                    'Expired cycles Admin drafts me move kar diye gaye hain aur naye official calls verify ho rahe hain.'
                  )}
                </p>
              </div>
            ) : (
              mergedGrants.slice(0, 3).map((grant) => {
                const isGrantExpired = grant.resolvedStatus === 'EXPIRED';
                return (
                  <div
                    key={grant.id}
                    className={`bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-3 ${
                      isGrantExpired ? 'opacity-90 bg-slate-50/70' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1.5 gap-2">
                        <span className="font-bold text-slate-800">{grant.fundingAgency}</span>
                        <span className={`font-medium px-1.5 py-0.5 rounded font-mono text-[10px] ${
                          isGrantExpired
                            ? 'bg-slate-100 text-slate-600 border border-slate-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {isGrantExpired ? `EXPIRED (${grant.submissionDeadline})` : `OPEN · ${grant.submissionDeadline}`}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                        {grant.schemeName}
                      </h4>
                      <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                        {grant.grantBudgetRange}
                      </p>
                    </div>
                    <a
                      href={grant.officialCallUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-cyan-700 hover:underline flex items-center gap-1 font-medium"
                    >
                      <span>{isGrantExpired ? t('Archive Portal', 'Archive Portal') : t('Official Call', 'Official Call')}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* 9. FREE DOWNLOADS & FORMULA SHEETS BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-10 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="text-xs uppercase tracking-wider text-cyan-400 font-mono font-medium">
              {t('Free Academic Resources', 'Free Academic Resources')}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {t('Printable Biotechnology Formula Sheets & Lab Manuals', 'Printable Formula Sheets aur Lab Manuals')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t(
                'Consolidated quick-reference PDFs covering Michaelis-Menten kinetics, Central Dogma equations, PCR master mix recipes, and centrifugation nomograms.',
                'Michaelis-Menten kinetics, Central Dogma formulas, PCR master mix recipes aur centrifugation charts free download karein.'
              )}
            </p>
          </div>
          <Link
            to="/resources"
            className="px-5 py-3 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-2 shrink-0 shadow-sm"
          >
            <Download className="w-4 h-4 text-slate-900" />
            <span>{t('Access Free Downloads', 'Free Downloads Kholein')}</span>
          </Link>
        </div>
      </section>

      {/* 10. SCIENTIFIC INTEGRITY & ETHICAL STANDARDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
              {t('Ethical Standards & Integrity', 'Ethical Standards aur Quality')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
              {t(
                'Built for Academic Rigor. Zero Fabricated Content.',
                'Academic Rigor ke sath design kiya gaya. Zero Fabricated Content.'
              )}
            </h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {t(
                'Unlike commercial portals that invent jobs, inflate recruitment numbers, or summarize concepts with inaccurate simplifications, BioScience Hub is built on three core academic principles:',
                'Fake vacancies ya guesswork se door, BioScience Hub teen strict academic principles par kaam karta hai:'
              )}
            </p>

            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    {t('Verified Literature Citations', 'Verified Textbook Citations')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t(
                      'Curriculum topics reference authoritative textbooks (Lehninger, Alberts, Lodish, Brock, Kuby) and peer-reviewed journals.',
                      'Sabhi study notes standard textbooks (Lehninger, Alberts, Lodish, Brock, Kuby) aur journals par based hain.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    {t('Exact Examination & Opportunity Fidelity', 'Exact Exam & Deadline Accuracy')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t(
                      'Every exam pattern (GAT-B, DBT-JRF, GATE BT, JAM, CUET, CSIR-NET) and job notification reflects actual official notifications with transparent Verified vs Unverified status.',
                      'Har exam pattern aur opportunity official notices par aadharit hai aur expired calls automatically archive hoti hain.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    {t('Empirical Laboratory Calculations', 'Accurate Lab Calculations')}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t(
                      'Formulas use true dimensional analysis, standard molar extinction coefficients, and scientific bounds to safeguard experimental outcomes.',
                      'Lab Zone calculators true dimensional analysis aur verified extinction coefficients use karte hain.'
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-2xl p-8 text-white border border-slate-800">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-cyan-400 font-mono mb-4">
              {t('Platform Verification Index', 'Platform Verification Summary')}
            </h3>
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex justify-between items-center">
                <span className="text-slate-300">{t('Supported Core Subjects', 'Core Subjects Covered')}</span>
                <span className="font-mono text-cyan-400 font-bold">{subjects.length} Disciplines</span>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex justify-between items-center">
                <span className="text-slate-300">{t('National Competitive Examinations', 'National Competitive Exams')}</span>
                <span className="font-mono text-cyan-400 font-bold">6 Portals</span>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex justify-between items-center">
                <span className="text-slate-300">{t('Laboratory Instruments Covered', 'Lab Instruments Guide')}</span>
                <span className="font-mono text-cyan-400 font-bold">18 Instruments</span>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex justify-between items-center">
                <span className="text-slate-300">{t('Scientific Calculation Engines', 'Scientific Calculators')}</span>
                <span className="font-mono text-cyan-400 font-bold">9 Modules</span>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex justify-between items-center">
                <span className="text-slate-300">{t('Bilingual Languages Supported', 'Languages Supported')}</span>
                <span className="font-mono text-cyan-400 font-bold">English & Roman Hinglish</span>
              </div>
              <div className="p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex justify-between items-center">
                <span className="text-slate-300">{t('Public Access Status', 'Public Access')}</span>
                <span className="font-mono text-emerald-400 font-bold">{t('100% Free · No Login', '100% Free · Open Access')}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. WEEKLY NEWSLETTER BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-cyan-50/70 border border-cyan-200 rounded-2xl p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-800 uppercase tracking-wider">
              <BellRing className="w-4 h-4" />
              <span>{t('BioScience Weekly Dispatch', 'BioScience Weekly Bulletin')}</span>
            </div>
            <h3 className="text-lg sm:text-2xl font-bold text-slate-900">
              {t('Never Miss a Biotech JRF Call or National Exam Deadline', 'Koi bhi Biotech JRF Call ya Exam Deadline Miss Na Karein')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              {t(
                'Curated Monday morning bulletin containing verified government vacancies, summer fellowship releases, and research grant notifications.',
                'Har Monday curated biotech vacancies, fellowships aur exam dates ka free email digest.'
              )}
            </p>
          </div>
          <Link
            to="/newsletter"
            className="px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shadow-xs flex items-center gap-1.5 shrink-0"
          >
            <span>{t('Subscribe Free', 'Free Subscribe Karein')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 11b. OFFICIAL CHANNELS & COMMUNITY (WHATSAPP & LINKEDIN) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold block">
                {t('Official Communication Channels', 'Official Community Channels')}
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-white mt-1">
                {t('Join the BioScience Mastery Community', 'BioScience Mastery Community Join Karein')}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t(
                  'Real-time official notifications, summer internship application releases, and academic networking.',
                  'Daily exam notifications, summer internship updates aur research networking.'
                )}
              </p>
            </div>

            <Link
              to="/login"
              className="px-4 py-2 text-xs font-bold text-slate-900 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors flex items-center gap-1.5 self-start sm:self-auto shrink-0"
            >
              <span>{t('Student Sign In / Dashboard', 'Student Login / Dashboard')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {(whatsappUrl || linkedinUrl) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* WhatsApp Card */}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-5 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-emerald-500/40 hover:border-emerald-500 flex items-center justify-between group transition-all"
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider font-bold block">
                      {t('Official WhatsApp Channel', 'Official WhatsApp Channel')}
                    </span>
                    <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                      {t('Follow BioScience Mastery ™ on WhatsApp', 'WhatsApp par BioScience Mastery ™ Follow Karein')}
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {t(
                        'Instant exam date alerts, government recruitment PDFs, and curated study notes delivered to your phone.',
                        'Exam alerts, recruitment PDFs aur curated study notes seedhe aapke WhatsApp par.'
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 ml-4 px-3 py-1.5 rounded-lg bg-emerald-600 group-hover:bg-emerald-500 text-white font-bold text-xs whitespace-nowrap">
                    {t('Follow Channel →', 'Channel Join →')}
                  </span>
                </a>
              )}

              {/* LinkedIn Card */}
              {linkedinUrl && (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-5 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-sky-500/40 hover:border-sky-500 flex items-center justify-between group transition-all"
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-sky-400 uppercase tracking-wider font-bold block">
                      {t('Official Professional Network', 'Official LinkedIn Page')}
                    </span>
                    <h4 className="text-sm font-bold text-white group-hover:text-sky-300 transition-colors">
                      {siteBrandName} on LinkedIn
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {t(
                        'Connect with biotechnology researchers, industry experts, and academic career roadmaps.',
                        'Biotech researchers, industry experts aur career roadmaps ke saath connect karein.'
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 ml-4 px-3 py-1.5 rounded-lg bg-sky-600 group-hover:bg-sky-500 text-white font-bold text-xs whitespace-nowrap">
                    {t('Follow on LinkedIn →', 'LinkedIn Follow →')}
                  </span>
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 11c. DEDICATED PLATFORM SECTIONS DIRECTORY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 font-semibold">
                {t('Complete Platform Map', 'Platform Sections Directory')}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                {t('Explore All Dedicated Sections', 'Sabhi Dedicated Sections Explore Karein')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                {t(
                  'Separate, purpose-built portals for curriculum study, wet-lab instrumentation, verified careers, community clubs, and editorial standards.',
                  'Curriculum study, wet-lab tools, career portals, research clubs aur editorial policy ke separate sections.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/about"
                className="px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                {t('About BioScience Hub', 'Hamare Baare Mein')}
              </Link>
              <Link
                to="/sections"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <span>{t('All Sections Index', 'Sabhi Sections Index')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            {[
              { label: t('Core Subjects', 'Core Subjects'), sub: '11 Disciplines', to: '/subjects' },
              { label: t('Exam Portals', 'Exam Portals'), sub: '6 National Exams', to: '/exams' },
              { label: t('Lab Zone', 'Lab Zone'), sub: '18 Instruments & SOPs', to: '/lab-zone' },
              { label: t('Calculators', 'Lab Calculators'), sub: '9 Biophysical Tools', to: '/lab-zone/calculators' },
              { label: t('Biotech Jobs', 'Biotech Jobs'), sub: 'JRF & Industry', to: '/jobs' },
              { label: t('Internships', 'Internships'), sub: 'Summer Fellowships', to: '/internships' },
              { label: t('Scholarships', 'Scholarships'), sub: 'DBT, DST & ICMR', to: '/scholarships' },
              { label: t('Admissions', 'Admissions'), sub: 'M.Sc. & Ph.D. Calls', to: '/admissions' },
              { label: t('Research Grants', 'Research Grants'), sub: 'BIRAC & SERB', to: '/research-proposals' },
              { label: t('Career Roadmaps', 'Career Roadmaps'), sub: 'Role Tracks', to: '/career-guidance' },
              { label: t('Events & Workshops', 'Events & Workshops'), sub: 'Symposia & Wet-Lab', to: '/events' },
              { label: t('Research Clubs', 'Research Clubs'), sub: 'Journal Circles', to: '/research-clubs' },
              { label: t('Weekly Edition', 'Weekly Edition'), sub: 'Science Digest', to: '/weekly-edition' },
              { label: t('Biotech News', 'Biotech News'), sub: 'Policy & Approvals', to: '/news' },
              { label: t('Free Downloads', 'Free Downloads'), sub: 'Formula Primers', to: '/resources' },
              { label: t('About Us', 'About Us'), sub: 'Mission & Rigor', to: '/about' },
              { label: t('Contact Desk', 'Contact Us'), sub: 'Errata & Inquiries', to: '/contact' },
              { label: t('Privacy & Terms', 'Privacy & Terms'), sub: 'Policies & Charter', to: '/privacy-policy' },
            ].map((item) => (
              <Link
                key={item.to + item.label}
                to={item.to}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 transition-colors block"
              >
                <div className="font-bold text-slate-900 dark:text-white truncate">{item.label}</div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {item.sub}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 12. FREQUENTLY ASKED QUESTIONS */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
            FAQ
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            {t('Frequently Asked Questions', 'Aksar Puche Jaane Wale Sawaal (FAQ)')}
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full p-4 text-left flex items-center justify-between gap-4 font-semibold text-xs sm:text-sm text-slate-900"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
