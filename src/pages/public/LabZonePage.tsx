import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { LAB_INSTRUMENTS_DATA } from '../../data/labData.ts';
import { LAB_PROTOCOLS } from '../../data/labProtocolsData.ts';
import { LAB_MEDIA, INSTRUMENT_METROLOGY } from '../../data/labMedia.ts';
import { ScientificCalculator } from '../../components/lab/ScientificCalculator.tsx';
import { InstrumentDetail } from '../../components/lab/InstrumentDetail.tsx';
import {
  Wrench,
  BookOpen,
  Calculator,
  Search,
  ChevronRight,
  AlertTriangle,
  ShieldAlert,
  Library,
  Clock,
  FlaskConical,
  Link2,
  Compass
} from 'lucide-react';

const INSTRUMENT_CATEGORIES = [
  'All',
  'Spectroscopy',
  'Molecular & PCR',
  'Separation & Centrifugation',
  'Sterilization & Culture',
  'Microscopy & Imaging',
  'Bioprocess & Advanced',
] as const;

const PROTOCOL_CATEGORIES = ['All', 'Molecular Biology', 'Biochemistry', 'Microbiology'] as const;

export const LabZonePage: React.FC = () => {
  const { language, t } = useLanguage();
  const location = useLocation();

  const getTabFromPath = () => {
    if (location.pathname.includes('/calculators')) return 'calculators';
    if (location.pathname.includes('/protocols')) return 'protocols';
    if (location.pathname.includes('/instruments')) return 'instruments';
    return 'instruments';
  };

  const [activeTab, setActiveTab] = useState<'instruments' | 'protocols' | 'calculators'>(getTabFromPath());
  const [instrumentSearch, setInstrumentSearch] = useState('');
  const [instrumentCategory, setInstrumentCategory] = useState<string>('All');
  const [protocolCategory, setProtocolCategory] = useState<string>('All');
  const [selectedInstrument, setSelectedInstrument] = useState<string>(LAB_INSTRUMENTS_DATA[0].slug);
  const [selectedProtocol, setSelectedProtocol] = useState<string>(LAB_PROTOCOLS[0].slug);

  useEffect(() => {
    const tab = getTabFromPath();
    setActiveTab(tab);

    if (location.hash) {
      let rawSlug = location.hash.replace(/^#/, '');
      if (rawSlug === 'biosafety-cabinet-class-ii') {
        rawSlug = 'biosafety-cabinet';
      }

      const matchedInst = LAB_INSTRUMENTS_DATA.find((i) => i.slug === rawSlug);
      if (matchedInst) {
        setSelectedInstrument(matchedInst.slug);
        setActiveTab('instruments');
        return;
      }

      const matchedProt = LAB_PROTOCOLS.find((p) => p.slug === rawSlug);
      if (matchedProt) {
        setSelectedProtocol(matchedProt.slug);
        setActiveTab('protocols');
        return;
      }
    }
  }, [location.pathname, location.hash]);

  const activeProtData = LAB_PROTOCOLS.find((p) => p.slug === selectedProtocol) || LAB_PROTOCOLS[0];

  const filteredInstruments = LAB_INSTRUMENTS_DATA.filter((inst) => {
    const matchesCategory = instrumentCategory === 'All' || inst.category === instrumentCategory;
    if (!matchesCategory) return false;
    if (!instrumentSearch.trim()) return true;
    const q = instrumentSearch.toLowerCase();
    return (
      inst.name.en.toLowerCase().includes(q) ||
      inst.name.hinglish.toLowerCase().includes(q) ||
      inst.category.toLowerCase().includes(q) ||
      inst.modelDesignation.toLowerCase().includes(q)
    );
  });

  const filteredProtocols = LAB_PROTOCOLS.filter((prot) => {
    return protocolCategory === 'All' || prot.category === protocolCategory;
  });

  const handleJumpToInstrument = (slug: string) => {
    const exists = LAB_INSTRUMENTS_DATA.find((i) => i.slug === slug);
    if (exists) {
      setSelectedInstrument(exists.slug);
      setInstrumentCategory('All');
      setActiveTab('instruments');
      window.scrollTo({ top: 240, behavior: 'smooth' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Institutional Laboratory Knowledge Hub Masthead */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-mono text-blue-700 uppercase tracking-wider font-semibold">
                Practical Biotechnology · Metrology & Bench Reference
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                {t('Virtual Laboratory Knowledge Hub', 'Virtual Laboratory Knowledge Hub')}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                {t(
                  'Authoritative instrumentation manuals, calibrated operating tolerances, verified bench SOPs, and dimensionally checked biophysical calculators designed for academic and bioprocess research.',
                  'Biotechnology laboratory ke 18 essential instruments ke real calibration tolerances, 7 standard bench SOP protocols, aur 9 validated biophysical calculators.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-5">
              <div>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                  {LAB_INSTRUMENTS_DATA.length}
                </div>
                <div className="text-xs text-slate-500 font-mono">Calibrated Instruments</div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                  {LAB_PROTOCOLS.length}
                </div>
                <div className="text-xs text-slate-500 font-mono">Verified Bench SOPs</div>
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">9</div>
                <div className="text-xs text-slate-500 font-mono">Biophysical Calculators</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col">
            <div className="relative aspect-[16/10] lg:aspect-auto lg:flex-1 overflow-hidden">
              <img
                src={LAB_MEDIA.heroFacility}
                alt="Molecular biotechnology research workbench with calibrated micropipettes, reagent bottles, and Class II biosafety cabinet"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] font-mono text-slate-600">
              Molecular Biology Workbench · Pipetting Carousel, Thermal Cycling & Class II Containment
            </div>
          </div>
        </div>
      </section>

      {/* Primary Section Navigation (Underline Tabs, single line) */}
      <div className="border-b border-slate-200 overflow-x-auto">
        <div className="flex gap-2 min-w-max">
          <Link
            to="/lab-zone/instruments"
            onClick={() => setActiveTab('instruments')}
            className={`px-4 py-3 text-xs font-semibold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'instruments'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-4 h-4 text-blue-700" />
            <span className="tabular-nums">{LAB_INSTRUMENTS_DATA.length} Lab Instruments</span>
          </Link>
          <Link
            to="/lab-zone/protocols"
            onClick={() => setActiveTab('protocols')}
            className={`px-4 py-3 text-xs font-semibold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'protocols'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4 text-emerald-700" />
            <span className="tabular-nums">{LAB_PROTOCOLS.length} Standard Bench Protocols</span>
          </Link>
          <Link
            to="/lab-zone/calculators"
            onClick={() => setActiveTab('calculators')}
            className={`px-4 py-3 text-xs font-semibold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              activeTab === 'calculators'
                ? 'border-blue-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Calculator className="w-4 h-4 text-amber-600" />
            <span>9 Scientific Calculators</span>
          </Link>
        </div>
      </div>

      {/* TAB 1: 18 LAB INSTRUMENTS */}
      {activeTab === 'instruments' && (
        <div className="space-y-5">
          {/* Discipline Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {INSTRUMENT_CATEGORIES.map((cat) => {
              const active = instrumentCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setInstrumentCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Instruments Sidebar Directory */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={instrumentSearch}
                  onChange={(e) => setInstrumentSearch(e.target.value)}
                  placeholder="Filter by instrument, model, discipline..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div className="text-[11px] font-mono text-slate-500 flex justify-between px-1 tabular-nums">
                <span>Equipment Directory</span>
                <span>{filteredInstruments.length} shown</span>
              </div>

              <div className="max-h-[680px] overflow-y-auto space-y-1.5 pr-1">
                {filteredInstruments.map((inst) => {
                  const isSelected = inst.slug === selectedInstrument;
                  const metro = INSTRUMENT_METROLOGY[inst.slug];
                  return (
                    <button
                      key={inst.slug}
                      onClick={() => setSelectedInstrument(inst.slug)}
                      className={`w-full text-left p-2.5 rounded-lg text-xs border transition-colors flex items-center gap-3 ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      {metro?.visualMode === 'photo' && inst.imageUrl ? (
                        <img
                          src={inst.imageUrl}
                          alt={inst.imageAlt}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded object-cover shrink-0 border border-slate-300/40 bg-slate-100"
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded shrink-0 border flex flex-col items-center justify-center font-mono text-[9px] font-bold ${
                            isSelected
                              ? 'bg-slate-800 border-slate-700 text-blue-300'
                              : 'bg-slate-50 border-slate-200 text-blue-700'
                          }`}
                        >
                          <Compass className="w-4 h-4 mb-0.5" />
                          <span>CAD</span>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate">
                          {language === 'hinglish' ? inst.name.hinglish : inst.name.en}
                        </div>
                        <div
                          className={`text-[10px] font-mono mt-0.5 truncate ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {inst.category}
                          {metro ? ` · ${metro.complianceStandard.split('·')[0].trim()}` : ''}
                        </div>
                      </div>
                      {isSelected && <ChevronRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instrument Detail View */}
            <div className="lg:col-span-8">
              <InstrumentDetail
                id={selectedInstrument}
                onSelectInstrument={(newId) => setSelectedInstrument(newId)}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 7 BENCH SOP PROTOCOLS */}
      {activeTab === 'protocols' && (
        <div className="space-y-5">
          {/* Protocol Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PROTOCOL_CATEGORIES.map((cat) => {
              const active = protocolCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => {
                    setProtocolCategory(cat);
                    const firstInCat = LAB_PROTOCOLS.find((p) => cat === 'All' || p.category === cat);
                    if (firstInCat) setSelectedProtocol(firstInCat.slug);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Protocol List Sidebar */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <h3 className="text-xs font-mono font-bold text-slate-500 uppercase tracking-wider px-1 pb-1">
                Verified Bench SOPs ({filteredProtocols.length})
              </h3>
              {filteredProtocols.map((prot, idx) => {
                const isSelected = prot.slug === selectedProtocol;
                return (
                  <button
                    key={prot.slug}
                    onClick={() => setSelectedProtocol(prot.slug)}
                    className={`w-full text-left p-3 rounded-lg text-xs border transition-colors ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span>{language === 'hinglish' ? prot.title.hinglish : prot.title.en}</span>
                      <span
                        className={`font-mono text-[10px] tabular-nums shrink-0 ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        SOP-{String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <div
                      className={`text-[10px] font-mono mt-1 ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {prot.category}
                      {prot.duration ? ` · ${prot.duration}` : ''}
                      {prot.biosafetyLevel ? ` · ${prot.biosafetyLevel}` : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Protocol SOP Specification */}
            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="border-b border-slate-200 pb-5 space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-500">
                  <span className="text-blue-700 font-semibold uppercase">{activeProtData.category}</span>
                  {activeProtData.duration && (
                    <span className="flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {activeProtData.duration}
                    </span>
                  )}
                  {activeProtData.biosafetyLevel && (
                    <span className="text-slate-700 font-semibold">· {activeProtData.biosafetyLevel}</span>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {language === 'hinglish' ? activeProtData.title.hinglish : activeProtData.title.en}
                </h2>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900">Objective: </span>
                  {language === 'hinglish' ? activeProtData.objective.hinglish : activeProtData.objective.en}
                </p>

                {/* Clickable Linked Instruments */}
                {activeProtData.linkedInstruments && activeProtData.linkedInstruments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="font-mono text-[11px] text-slate-500 flex items-center gap-1">
                      <Link2 className="w-3.5 h-3.5" />
                      Required Instrumentation:
                    </span>
                    {activeProtData.linkedInstruments.map((instSlug) => {
                      const instObj = LAB_INSTRUMENTS_DATA.find((i) => i.slug === instSlug);
                      if (!instObj) return null;
                      return (
                        <button
                          key={instSlug}
                          onClick={() => handleJumpToInstrument(instSlug)}
                          className="text-blue-700 hover:text-blue-900 underline underline-offset-2 font-medium text-xs"
                        >
                          {instObj.name.en}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Principle */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <span className="font-bold text-slate-900 font-mono uppercase text-[11px] tracking-wider block mb-1">
                  Biophysical & Biochemical Principle
                </span>
                <p>{language === 'hinglish' ? activeProtData.principle.hinglish : activeProtData.principle.en}</p>
              </div>

              {/* Reagents & Materials Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono flex items-center gap-1.5">
                    <FlaskConical className="w-3.5 h-3.5 text-blue-700" />
                    <span>Reagents & Buffer Formulations</span>
                  </h3>
                  <ul className="text-xs text-slate-700 space-y-1.5">
                    {activeProtData.reagents.map((r, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-blue-700 font-bold">·</span>
                        <span className="leading-relaxed">{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono">
                    Apparatus & Consumables
                  </h3>
                  <ul className="text-xs text-slate-700 space-y-1.5">
                    {activeProtData.materials.map((m, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-slate-500 font-bold">·</span>
                        <span className="leading-relaxed">{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Quantitative QC & Calculations */}
              {activeProtData.calculations && (
                <div className="p-4 bg-slate-950 text-white rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400 font-semibold block">
                    Quantitative Calculations & QC Targets
                  </span>
                  <p className="text-xs font-mono text-amber-200 leading-relaxed tabular-nums">
                    {activeProtData.calculations}
                  </p>
                </div>
              )}

              {/* Step-by-Step Procedure */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono">
                  Bench Procedure ({activeProtData.procedure.length} Steps)
                </h3>
                <div className="space-y-2.5">
                  {activeProtData.procedure.map((step) => (
                    <div key={step.step} className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded bg-slate-900 text-white font-mono text-xs flex items-center justify-center shrink-0 font-bold tabular-nums">
                          {step.step}
                        </span>
                        <div className="space-y-1.5 flex-1">
                          <p className="text-slate-800 leading-relaxed text-xs sm:text-sm">
                            {language === 'hinglish' ? step.instruction.hinglish : step.instruction.en}
                          </p>
                          {step.criticalNote && (
                            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-950 flex items-start gap-2">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                              <span>
                                <strong>Critical Note: </strong>
                                {step.criticalNote}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Troubleshooting Matrix */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-mono">
                  Troubleshooting Matrix
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="bg-slate-100 text-slate-900 font-mono uppercase text-[11px] border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">Observed Problem</th>
                        <th className="px-4 py-2.5">Probable Cause</th>
                        <th className="px-4 py-2.5">Corrective Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {activeProtData.troubleshooting.map((item, i) => (
                        <tr key={i}>
                          <td className="px-4 py-3 font-semibold text-slate-900">{item.problem}</td>
                          <td className="px-4 py-3 text-slate-600">{item.probableCause}</td>
                          <td className="px-4 py-3 text-emerald-800 font-medium">{item.solution}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Biosafety Precautions */}
              {activeProtData.safetyPrecautions.length > 0 && (
                <div className="p-4 bg-rose-50/70 border border-rose-200 rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-rose-900">
                    <ShieldAlert className="w-4 h-4 text-rose-700" />
                    <span>Biosafety & Chemical Handling Precautions</span>
                  </div>
                  <ul className="text-xs text-rose-950 space-y-1">
                    {activeProtData.safetyPrecautions.map((s, i) => (
                      <li key={i} className="leading-relaxed">
                        ! {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Primary References */}
              {activeProtData.references.length > 0 && (
                <div className="border-t border-slate-200 pt-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-700">
                    <Library className="w-3.5 h-3.5 text-slate-500" />
                    <span>Primary Literature Citations</span>
                  </div>
                  <ol className="text-xs text-slate-600 space-y-1 list-decimal list-inside">
                    {activeProtData.references.map((ref, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {ref}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 9 SCIENTIFIC CALCULATORS */}
      {activeTab === 'calculators' && (
        <div>
          <ScientificCalculator />
        </div>
      )}
    </div>
  );
};
