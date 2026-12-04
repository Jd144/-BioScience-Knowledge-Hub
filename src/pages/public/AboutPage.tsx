import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import {
  ShieldCheck,
  BookOpen,
  GraduationCap,
  FlaskConical,
  Globe,
  CheckCircle2,
  Briefcase,
  Mail,
  Layers,
  ExternalLink,
  ArrowRight
} from 'lucide-react';

export const AboutPage: React.FC = () => {
  const { t } = useLanguage();
  const { seo, ecosystem } = useSiteConfig();
  const siteBrandName = seo.siteName || 'BioScience Hub';

  const quickJumpSections = [
    { label: 'Core Mission', href: '#mission' },
    { label: 'Verification Policy', href: '#verification' },
    { label: 'Platform Pillars', href: '#pillars' },
    { label: 'Ecosystem Architecture', href: '#ecosystem' },
    { label: 'Textbooks & Citations', href: '#references' },
  ];

  const verificationCheckpoints = [
    'All recruitment notices, JRF positions, and fellowships cite the primary issuing institute (CSIR, DBT, ICMR, NII, IITs, BIRAC) and official application URL.',
    'National exam patterns, section weightages, and negative-marking rules match verified bulletins from NTA, organizing IITs, and RCB.',
    'Biophysical calculators implement dimensionally verified equations (C1V1 = C2V2, Beer-Lambert law, Henderson-Hasselbalch, RPM-to-RCF).',
    'Tentative or concluded cycle notices are marked transparently without fabricated deadlines or inflated vacancy counts.',
  ];

  const referenceBooks = [
    { title: 'Lehninger Principles of Biochemistry', meta: 'Nelson & Cox · 8th Edition' },
    { title: 'Molecular Biology of the Cell', meta: 'Alberts et al. · 7th Edition' },
    { title: 'Kuby Immunology', meta: 'Punt, Stranford, Jones & Owen · 8th Edition' },
    { title: 'Bioprocess Engineering Principles', meta: 'Pauline M. Doran · 2nd Edition' },
    { title: 'Brock Biology of Microorganisms', meta: 'Madigan et al. · 16th Edition' },
    { title: 'Gene Cloning and DNA Analysis', meta: 'T.A. Brown · 8th Edition' },
    { title: 'Molecular Cell Biology', meta: 'Lodish et al. · 9th Edition' },
    { title: 'Molecular Cloning: A Laboratory Manual', meta: 'Green & Sambrook · CSHL Press' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header & Section Anchors */}
      <header id="mission" className="space-y-5 border-b border-slate-200 dark:border-slate-800 pb-8">
        <div className="text-xs font-mono text-cyan-700 dark:text-cyan-400 uppercase tracking-wider font-semibold">
          Academic Identity &amp; Public Charter
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          About {siteBrandName}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {t(
            'BioScience Hub is an independent, open-access biotechnology academic encyclopedia, wet-lab instrumentation reference, and verified career bulletin built to deliver scientific rigor and dual-language comprehension to scholars across India.',
            'BioScience Hub ek independent open-access academic platform hai jo B.Sc., M.Sc., B.Tech aur Ph.D. biotechnology scholars ko authentic scientific concepts, lab tools aur verified exam/career notices provide karta hai.'
          )}
        </p>

        {/* Precision Quick Anchor Strip */}
        <nav aria-label="About page sections" className="flex flex-wrap items-center gap-2 pt-2 text-xs">
          {quickJumpSections.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-cyan-500 hover:text-cyan-700 dark:hover:text-cyan-400 font-medium transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      {/* Key Scale Telemetry Strip (Tabular Monospace) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Core Subjects', value: '11', unit: 'Disciplines' },
          { label: 'National Exams', value: '6', unit: 'Portals' },
          { label: 'Lab Instruments', value: '18', unit: 'Guides' },
          { label: 'Lab Calculators', value: '9', unit: 'Modules' },
        ].map((metric) => (
          <div
            key={metric.label}
            className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800"
          >
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {metric.label}
            </div>
            <div className="mt-1 flex items-baseline">
              <span className="text-2xl font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                {metric.value}
              </span>
              <span className="text-xs font-mono uppercase text-slate-500 dark:text-slate-400 ml-1.5">
                {metric.unit}
              </span>
            </div>
          </div>
        ))}
      </section>

      {/* Core Platform Pillars */}
      <section id="pillars" className="space-y-5">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 font-semibold">
            Academic Coverage
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Four Integrated Pillars of Biotechnology Learning
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <BookOpen className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              11 Canonical Biotechnology Subjects
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Structured from Cell Biology, Biochemistry, and Molecular Biology to Recombinant DNA Technology, Immunology, Bioinformatics, and Bioprocess Engineering across Units, Chapters, and Subtopics.
            </p>
            <Link to="/subjects" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline pt-1">
              <span>Explore Subjects</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <Globe className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Bilingual English &amp; Roman Hinglish
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Every core module can be read in academic English or conversational Roman-script Hinglish (never Devanagari), helping students build sharp mechanistic clarity without language barriers.
            </p>
            <Link to="/resources" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline pt-1">
              <span>Browse Free Primers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <GraduationCap className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              6 National Competitive Exam Portals
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Focused syllabus guides and marking breakdowns for GAT-B (DBT NTA), DBT-JRF / BET, GATE Biotechnology, IIT JAM Biotechnology, CUET-PG Life Sciences, and CSIR-NET Life Sciences.
            </p>
            <Link to="/exams" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline pt-1">
              <span>View Exam Portals</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <FlaskConical className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Lab Zone &amp; Verified Careers
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Bridges dry theory with 18 wet-lab instrument manuals, standardized benchtop protocols, 9 quantitative lab calculators, plus source-verified Biotech Jobs, Internships, Scholarships, and Ph.D. admissions.
            </p>
            <Link to="/lab-zone" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline pt-1">
              <span>Open Lab Zone</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Editorial Verification Policy */}
      <section id="verification" className="p-6 sm:p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Editorial Verification &amp; Zero-Fabrication Charter
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Our editorial policy prioritizes verifiable primary notices over unvetted aggregation. Every listing or exam update carries explicit audit dates and primary links so scholars can independently cross-check official circulars before submitting applications.
        </p>
        <ul className="space-y-2.5 pt-1">
          {verificationCheckpoints.map((point, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Independent Ecosystem Clarification */}
      <section id="ecosystem" className="p-6 sm:p-8 bg-slate-100 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 font-semibold">
          Connected Ecosystem · Independent Accounts
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {siteBrandName} &amp; BioScience Mastery
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {siteBrandName} focuses on encyclopedic subject modules, lab instrumentation, scientific calculators, weekly editions, and verified careers. For intensive competitive mock test practice and exam coaching, learners may optionally visit our sister portal, BioScience Mastery. Both websites operate strictly independent accounts and separate login sessions.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/sections"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-xs font-semibold transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Explore All Hub Sections</span>
          </Link>
          {ecosystem.activeFlags?.examsPortal !== false && (
            <a
              href={ecosystem.examsPortal || 'https://biosciencemastery.vercel.app/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-cyan-500 text-xs font-semibold transition-colors"
            >
              <span>Visit BioScience Mastery</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </section>

      {/* Textbooks & Citations */}
      <section id="references" className="bg-slate-900 text-white p-6 sm:p-8 rounded-2xl border border-slate-800 space-y-4">
        <h2 className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-semibold">
          Authoritative Reference Works Referenced in Curriculum
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
          {referenceBooks.map((book) => (
            <div key={book.title} className="p-3 bg-slate-800/70 rounded-lg border border-slate-700/60">
              <div className="font-semibold text-white">{book.title}</div>
              <div className="text-[11px] font-mono text-slate-400 mt-0.5">{book.meta}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Direct Support & Legal Strip */}
      <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Have an Errata Notice, Institutional Update, or Inquiry?
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Reach our editorial board directly or browse all public policies.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-xs font-semibold transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Contact Us</span>
          </Link>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Jobs Portal</span>
          </Link>
          <Link
            to="/privacy-policy"
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Privacy &amp; Terms
          </Link>
        </div>
      </section>
    </div>
  );
};
