import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { CORE_SUBJECTS, SAMPLE_TOPIC_DETAILS } from '../../data/subjectsData.ts';
import type { Subject } from '../../types/index.ts';
import { TOPICS_COMPREHENSIVE_KNOWLEDGE, MultiLevelTopicData } from '../../data/topicsKnowledgeBase.ts';
import { GroundedSearchAssistant } from '../../components/common/GroundedSearchAssistant.tsx';
import { MathFormula } from '../../components/common/MathFormula.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { getTopicStudyMeta } from '../../utils/subjectCounts.ts';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Sparkles,
  Zap,
  Award,
  AlertTriangle,
  HelpCircle,
  Database,
  Calculator,
  FileText,
  Check,
  X,
  GraduationCap
} from 'lucide-react';

export const TopicDetailPage: React.FC = () => {
  const { slug, topic: topicSlug } = useParams<{ slug: string; topic: string }>();
  const { language } = useLanguage();
  const { ecosystem } = useSiteConfig();
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [learningTier, setLearningTier] = useState<'all' | 'basic' | 'intermediate' | 'advanced'>('all');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [liveSubject, setLiveSubject] = useState<(Subject & { units?: any[] }) | null>(null);
  const [liveTopic, setLiveTopic] = useState<any | null>(null);
  const [topicArticles, setTopicArticles] = useState<any[]>([]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    Promise.all([
      safeFetchJson<Subject & { units?: any[] }>(`/api/public/subjects/${encodeURIComponent(slug)}`, { cache: 'no-store' }),
      safeFetchJson<{ articles: any[] }>(`/api/public/articles?subjectSlug=${encodeURIComponent(slug)}`, { cache: 'no-store' }),
    ])
      .then(([subRes, artRes]) => {
        if (!active) return;
        if (subRes.ok && subRes.data) {
          setLiveSubject(subRes.data);
          let matched: any = null;
          for (const u of subRes.data.units || []) {
            for (const ch of u.chapters || []) {
              const found = (ch.topics || []).find((t: any) => t.slug === topicSlug || t.id === topicSlug);
              if (found) {
                matched = found;
                break;
              }
            }
            if (matched) break;
          }
          setLiveTopic(matched);
        }
        if (artRes.ok && artRes.data && Array.isArray(artRes.data.articles)) {
          const filtered = artRes.data.articles.filter(
            (a) => !a.topicSlug || a.topicSlug === topicSlug
          );
          setTopicArticles(filtered);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug, topicSlug]);

  const subject = liveSubject || CORE_SUBJECTS.find((s) => s.slug === slug);
  const curatedTopic: MultiLevelTopicData | undefined = topicSlug ? TOPICS_COMPREHENSIVE_KNOWLEDGE[topicSlug] : undefined;
  const legacySample = topicSlug ? SAMPLE_TOPIC_DETAILS[topicSlug] : undefined;

  // Synthesize rich topic details whether predefined or dynamically generated for any topic in the 11 subjects
  const formattedTitle = topicSlug
    ? topicSlug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
    : 'Biotechnology Topic';

  const topicData: MultiLevelTopicData = curatedTopic || {
    slug: topicSlug || 'topic',
    subjectSlug: slug || 'molecular-biology',
    title: {
      en: legacySample?.title.en || `${formattedTitle}: Foundational to Advanced Mechanisms`,
      hinglish: legacySample?.title.hinglish || `${formattedTitle}: Basic se Advanced Concepts`,
    },
    difficulty: legacySample?.difficulty || 'Intermediate',
    readTimeMin: legacySample?.readTimeMin || 14,
    basicLevel: {
      overview: {
        en: legacySample?.content.en.introduction || `Comprehensive study of ${formattedTitle} within the ${subject?.name.en || 'Biotechnology'} syllabus, bridging molecular foundations, enzymatic cascades, and competitive examination requirements.`,
        hinglish: legacySample?.content.hinglish.introduction || `${formattedTitle} ke core concepts, molecular pathways, aur competitive exams ke important rules ka detailed study.`,
      },
      analogy: {
        en: `Consider ${formattedTitle} like a high-precision factory assembly line where each macromolecule fulfills an exact kinetic role, strictly regulated by allosteric feedback and energy thresholds.`,
        hinglish: `${formattedTitle} ko ek high-tech automated factory samjhein jahan har protein aur enzyme ka specific kaam hota hai aur feedback loops se reaction rate control hoti hai.`,
      },
      corePrinciples: [
        {
          en: 'Thermodynamic driving forces: Reactions proceed spontaneously only when Gibbs free energy change (ΔG) is negative.',
          hinglish: 'Thermodynamic rule: Reaction tabhi spontaneous hoti hai jab Gibbs free energy change (ΔG) negative ho.',
        },
        {
          en: 'Stereochemical specificity: Molecular recognition relies on complementary non-covalent bonding geometries.',
          hinglish: 'Stereochemical fit: Molecules specific non-covalent bonds (H-bonds, ionic bonds) se interact karte hain.',
        },
      ],
      basicVocabulary: legacySample?.definitions || [
        {
          term: 'Macromolecular Complex',
          en: 'Stable assembly of proteins, nucleic acids, or lipids coordinating a cellular process.',
          hinglish: 'Proteins aur nucleic acids ka stable group jo specific biological function execute karta hai.',
        },
        {
          term: 'Rate-Limiting Step',
          en: 'The slowest elementary step in a metabolic or signaling pathway determining overall throughput.',
          hinglish: 'Poore pathway ka sabse slow step jo overall reaction speed ko control karta hai.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: legacySample?.content.en.mechanism.map((m) => ({ en: m, hinglish: m })) || [
        {
          en: 'Initiation: High-affinity binding to target recognition sites triggered by allosteric conformational shifts.',
          hinglish: 'Initiation: Target sequence par specific proteins bind karke active complex banate hain.',
        },
        {
          en: 'Catalytic Propagation: Enzyme stabilizes transition state through acid-base catalysis and nucleophilic attack.',
          hinglish: 'Elongation: Transition state stabilize karke continuous reaction execute hoti hai.',
        },
        {
          en: 'Termination & Dissociation: Hydrolysis of high-energy phosphate bonds (GTP/ATP) resets the catalytic cycle.',
          hinglish: 'Termination: High-energy bond hydrolysis se complex release ho jata hai.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Molecular Recognition & Substrate Binding',
          en: 'Specific docking of reactant molecules into hydrophobic catalytic clefts.',
          hinglish: 'Substrate active site me dock hota hai through hydrogen bonding aur electrostatic forces.',
        },
        {
          step: 2,
          title: 'Transition State Lowering',
          en: 'Catalytic residues lower the free activation energy barrier (ΔG‡).',
          hinglish: 'Enzyme activation energy barrier ko reduce karta hai.',
        },
        {
          step: 3,
          title: 'Product Release & Regeneration',
          en: 'Formed products dissociate, restoring enzyme to native ground state.',
          hinglish: 'Product release hota hai aur enzyme wapas ready ho jata hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'High-Resolution SDS-PAGE & Western Blotting for protein expression and molecular weight validation.',
          hinglish: 'SDS-PAGE aur Western Blotting se protein size aur presence verify ki jaati hai.',
        },
        {
          en: 'Surface Plasmon Resonance (SPR) to determine real-time association (ka) and dissociation (kd) binding constants.',
          hinglish: 'SPR technique se real-time binding kinetics aur Kd value calculate karte hain.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: 'Divalent cation cofactor (Mg2+ / Mn2+) coordination stabilizes negatively charged polyphosphate backbones.',
          hinglish: 'Mg2+ ions phosphate charges ko neutralize karke enzymatic catalysis me help karte hain.',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: `Cellular homeostasis for ${formattedTitle} operates under non-equilibrium steady-state thermodynamics, where directional flux is determined by the actual free energy change (ΔG = ΔG° + RT ln Q) and regulatory checkpoint thresholds.`,
        hinglish: `${formattedTitle} living cells me non-equilibrium steady-state me operate karta hai, jahan actual energy balance (ΔG = ΔG° + RT ln Q) aur regulatory checkpoints process ko drive karte hain.`,
      },
      mathematicalEquations: [
        {
          name: 'Cellular Free-Energy Driving Force',
          formula: 'ΔG = ΔG° + RT * ln([Products] / [Reactants])',
          description: 'Computes the net thermodynamic driving potential across physiological concentrations.',
        },
        {
          name: 'Standard Energy–Equilibrium Relation',
          formula: 'ΔG° = -RT * ln(Q)',
          description: 'Connects standard free-energy change with molecular affinity and equilibrium ratios.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'Liquid-Liquid Phase Separation (LLPS): Membraneless condensates concentrate regulatory assemblies inside intact cells without lipid boundaries.',
          hinglish: 'Living cells me LLPS compartments regulatory complexes ko bina membrane ke concentrate karte hain.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET / GATE Biotechnology',
          pitfall: 'Assuming in vitro standard ΔG° values dictate intracellular reaction direction.',
          correction: 'Living cells continuously maintain non-equilibrium reactant/product ratios Q so pathways with positive ΔG° still proceed forward when coupled to ATP hydrolysis or rapid product consumption.',
        },
      ],
      scienceDatabases: {
        pdbId: '1BNA',
        pdbTitle: 'Crystal structure of a B-DNA dodecamer at 1.9 Angstrom resolution',
        alphaFoldUniProt: 'P04637',
        alphaFoldProtein: 'Cellular tumor antigen p53',
        pubchemCid: 5957,
        pubchemName: 'Adenosine Triphosphate (ATP)',
        uniprotId: 'P04637',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: `Under physiological intracellular steady-state conditions in ${subject?.name.en || 'Life Sciences'}, what governs the net direction of a biological process?`,
          hinglish: `Cell ke andar biological pathway ki actual forward direction kaun sa thermodynamic parameter decide karta hai?`,
        },
        options: [
          'The actual Gibbs free energy change (ΔG = ΔG° + RT ln Q)',
          'Standard enthalpy (ΔH°) alone regardless of concentration',
          'Activation energy barrier (ΔG‡) determining equilibrium favorability',
          'Standard pH 0 reference state exclusively',
        ],
        correctIndex: 0,
        explanation: {
          en: 'While standard ΔG° assumes 1 M concentrations, living cells operate far from equilibrium. Therefore actual ΔG = ΔG° + RT ln Q determines whether a step proceeds spontaneously forward (ΔG < 0).',
          hinglish: 'Living cell me concentration ratios constant change hote hain, isliye actual ΔG = ΔG° + RT ln Q reaction direction decide karta hai.',
        },
        examSource: 'CSIR-NET / GATE Core Biophysics',
      },
    ],
    references:
      Array.isArray(liveTopic?.references) && liveTopic.references.length > 0
        ? liveTopic.references.map((r: any) =>
            typeof r === 'string'
              ? { citation: r, type: 'Textbook' as const }
              : { citation: r.citation || String(r), doiOrLink: r.doiOrLink, type: 'Textbook' as const }
          )
        : legacySample?.references.map((r) => ({ citation: r.citation, doiOrLink: r.doiOrLink, type: 'Textbook' as const })) || [
            { citation: 'Lehninger Principles of Biochemistry. 8th Edition, W. H. Freeman.', type: 'Textbook' },
            { citation: 'Alberts B. et al. Molecular Biology of the Cell. 7th Edition, Garland Science.', doiOrLink: 'https://www.ncbi.nlm.nih.gov/books/NBK26850/', type: 'Textbook' },
          ],
  };

  if (liveTopic) {
    if (liveTopic.title?.en) {
      topicData.title = {
        en: liveTopic.title.en,
        hinglish: liveTopic.title.hinglish || liveTopic.title.en,
      };
    }
    if (liveTopic.difficulty) {
      topicData.difficulty = liveTopic.difficulty;
    }
    if (typeof liveTopic.readTimeMin === 'number' && liveTopic.readTimeMin > 0) {
      topicData.readTimeMin = liveTopic.readTimeMin;
    }
    if (liveTopic.summary && typeof liveTopic.summary === 'string') {
      topicData.basicLevel.overview.en = liveTopic.summary;
    }
  }

  const editorialNotesText =
    language === 'hinglish'
      ? liveTopic?.contentHinglish || liveTopic?.contentEn || ''
      : liveTopic?.contentEn || liveTopic?.contentHinglish || '';
  const editorialKeyPoints: string[] = Array.isArray(liveTopic?.keyPoints) ? liveTopic.keyPoints : [];
  const hasEditorialNotes = Boolean(
    editorialNotesText.trim() || editorialKeyPoints.length > 0 || topicArticles.length > 0
  );
  const studyMeta = getTopicStudyMeta(topicSlug || topicData.slug, slug || topicData.subjectSlug, topicData.readTimeMin);
  const masteryExamsUrl = ecosystem.examsPortal;

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    setRevealedSolutions((prev) => ({ ...prev, [qIdx]: true }));
  };

  const tocSections = [
    { id: 'topic-summary', label: language === 'hinglish' ? 'Summary' : 'Summary' },
    ...(hasEditorialNotes ? [{ id: 'faculty-notes', label: 'Faculty Notes' }] : []),
    ...(learningTier === 'all' || learningTier === 'basic'
      ? [{ id: 'level-1', label: 'Level 1 · Beginner' }]
      : []),
    ...(learningTier === 'all' || learningTier === 'intermediate'
      ? [{ id: 'level-2', label: 'Level 2 · Core Mechanism' }]
      : []),
    ...(learningTier === 'all' || learningTier === 'advanced'
      ? [
          { id: 'level-3', label: 'Level 3 · Exam Traps' },
          { id: 'cross-references', label: 'Cross-References' },
        ]
      : []),
    { id: 'practice-quiz', label: 'Practice Quiz' },
    { id: 'references', label: 'References' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="lg:flex lg:items-start lg:gap-10">
        {/* Sticky Desktop Sidebar Table of Contents */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-24 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold">
              Table of Contents
            </div>
            <nav className="space-y-1 text-xs" aria-label="Topic Table of Contents">
              {tocSections.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="block px-3 py-1.5 rounded-lg text-slate-600 hover:text-cyan-800 hover:bg-cyan-50/70 font-medium transition-colors"
                >
                  {sec.label}
                </a>
              ))}
            </nav>
            <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px]">
              <div className="flex items-center justify-between text-slate-600">
                <span>Read Time</span>
                <span className="font-mono font-semibold text-slate-900">{studyMeta.readTimeMin} min</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Exam Weightage</span>
                <span
                  className={`font-semibold px-2 py-0.5 rounded-full ${
                    studyMeta.examWeightage === 'High'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-blue-50 text-blue-800 border border-blue-200'
                  }`}
                >
                  {studyMeta.examWeightage}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Comfortable Reading Column */}
        <div className="flex-1 max-w-3xl mx-auto lg:mx-0 space-y-10 min-w-0">
          {/* Navigation Breadcrumbs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/subjects" className="hover:text-slate-900 font-medium">
                Subjects
              </Link>
              <span>/</span>
              <Link to={`/subjects/${slug}`} className="hover:text-slate-900 font-medium">
                {subject?.name.en || 'Subject'}
              </Link>
              <span>/</span>
              <span className="text-slate-900 font-semibold truncate max-w-sm">
                {language === 'hinglish' ? topicData.title.hinglish : topicData.title.en}
              </span>
            </div>

            <button
              onClick={() => setIsBookmarked(!isBookmarked)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors self-start sm:self-auto ${
                isBookmarked
                  ? 'bg-cyan-50 text-cyan-800 border-cyan-300 font-bold'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-cyan-700 text-cyan-700' : ''}`} />
              <span>{isBookmarked ? 'Bookmarked' : 'Save for Revision'}</span>
            </button>
          </div>

          {/* Main Title & Metadata */}
          <div id="topic-summary" className="scroll-mt-24">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-3 flex-wrap">
              <span className="font-bold text-cyan-700 uppercase tracking-wider font-mono bg-cyan-50 px-2.5 py-0.5 rounded-full border border-cyan-200">
                {topicData.difficulty} Tier
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                <Clock className="w-3 h-3 text-slate-500" /> {studyMeta.readTimeMin} min read
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold border ${
                  studyMeta.examWeightage === 'High'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-blue-50 text-blue-800 border-blue-200'
                }`}
              >
                <Award className="w-3 h-3" /> CSIR-NET / GATE: {studyMeta.examWeightage} Weightage
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {language === 'hinglish' ? topicData.title.hinglish : topicData.title.en}
            </h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              {language === 'hinglish' ? topicData.basicLevel.overview.hinglish : topicData.basicLevel.overview.en}
            </p>
          </div>

          {/* MULTI-LEVEL LEARNING TIER SELECTOR */}
          <div className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold px-3 py-1 mb-1">
              Select Learning Depth Level:
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => setLearningTier('all')}
                className={`p-3 rounded-xl text-left border transition-all ${
                  learningTier === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                  <span>All Levels</span>
                </div>
                <div className={`text-[10px] mt-0.5 ${learningTier === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
                  Complete Syllabus
                </div>
              </button>

              <button
                onClick={() => setLearningTier('basic')}
                className={`p-3 rounded-xl text-left border transition-all ${
                  learningTier === 'basic'
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                    : 'bg-emerald-50/50 text-emerald-900 border-emerald-200 hover:bg-emerald-50'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <span>Level 1 · Beginner</span>
                </div>
                <div className={`text-[10px] mt-0.5 ${learningTier === 'basic' ? 'text-emerald-100' : 'text-emerald-700'}`}>
                  Foundations & Analogies
                </div>
              </button>

              <button
                onClick={() => setLearningTier('intermediate')}
                className={`p-3 rounded-xl text-left border transition-all ${
                  learningTier === 'intermediate'
                    ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                    : 'bg-blue-50/50 text-blue-900 border-blue-200 hover:bg-blue-50'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <span>Level 2 · Core Mechanism</span>
                </div>
                <div className={`text-[10px] mt-0.5 ${learningTier === 'intermediate' ? 'text-blue-100' : 'text-blue-700'}`}>
                  Steps, Assays & Pathways
                </div>
              </button>

              <button
                onClick={() => setLearningTier('advanced')}
                className={`p-3 rounded-xl text-left border transition-all ${
                  learningTier === 'advanced'
                    ? 'bg-purple-700 text-white border-purple-700 shadow-sm'
                    : 'bg-purple-50/50 text-purple-900 border-purple-200 hover:bg-purple-50'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <span>Level 3 · Exam Traps</span>
                </div>
                <div className={`text-[10px] mt-0.5 ${learningTier === 'advanced' ? 'text-purple-100' : 'text-purple-700'}`}>
                  Biophysics & Pitfalls
                </div>
              </button>
            </div>
          </div>

      {/* EDITORIAL CMS STUDY NOTES & KEY POINTS (IF CONFIGURED IN ADMIN) */}
      {hasEditorialNotes && (
        <section id="faculty-notes" className="scroll-mt-24 bg-cyan-50/70 rounded-2xl border border-cyan-200 p-6 sm:p-8 space-y-5 shadow-2xs">
          <div className="border-b border-cyan-200/80 pb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-900 font-mono flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-700" />
              <span>Faculty Study Notes & Verified Briefings</span>
            </h2>
            <span className="text-[11px] font-mono text-cyan-800 bg-white px-2 py-0.5 rounded border border-cyan-200">
              {language === 'hinglish' ? 'Hinglish / Bilingual Notes' : 'Curriculum Notes'}
            </span>
          </div>

          {editorialNotesText.trim() && (
            <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line bg-white p-4 rounded-xl border border-cyan-100">
              {editorialNotesText}
            </div>
          )}

          {editorialKeyPoints.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-900 font-mono">
                Key Exam & Concept Highlights
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {editorialKeyPoints.map((kp, i) => (
                  <div key={i} className="flex items-start gap-2 bg-white p-3 rounded-xl border border-cyan-100 text-xs text-slate-800">
                    <CheckCircle2 className="w-4 h-4 text-cyan-600 shrink-0 mt-0.5" />
                    <span>{kp}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {topicArticles.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-900 font-mono">
                Published Knowledge Articles
              </div>
              {topicArticles.map((art) => (
                <div key={art.id} className="bg-white p-4 rounded-xl border border-cyan-100 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>{art.author}</span>
                    <span>Verified {art.lastVerifiedDate}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{art.title}</h3>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">{art.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 1: LEVEL 1 BASIC FOUNDATIONS */}
      {(learningTier === 'all' || learningTier === 'basic') && (
        <section id="level-1" className="scroll-mt-24 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900 font-mono flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">
                01
              </span>
              <span>Level 1: Basic Foundations & Conceptual Analogies</span>
            </h2>
            <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              Level 1 · Beginner
            </span>
          </div>

          {/* Intuitive Real-World Analogy */}
          <div className="p-4 bg-cyan-50/60 border border-cyan-200 rounded-xl space-y-1.5">
            <div className="text-xs font-bold text-cyan-900 flex items-center gap-1.5 font-mono">
              <Sparkles className="w-3.5 h-3.5 text-cyan-600" />
              <span>Real-World Intuitive Analogy:</span>
            </div>
            <p className="text-xs sm:text-sm text-cyan-950 leading-relaxed italic">
              {language === 'hinglish' ? topicData.basicLevel.analogy.hinglish : topicData.basicLevel.analogy.en}
            </p>
          </div>

          {/* Core Principles */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
              Core Foundational Principles
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topicData.basicLevel.corePrinciples.map((cp, idx) => (
                <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-cyan-600 mb-1.5" />
                  <span>{language === 'hinglish' ? cp.hinglish : cp.en}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Basic Vocabulary */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
              Essential Scientific Terminology
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topicData.basicLevel.basicVocabulary.map((voc, idx) => (
                <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="font-bold text-xs text-slate-900 font-mono block">{voc.term}</span>
                  <span className="text-xs text-slate-600 mt-1 block leading-relaxed">
                    {language === 'hinglish' ? voc.hinglish : voc.en}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: LEVEL 2 INTERMEDIATE MECHANISMS */}
      {(learningTier === 'all' || learningTier === 'intermediate') && (
        <section id="level-2" className="scroll-mt-24 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-blue-900 font-mono flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-blue-100 text-blue-800 flex items-center justify-center text-xs">
                02
              </span>
              <span>Level 2: Core Molecular Mechanisms & Reaction Steps</span>
            </h2>
            <span className="text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-full">
              Level 2 · Core Mechanism
            </span>
          </div>

          {/* Sequential Reaction Steps */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
              Step-by-Step Reaction Cascade
            </h3>
            <div className="space-y-3">
              {topicData.intermediateLevel.reactionSteps.map((s) => (
                <div key={s.step} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3.5">
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-mono text-xs flex items-center justify-center font-bold shrink-0 mt-0.5">
                    {s.step}
                  </span>
                  <div className="space-y-1">
                    <span className="font-bold text-xs text-slate-900 block font-mono">{s.title}</span>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {language === 'hinglish' ? s.hinglish : s.en}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Laboratory Assays & Verification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold text-slate-900 mb-2 font-mono uppercase">
                Laboratory Experimental Techniques
              </h4>
              <ul className="text-xs text-slate-600 space-y-2">
                {topicData.intermediateLevel.laboratoryTechniques.map((lt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Zap className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>{language === 'hinglish' ? lt.hinglish : lt.en}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold text-slate-900 mb-2 font-mono uppercase">
                Stoichiometry, Cofactors & ATP Budget
              </h4>
              <ul className="text-xs text-slate-600 space-y-2">
                {topicData.intermediateLevel.stoichiometryAndCofactors.map((sc, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{language === 'hinglish' ? sc.hinglish : sc.en}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: LEVEL 3 ADVANCED & RESEARCH FRONTIER */}
      {(learningTier === 'all' || learningTier === 'advanced') && (
        <section id="level-3" className="scroll-mt-24 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-purple-900 font-mono flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-purple-100 text-purple-900 flex items-center justify-center text-xs">
                03
              </span>
              <span>Level 3: Advanced Biophysics & Competitive Exam Traps</span>
            </h2>
            <span className="text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200 px-2.5 py-0.5 rounded-full">
              Level 3 · Exam Traps
            </span>
          </div>

          {/* Biophysical Thermodynamics */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-900 font-mono uppercase flex items-center gap-2">
              <Calculator className="w-3.5 h-3.5 text-purple-700" />
              <span>Biophysical Thermodynamics & Mathematical Derivation:</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {language === 'hinglish'
                ? topicData.advancedLevel.biophysicalThermodynamics.hinglish
                : topicData.advancedLevel.biophysicalThermodynamics.en}
            </p>
          </div>

          {/* Mathematical Formulations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {topicData.advancedLevel.mathematicalEquations.map((eq, idx) => (
              <div key={idx} className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest block font-bold">
                  {eq.name}
                </span>
                <div className="text-sm text-amber-300 block overflow-x-auto overflow-y-hidden py-2">
                  <MathFormula formula={eq.formula} />
                </div>
                <span className="text-xs text-slate-300 block leading-relaxed">{eq.description}</span>
              </div>
            ))}
          </div>

          {/* Exam Pitfalls & Tricky Traps */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Competitive Examination Pitfalls (CSIR-NET / GATE / GAT-B)</span>
            </h3>
            <div className="space-y-2.5">
              {topicData.advancedLevel.examPitfallsAndTraps.map((ep, idx) => (
                <div key={idx} className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900 font-mono">{ep.exam} Trapping Point:</span>
                    <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-bold">Common Error</span>
                  </div>
                  <p className="text-rose-900 font-medium">❌ Mistake: {ep.pitfall}</p>
                  <p className="text-emerald-900 font-semibold">✓ Official Correction: {ep.correction}</p>
                </div>
              ))}
            </div>
          </div>

          {/* SCIENCE SKILLS DATABASE INTEGRATION HUB */}
          <div id="cross-references" className="scroll-mt-24 p-5 bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-bold font-mono uppercase tracking-wider text-cyan-300">
                  Science Skills Data Cross-References (PDB · AlphaFold · PubChem · UniProtKB)
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">DeepMind Science Skills</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {topicData.advancedLevel.scienceDatabases.pdbId && (
                <a
                  href={`https://www.rcsb.org/structure/${topicData.advancedLevel.scienceDatabases.pdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-slate-800/80 hover:bg-slate-700/80 rounded-xl border border-slate-700 block transition-colors group"
                >
                  <span className="text-[10px] font-mono text-cyan-400 block font-bold">RCSB PDB 3D STRUCTURE</span>
                  <span className="text-xs font-bold text-white block mt-0.5 group-hover:text-cyan-300">
                    PDB ID: {topicData.advancedLevel.scienceDatabases.pdbId}
                  </span>
                  <span className="text-[11px] text-slate-400 block truncate mt-1">
                    {topicData.advancedLevel.scienceDatabases.pdbTitle || 'View Experimental Coordinates'}
                  </span>
                </a>
              )}

              {topicData.advancedLevel.scienceDatabases.alphaFoldUniProt && (
                <a
                  href={`https://alphafold.ebi.ac.uk/entry/${topicData.advancedLevel.scienceDatabases.alphaFoldUniProt}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-slate-800/80 hover:bg-slate-700/80 rounded-xl border border-slate-700 block transition-colors group"
                >
                  <span className="text-[10px] font-mono text-emerald-400 block font-bold">ALPHAFOLD DB PREDICTION</span>
                  <span className="text-xs font-bold text-white block mt-0.5 group-hover:text-emerald-300">
                    AlphaFold: {topicData.advancedLevel.scienceDatabases.alphaFoldUniProt}
                  </span>
                  <span className="text-[11px] text-slate-400 block truncate mt-1">
                    {topicData.advancedLevel.scienceDatabases.alphaFoldProtein || 'AlphaFold pLDDT Structure'}
                  </span>
                </a>
              )}

              {(topicData.advancedLevel.scienceDatabases.uniprotId ||
                topicData.advancedLevel.scienceDatabases.alphaFoldUniProt) && (
                <a
                  href={`https://www.uniprot.org/uniprotkb/${
                    topicData.advancedLevel.scienceDatabases.uniprotId ||
                    topicData.advancedLevel.scienceDatabases.alphaFoldUniProt
                  }`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-slate-800/80 hover:bg-slate-700/80 rounded-xl border border-slate-700 block transition-colors group"
                >
                  <span className="text-[10px] font-mono text-sky-400 block font-bold">UNIPROTKB ANNOTATION</span>
                  <span className="text-xs font-bold text-white block mt-0.5 group-hover:text-sky-300">
                    UniProtKB: {topicData.advancedLevel.scienceDatabases.uniprotId ||
                      topicData.advancedLevel.scienceDatabases.alphaFoldUniProt}
                  </span>
                  <span className="text-[11px] text-slate-400 block truncate mt-1">
                    {topicData.advancedLevel.scienceDatabases.alphaFoldProtein || 'Protein Sequence & Function'}
                  </span>
                </a>
              )}

              {topicData.advancedLevel.scienceDatabases.pubchemCid && (
                <a
                  href={`https://pubchem.ncbi.nlm.nih.gov/compound/${topicData.advancedLevel.scienceDatabases.pubchemCid}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 bg-slate-800/80 hover:bg-slate-700/80 rounded-xl border border-slate-700 block transition-colors group"
                >
                  <span className="text-[10px] font-mono text-amber-400 block font-bold">PUBCHEM CHEMICAL ENTITY</span>
                  <span className="text-xs font-bold text-white block mt-0.5 group-hover:text-amber-300">
                    CID: {topicData.advancedLevel.scienceDatabases.pubchemCid}
                  </span>
                  <span className="text-[11px] text-slate-400 block truncate mt-1">
                    {topicData.advancedLevel.scienceDatabases.pubchemName || 'Chemical Properties & 2D/3D'}
                  </span>
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 4: INTERACTIVE PRACTICE QUIZ */}
      <section id="practice-quiz" className="scroll-mt-24 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 font-mono flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-cyan-700" />
            <span>Interactive Exam Practice Questions</span>
          </h2>
          <span className="text-[11px] font-mono text-slate-500 font-semibold">Immediate Assessment</span>
        </div>

        <div className="space-y-6">
          {topicData.practiceQuestions.map((q, qIdx) => {
            const hasAnswered = quizAnswers[qIdx] !== undefined;
            const selectedOpt = quizAnswers[qIdx];
            const isCorrect = selectedOpt === q.correctIndex;

            return (
              <div key={qIdx} className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded">
                    {q.examSource}
                  </span>
                  {hasAnswered && (
                    <span
                      className={`text-xs font-bold flex items-center gap-1 font-mono ${
                        isCorrect ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isCorrect ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                      {isCorrect ? 'Correct!' : 'Incorrect'}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-relaxed">
                  {qIdx + 1}. {language === 'hinglish' ? q.question.hinglish : q.question.en}
                </p>

                {/* Multiple Choice Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = selectedOpt === optIdx;
                    let optClass = 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100';

                    if (hasAnswered) {
                      if (optIdx === q.correctIndex) {
                        optClass = 'bg-emerald-50 text-emerald-900 border-emerald-500 font-bold';
                      } else if (isPicked) {
                        optClass = 'bg-rose-50 text-rose-900 border-rose-400 font-semibold';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        disabled={hasAnswered}
                        onClick={() => handleSelectOption(qIdx, optIdx)}
                        className={`p-3 rounded-lg border text-left text-xs transition-colors flex items-center gap-2 ${optClass}`}
                      >
                        <span className="w-5 h-5 rounded-full bg-slate-100 font-mono text-[10px] flex items-center justify-center shrink-0 font-bold">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Explanation */}
                {revealedSolutions[qIdx] && (
                  <div className="p-3.5 bg-cyan-50/70 border border-cyan-200 rounded-lg text-xs space-y-1">
                    <span className="font-bold text-cyan-900 font-mono block">In-Depth Official Explanation:</span>
                    <p className="text-cyan-950 leading-relaxed">
                      {language === 'hinglish' ? q.explanation.hinglish : q.explanation.en}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 5: GOOGLE SEARCH GROUNDED RESEARCH ASSISTANT */}
      <GroundedSearchAssistant
        initialTopicTitle={topicData.title.en}
        subjectName={subject?.name.en}
      />

      {/* SECTION 6: PRIMARY REFERENCES */}
      <div id="references" className="scroll-mt-24 bg-slate-50 p-5 rounded-xl border border-slate-200 text-xs text-slate-600">
        <h4 className="font-semibold text-slate-800 mb-2 uppercase tracking-wider text-[11px] font-mono">
          Authoritative Literature & Standard References
        </h4>
        <ul className="space-y-1.5">
          {topicData.references.map((ref, idx) => (
            <li key={idx} className="flex items-center justify-between">
              <span>{ref.citation}</span>
              {ref.doiOrLink && (
                <a
                  href={ref.doiOrLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-700 hover:underline inline-flex items-center gap-1 text-[11px] font-medium"
                >
                  Source <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Cross-Platform Exam Practice Bridge */}
      <div className="bg-slate-900 rounded-xl p-5 text-white border border-cyan-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold">
              BioScience Mastery Exam Practice
            </span>
          </div>
          <h4 className="text-sm font-bold text-white">
            Practice competitive exam questions for this topic
          </h4>
          <p className="text-xs text-slate-300">
            Apply your conceptual learning from this chapter to GAT-B, GATE & CSIR-NET practice assessments.
          </p>
        </div>

        <a
          href={masteryExamsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          <GraduationCap className="w-3.5 h-3.5 text-slate-950" />
          <span>Practice on Mastery →</span>
        </a>
      </div>

      {/* Bottom Navigation */}
      <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/subjects/${slug}`}
          className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1.5 font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to {subject?.name.en || 'Subject Units'}
        </Link>
        <div className="flex items-center gap-4 text-xs font-bold">
          <Link to="/exams" className="text-slate-600 hover:text-slate-900">
            Exam Syllabus Directory
          </Link>
          <span className="text-slate-300">·</span>
            <a
              href={masteryExamsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-700 hover:text-cyan-900 flex items-center gap-1"
            >
              <span>Mastery Practice Portal</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
