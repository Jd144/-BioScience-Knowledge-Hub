import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { LAB_INSTRUMENTS_DATA, DetailedLabInstrument } from '../../data/labData.ts';
import { INSTRUMENT_METROLOGY } from '../../data/labMedia.ts';
import { InstrumentVisualWorkflow } from './InstrumentVisualWorkflow.tsx';
import { InstrumentCadPlate } from './InstrumentCadPlate.tsx';
import {
  Activity,
  Layers,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Zap,
  Calculator,
  BookOpen,
  FileCheck2,
  Library
} from 'lucide-react';

interface InstrumentDetailProps {
  id: string;
  onSelectInstrument?: (id: string) => void;
}

export const InstrumentDetail: React.FC<InstrumentDetailProps> = ({ id }) => {
  const { language } = useLanguage();
  const [activeTab, setActiveTab] = useState<'overview' | 'diagram' | 'operating-sop' | 'specs'>('overview');
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  const instrument: DetailedLabInstrument | undefined =
    LAB_INSTRUMENTS_DATA.find((inst) => inst.id === id || inst.slug === id) || LAB_INSTRUMENTS_DATA[0];

  useEffect(() => {
    setImgFailed(false);
    setSelectedStage(1);
  }, [id]);

  if (!instrument) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto mb-2" />
        <h3 className="text-base font-bold text-slate-900">Instrument Record Not Found</h3>
        <p className="text-xs text-slate-500 mt-1">Select an instrument from the laboratory directory.</p>
      </div>
    );
  }

  const metrology = INSTRUMENT_METROLOGY[instrument.slug];

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden space-y-8 p-5 sm:p-8">
      {/* 1. INSTRUMENT HEADER */}
      <div className="border-b border-slate-200 pb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono">
          <span>
            {instrument.category} · <span className="text-slate-700 font-semibold">{instrument.id}</span>
          </span>
          {metrology && (
            <span className="text-blue-700 font-semibold tabular-nums">
              {metrology.complianceStandard}
            </span>
          )}
        </div>

        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {language === 'hinglish' ? instrument.name.hinglish : instrument.name.en}
          </h2>
          <p className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
            Designation: {instrument.modelDesignation}
          </p>
        </div>

        {/* REAL INSTRUMENT PHOTO + METROLOGICAL SPECIFICATION SHEET */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch pt-2">
          {/* Authentic Laboratory Photography OR Dedicated Engineering CAD Plate */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-200">
              {metrology?.visualMode === 'photo' && !imgFailed && instrument.imageUrl ? (
                <img
                  src={instrument.imageUrl}
                  alt={instrument.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <InstrumentCadPlate
                  slug={instrument.slug}
                  title={instrument.name.en}
                  modelDesignation={instrument.modelDesignation}
                />
              )}
            </div>
            <div className="p-3.5 text-[11px] text-slate-600 leading-relaxed flex-1 flex flex-col justify-between bg-slate-50">
              <p>{metrology ? metrology.photoCaption : instrument.imageAlt}</p>
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 mt-2 block">
                {metrology?.visualMode === 'photo'
                  ? `Bench Equipment Photo · ${instrument.category}`
                  : `Technical CAD Blueprint · ${instrument.category}`}
              </span>
            </div>
          </div>

          {/* Operating Principle & Metrological Parameters */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <span className="font-bold text-slate-900 font-mono uppercase text-[11px] tracking-wider block mb-1.5">
                Fundamental Operating Principle
              </span>
              <p>
                {language === 'hinglish'
                  ? instrument.workingPrincipleSummary.hinglish
                  : instrument.workingPrincipleSummary.en}
              </p>
            </div>

            {metrology && (
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  <FileCheck2 className="w-3.5 h-3.5 text-blue-700" />
                  <span>Metrology & Calibration Specifications</span>
                </div>
                <dl className="divide-y divide-slate-200 bg-white">
                  <div className="px-3.5 py-2 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="font-mono text-[11px] text-slate-500">Operating Range</dt>
                    <dd className="sm:col-span-2 font-semibold text-slate-900 tabular-nums">
                      {metrology.operatingRange}
                    </dd>
                  </div>
                  <div className="px-3.5 py-2 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="font-mono text-[11px] text-slate-500">Precision & Tolerance</dt>
                    <dd className="sm:col-span-2 text-slate-800 tabular-nums">
                      {metrology.precisionSpec}
                    </dd>
                  </div>
                  <div className="px-3.5 py-2 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="font-mono text-[11px] text-slate-500">Sample Format</dt>
                    <dd className="sm:col-span-2 text-slate-800">
                      {metrology.sampleFormat}
                    </dd>
                  </div>
                  <div className="px-3.5 py-2 grid grid-cols-1 sm:grid-cols-3 gap-1">
                    <dt className="font-mono text-[11px] text-slate-500">Calibration Cycle</dt>
                    <dd className="sm:col-span-2 text-blue-800 font-medium">
                      {metrology.calibrationInterval}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. WORKSTATION SECTION TABS */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'overview'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Schematic & Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('diagram')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'diagram'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-blue-500" />
          <span>Optical & Mechanical Path</span>
        </button>

        <button
          onClick={() => setActiveTab('operating-sop')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'operating-sop'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-amber-500" />
          <span className="tabular-nums">Bench SOP ({instrument.stepByStepOperatingPrinciples.length} Steps)</span>
        </button>

        <button
          onClick={() => setActiveTab('specs')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-2 ${
            activeTab === 'specs'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          <span>Hardware Subsystems</span>
        </button>
      </div>

      {/* TAB 1: HARDWARE SCHEMATIC, APPLICATIONS, SAFETY & GOVERNING EQUATIONS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <InstrumentVisualWorkflow
            slug={instrument.slug}
            name={instrument.name}
            category={instrument.category}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-700" />
                <span>Primary Biotechnology Applications</span>
              </h3>
              <ul className="text-xs text-slate-700 space-y-2">
                {instrument.biotechApplications.map((app, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-blue-700 font-bold mt-0.5">·</span>
                    <span className="leading-relaxed">{app}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-5 bg-rose-50/70 rounded-xl border border-rose-200 space-y-3">
              <h3 className="text-xs font-bold text-rose-950 uppercase tracking-wider font-mono flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-700" />
                <span>Critical Laboratory Safety Precautions</span>
              </h3>
              <ul className="text-xs text-rose-950 space-y-2">
                {instrument.safetyPrecautions.map((prec, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-rose-700 font-bold mt-0.5">!</span>
                    <span className="leading-relaxed">{prec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {instrument.scientificFormulas && instrument.scientificFormulas.length > 0 && (
            <div className="p-5 bg-slate-950 text-white rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-300">
                  Governing Quantitative Equation
                </span>
              </div>
              {instrument.scientificFormulas.map((f, i) => (
                <div key={i} className="space-y-1">
                  <div className="text-[11px] font-mono text-slate-400">{f.name}</div>
                  <div className="text-sm sm:text-base font-mono font-bold text-amber-300 tabular-nums">
                    {f.equation}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{f.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OPTICAL & MECHANICAL TRANSMISSION PATH */}
      {activeTab === 'diagram' && (
        <div className="space-y-6">
          <div className="p-6 bg-slate-950 text-white rounded-xl border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[11px] font-mono text-blue-400 uppercase tracking-wider block font-semibold">
                  {instrument.highResDiagram.diagramType}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                  {instrument.highResDiagram.title}
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400 self-start sm:self-auto">
                {instrument.highResDiagram.opticalOrMechanicalPath.length}-Stage Signal Path
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {language === 'hinglish'
                ? instrument.highResDiagram.description.hinglish
                : instrument.highResDiagram.description.en}
            </p>

            <div className="pt-2 space-y-3">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-300 font-semibold block">
                Sequential Component Transmission Flow
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {instrument.highResDiagram.opticalOrMechanicalPath.map((path) => {
                  const isSelected = selectedStage === path.stage;
                  return (
                    <div
                      key={path.stage}
                      onClick={() => setSelectedStage(path.stage)}
                      className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-slate-900 border-blue-500'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="w-5 h-5 rounded bg-slate-800 text-blue-400 font-mono text-[11px] flex items-center justify-center font-bold tabular-nums">
                          {path.stage}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {isSelected ? 'Selected Stage' : 'Inspect'}
                        </span>
                      </div>

                      <h4 className="text-xs font-bold text-white font-mono mb-1">
                        {path.component}
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {path.action}
                      </p>
                      <div className="mt-2 text-[11px] text-emerald-400 font-mono">
                        Significance: {path.scientificSignificance}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STEP-BY-STEP OPERATING PRINCIPLES (SOP) */}
      {activeTab === 'operating-sop' && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 font-mono flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-600" />
              <span>Standard Operating Procedure (SOP)</span>
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Validated bench operation sequence from initialization and calibration through post-run maintenance.
            </p>
          </div>

          <div className="space-y-4">
            {instrument.stepByStepOperatingPrinciples.map((sop) => (
              <div
                key={sop.step}
                className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded bg-slate-900 text-white font-mono text-xs flex items-center justify-center font-bold tabular-nums shrink-0">
                      {sop.step}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 font-mono">
                      {language === 'hinglish' ? sop.title.hinglish : sop.title.en}
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 font-semibold uppercase tabular-nums shrink-0">
                    Step {sop.step} / {instrument.stepByStepOperatingPrinciples.length}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-8">
                  {language === 'hinglish' ? sop.instruction.hinglish : sop.instruction.en}
                </p>

                <div className="ml-8 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold font-mono text-[11px] uppercase block text-amber-900">
                      Critical Control Parameter
                    </span>
                    <span className="leading-relaxed">
                      {language === 'hinglish' ? sop.criticalSOP.hinglish : sop.criticalSOP.en}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: HARDWARE SUBSYSTEMS & SPECS */}
      {activeTab === 'specs' && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 font-mono flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-700" />
              <span>Hardware Assemblies & Functional Specifications</span>
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Mechanical subsystems, optical detectors, and sensors integrated into {instrument.name.en}.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left text-slate-700">
              <thead className="bg-slate-900 text-white font-mono uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Subsystem / Component</th>
                  <th className="px-4 py-3">Technical Specification</th>
                  <th className="px-4 py-3">Functional Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {instrument.hardwareComponents.map((comp, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3.5 font-bold text-slate-900 font-mono">
                      {comp.name}
                    </td>
                    <td className="px-4 py-3.5 text-blue-800 font-medium font-mono text-[11px] tabular-nums">
                      {comp.specification}
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed">
                      {comp.function}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. PRIMARY LITERATURE & STANDARDS CITATIONS */}
      {metrology && metrology.references.length > 0 && (
        <div className="border-t border-slate-200 pt-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-700">
            <Library className="w-3.5 h-3.5 text-slate-500" />
            <span>Primary Literature & Regulatory Standards</span>
          </div>
          <ol className="text-xs text-slate-600 space-y-1 list-decimal list-inside">
            {metrology.references.map((ref, idx) => (
              <li key={idx} className="leading-relaxed">
                {ref}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
