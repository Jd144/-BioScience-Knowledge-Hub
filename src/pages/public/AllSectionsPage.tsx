import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Briefcase,
  GraduationCap,
  Zap,
  Award,
  Building2,
  FlaskConical,
  Wrench,
  Calculator,
  Newspaper,
  Compass,
  Download,
  Users,
  Mail,
  Info,
  ShieldCheck,
  FileText,
  Scale,
  ArrowRight,
  Microscope,
  Sparkles,
  CalendarDays
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface SectionItem {
  title: string;
  description: string;
  to: string;
  countLabel: string;
  icon: React.ReactNode;
}

interface SectionGroup {
  index: string;
  heading: string;
  subtitle: string;
  items: SectionItem[];
}

export const AllSectionsPage: React.FC = () => {
  const { t } = useLanguage();

  const groups: SectionGroup[] = [
    {
      index: '01',
      heading: 'Academic Learning & Dispatches',
      subtitle: 'Structured life science curriculum, weekly curated digests, and verified regulatory reporting.',
      items: [
        {
          title: 'Core Biotechnology Subjects',
          description: '11 core disciplines arranged by Units, Chapters, and Bilingual EN / Roman Hinglish notes.',
          to: '/subjects',
          countLabel: '11 Subjects',
          icon: <BookOpen className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
        },
        {
          title: 'BioScience Weekly Edition',
          description: 'Curated weekly academic & opportunity bulletin synthesized from verified official releases.',
          to: '/weekly-edition',
          countLabel: 'Weekly Issue',
          icon: <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />,
        },
        {
          title: 'Biotechnology News',
          description: 'Objective dispatches on CDSCO/DCGI filings, BIRAC bioeconomy reports, and research policy.',
          to: '/news',
          countLabel: 'News Desk',
          icon: <Newspaper className="w-4 h-4 text-rose-700 dark:text-rose-400" />,
        },
        {
          title: 'Free Downloads & Primers',
          description: 'Printable bioprocess kinetics sheets, enzyme inhibition guides, and buffer SOP manuals.',
          to: '/resources',
          countLabel: 'Free PDFs',
          icon: <Download className="w-4 h-4 text-slate-700 dark:text-slate-300" />,
        },
      ],
    },
    {
      index: '02',
      heading: 'Competitive Examination Portals',
      subtitle: 'Official marking schemes, eligibility rules, and unit-wise syllabus references for Indian exams.',
      items: [
        {
          title: 'All 6 National Exam Portals',
          description: 'Compare GAT-B, DBT-JRF, GATE-BT, IIT JAM, CUET-PG, and CSIR-NET side-by-side.',
          to: '/exams',
          countLabel: '6 Portals',
          icon: <Zap className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
        },
        {
          title: 'GAT-B (DBT NTA)',
          description: 'M.Sc. Biotechnology entrance guide, Section A/B weightage, and participating institutes.',
          to: '/exams/gat-b',
          countLabel: 'GAT-B',
          icon: <GraduationCap className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
        },
        {
          title: 'CSIR-NET Life Sciences',
          description: 'Complete 13-unit CSIR-UGC NET framework, Part A/B/C scoring breakdown, and JRF cutoffs.',
          to: '/exams/csir-net',
          countLabel: '13 Units',
          icon: <GraduationCap className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />,
        },
        {
          title: 'GATE Biotechnology (BT)',
          description: 'GA, Engineering Mathematics, Bioprocess, and MSQ/NAT negative marking guide.',
          to: '/exams/gate-bt',
          countLabel: 'GATE-BT',
          icon: <GraduationCap className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
        },
      ],
    },
    {
      index: '03',
      heading: 'Laboratory Zone & Quantitative Tools',
      subtitle: 'Wet-lab operating mechanics, validated SOPs, and dimensionally verified calculators.',
      items: [
        {
          title: 'Laboratory Instruments',
          description: 'Working principles, calibration, and safety precautions for 18 analytical instruments.',
          to: '/lab-zone/instruments',
          countLabel: '18 Instruments',
          icon: <Wrench className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
        },
        {
          title: 'Validated Lab Protocols',
          description: 'Step-by-step plasmid prep, SDS-PAGE, Bradford assay, and sterile culture SOPs.',
          to: '/lab-zone/protocols',
          countLabel: 'SOP Library',
          icon: <FlaskConical className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
        },
        {
          title: 'Scientific Calculators',
          description: 'Interactive Molarity, Dilution (C1V1=C2V2), RPM-to-RCF, Beer-Lambert, and DNA purity tools.',
          to: '/lab-zone/calculators',
          countLabel: '9 Modules',
          icon: <Calculator className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />,
        },
      ],
    },
    {
      index: '04',
      heading: 'Jobs, Fellowships & Admissions',
      subtitle: 'Verified recruitment bulletins, summer training programs, and national funding schemes.',
      items: [
        {
          title: 'Biotech Jobs & JRF Openings',
          description: 'Project Associate, JRF/SRF, QA/QC, and bioinformatics openings at CSIR, DBT & industry.',
          to: '/jobs',
          countLabel: 'Verified Jobs',
          icon: <Briefcase className="w-4 h-4 text-blue-700 dark:text-blue-400" />,
        },
        {
          title: 'Summer Internships',
          description: 'IASc-INSA-NASI SRFP, CSIR-SRTP, IIT/TIFR VSRP fellowships with real application links.',
          to: '/internships',
          countLabel: 'Fellowships',
          icon: <Microscope className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />,
        },
        {
          title: 'Scholarships & Fellowships',
          description: 'DBT-JRF, DST-INSPIRE, and ICMR national doctoral and postgraduate funding awards.',
          to: '/scholarships',
          countLabel: 'Scholarships',
          icon: <Award className="w-4 h-4 text-teal-700 dark:text-teal-400" />,
        },
        {
          title: 'M.Sc. & Ph.D. Admissions',
          description: 'Centralized admission announcements for IISc, JNU, TIFR JGEEBILS, RCB, and IITs.',
          to: '/admissions',
          countLabel: 'Admissions',
          icon: <Building2 className="w-4 h-4 text-purple-700 dark:text-purple-400" />,
        },
        {
          title: 'Research Proposals & Grants',
          description: 'BIRAC BIG, DST-SERB, and India Alliance extramural research funding calls.',
          to: '/research-proposals',
          countLabel: 'Grants',
          icon: <Scale className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
        },
        {
          title: 'Career Guidance & Roadmaps',
          description: 'Role-specific skill progressions, salary benchmarks, and hiring organization profiles.',
          to: '/career-guidance',
          countLabel: 'Roadmaps',
          icon: <Compass className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
        },
      ],
    },
    {
      index: '05',
      heading: 'Community, About & Governance',
      subtitle: 'Journal clubs, academic workshops, editorial transparency, and direct communication.',
      items: [
        {
          title: 'Conferences & Events',
          description: 'National genomics symposia, poster deadlines, and biotechnology summits across India.',
          to: '/events',
          countLabel: 'Events',
          icon: <CalendarDays className="w-4 h-4 text-slate-700 dark:text-slate-300" />,
        },
        {
          title: 'Hands-on Workshops & Awards',
          description: 'CRISPR-Cas9, flow cytometry, bioprocess training workshops, and research awards.',
          to: '/workshops',
          countLabel: 'Workshops',
          icon: <Award className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
        },
        {
          title: 'Research Clubs & Circles',
          description: 'Open scholar discussion circles and critical peer-reviewed paper reading groups.',
          to: '/research-clubs',
          countLabel: 'Clubs',
          icon: <Users className="w-4 h-4 text-pink-700 dark:text-pink-400" />,
        },
        {
          title: 'Weekly Newsletter',
          description: 'Subscribe to receive Monday digests on jobs, fellowships, and exam notifications.',
          to: '/newsletter',
          countLabel: 'Newsletter',
          icon: <Mail className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
        },
        {
          title: 'About BioScience Hub',
          description: 'Academic mission, editorial verification standards, curriculum architecture, and references.',
          to: '/about',
          countLabel: 'About',
          icon: <Info className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
        },
        {
          title: 'Contact Editorial Desk',
          description: 'Report curriculum errata, verify institutional notices, or reach our academic desk.',
          to: '/contact',
          countLabel: 'Contact',
          icon: <Mail className="w-4 h-4 text-blue-700 dark:text-blue-400" />,
        },
        {
          title: 'Privacy, Terms & Disclaimer',
          description: 'Data handling charter, academic fair-use terms, and source verification disclaimer.',
          to: '/privacy-policy',
          countLabel: 'Policies',
          icon: <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-slate-300" />,
        },
        {
          title: 'Academic Verification Disclaimer',
          description: 'Explicit standards on government portal cross-checks and wet-lab calculation responsibility.',
          to: '/disclaimer',
          countLabel: 'Disclaimer',
          icon: <FileText className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
        },
      ],
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Header */}
      <div className="max-w-3xl space-y-3 border-b border-slate-200 dark:border-slate-800 pb-8">
        <div className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 font-semibold">
          Complete Platform Architecture
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {t('All BioScience Hub Sections', 'BioScience Hub ke Sabhi Dedicated Sections')}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          {t(
            'Navigate directly to every specialized section of BioScience Knowledge Hub—spanning core biotechnology subjects, national exam portals, wet-lab tools, career bulletins, and editorial policies.',
            'Har dedicated section ek click me kholein: 11 biotechnology subjects, 6 entrance exam portals, lab instruments, jobs, scholarships, admissions, about aur contact.'
          )}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/about"
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg transition-colors"
          >
            Read About & Editorial Rigor
          </Link>
          <Link
            to="/contact"
            className="px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            Contact Editorial Desk
          </Link>
        </div>
      </div>

      {/* Grouped Directory Sections */}
      <div className="space-y-12">
        {groups.map((group) => (
          <section key={group.index} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-mono tabular-nums text-cyan-700 dark:text-cyan-400 font-semibold uppercase tracking-wider">
                  Section {group.index}
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {group.heading}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                {group.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {group.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/60 dark:hover:border-cyan-500/60 rounded-xl p-5 flex flex-col justify-between transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        {item.icon}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {item.countLabel}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-cyan-700 dark:group-hover:text-cyan-400 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                    <span>Open Section</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
