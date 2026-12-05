import React, { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { resolveOpportunityStatus, isOpportunityVerified } from '../../utils/opportunityStatus.ts';
import {
  FileText,
  Search,
  Calendar,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  AlertTriangle
} from 'lucide-react';

export const ResearchProposalsPage: React.FC = () => {
  const { t } = useLanguage();
  const [selectedAgency, setSelectedAgency] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'EXPIRED'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [liveSchemes, setLiveSchemes] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    safeFetchJson<{ opportunities: any[] }>('/api/public/opportunities?type=research', { cache: 'no-store' })
      .then((res) => {
        if (!active) return;
        if (res.ok && res.data && Array.isArray(res.data.opportunities)) {
          const mapped = res.data.opportunities.map((opp: any) => ({
            id: opp.id,
            schemeName: opp.title,
            fundingAgency: opp.organization,
            targetAudience: opp.qualification || opp.eligibility || 'Researchers & Faculty',
            grantBudgetRange: opp.salaryOrStipend || 'As per official guidelines',
            submissionDeadline: opp.applicationDeadline,
            guidelinesSummary: opp.jobDescription,
            officialCallUrl: opp.officialApplicationUrl || opp.officialNotificationUrl,
            eligibilityCriteria: opp.eligibility ? [opp.eligibility] : ['Refer to official notification'],
            verificationStatus: opp.verificationStatus,
            isActive: !opp.archivedStatus,
          }));
          setLiveSchemes(mapped);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const combinedSchemes = useMemo(() => {
    return liveSchemes.map((scheme) => {
      const resolvedStatus = resolveOpportunityStatus({
        deadline: scheme.submissionDeadline,
        status: scheme.isActive ? 'OPEN' : 'EXPIRED',
        verificationStatus: scheme.verificationStatus || 'VERIFIED_OFFICIAL',
      });
      const isVerifiedOfficial = isOpportunityVerified({
        verificationStatus: scheme.verificationStatus || 'VERIFIED_OFFICIAL',
        isVerified: scheme.verificationStatus ? undefined : true,
      });
      return {
        ...scheme,
        resolvedStatus,
        isVerifiedOfficial,
      };
    });
  }, [liveSchemes]);

  const agencies = ['All', 'BIRAC', 'SERB', 'Wellcome-DBT', 'DBT'];

  const activeCount = combinedSchemes.filter((s) => s.resolvedStatus === 'OPEN').length;
  const expiredCount = combinedSchemes.filter((s) => s.resolvedStatus === 'EXPIRED').length;

  const filteredSchemes = combinedSchemes.filter((scheme) => {
    const matchesAgency = selectedAgency === 'All' || scheme.fundingAgency === selectedAgency;
    const matchesStatus =
      statusFilter === 'ALL'
        ? true
        : statusFilter === 'OPEN'
        ? scheme.resolvedStatus === 'OPEN'
        : scheme.resolvedStatus === 'EXPIRED';
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      scheme.schemeName.toLowerCase().includes(q) ||
      scheme.targetAudience.toLowerCase().includes(q) ||
      scheme.guidelinesSummary.toLowerCase().includes(q);
    return matchesAgency && matchesStatus && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">
          Extramural Research Funding & Grants
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {t('Research Proposals & Grant Schemes', 'Research Proposals aur Grant Schemes')}
        </h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {t(
            'Official extramural calls from national and bilateral agencies (BIRAC BIG, DST-SERB CRG, DBT/Wellcome Trust India Alliance). Detailed with grant ceilings, eligibility, and direct portal submission guidelines.',
            'BIRAC, SERB, DBT aur India Alliance ke research grant schemes. Budget range, eligibility criteria, aur proposal submission guidelines ke saath.'
          )}
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Search grant schemes, target audience, or keywords...', 'Grant scheme ya funding agency search karein...')}
            className="w-full pl-10 pr-4 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white"
          />
        </div>

        {/* Agency Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs scrollbar-none">
          {agencies.map((agency) => (
            <button
              key={agency}
              onClick={() => setSelectedAgency(agency)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors font-medium ${
                selectedAgency === agency
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {agency}
            </button>
          ))}
        </div>

        {/* Status Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Status:</span>
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              statusFilter === 'ALL'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Grants ({combinedSchemes.length})
          </button>
          <button
            onClick={() => setStatusFilter('OPEN')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              statusFilter === 'OPEN'
                ? 'bg-emerald-700 text-white font-semibold'
                : 'text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            Active &amp; Open ({activeCount})
          </button>
          <button
            onClick={() => setStatusFilter('EXPIRED')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              statusFilter === 'EXPIRED'
                ? 'bg-slate-700 text-white font-semibold'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            Archived / Concluded ({expiredCount})
          </button>
        </div>
      </div>

      {/* Schemes Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
          <span>Showing {filteredSchemes.length} funding schemes</span>
          <span>Live deadline verification</span>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
            Loading verified research grant schemes...
          </div>
        ) : filteredSchemes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">
              {combinedSchemes.length === 0 ? 'Currently auditing & verifying official grant calls' : 'No matching grant schemes found'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {combinedSchemes.length === 0
                ? 'Expired or unverified grant calls have been parked in Admin drafts until active official agency notifications are confirmed.'
                : 'Switch status filters or adjust your search query.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredSchemes.map((scheme) => {
              const isExpired = scheme.resolvedStatus === 'EXPIRED';
              return (
                <div
                  key={scheme.id}
                  className={`bg-white border rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 hover:shadow-xs transition-all ${
                    isExpired ? 'border-slate-200 bg-slate-50/40 opacity-90' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded">
                        Agency: {scheme.fundingAgency}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded uppercase ${
                          scheme.resolvedStatus === 'OPEN'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}>
                          {scheme.resolvedStatus}
                        </span>
                        {scheme.isVerifiedOfficial ? (
                          <span className="flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                            <ShieldCheck className="w-3 h-3" />
                            Verified Agency Portal
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-medium">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            Unverified
                          </span>
                        )}
                      </div>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 tracking-tight leading-snug">
                      {scheme.schemeName}
                    </h2>

                    <div className="text-xs font-semibold text-emerald-800 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100 flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Funding Range: {scheme.grantBudgetRange}</span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {scheme.guidelinesSummary}
                    </p>

                    <div className="text-[11px] text-slate-500">
                      <strong className="text-slate-700">Target Audience:</strong> {scheme.targetAudience}
                    </div>

                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-700">
                        Mandatory Eligibility Requirements:
                      </div>
                      <ul className="text-xs text-slate-600 space-y-1">
                        {scheme.eligibilityCriteria.map((crit: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3 h-3 text-cyan-600 mt-0.5 shrink-0" />
                            <span>{crit}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Proposal Deadline</div>
                      <div className={`text-xs font-semibold flex items-center gap-1 ${
                        isExpired ? 'text-rose-600' : 'text-slate-900'
                      }`}>
                        <Calendar className="w-3 h-3" />
                        {scheme.submissionDeadline}
                      </div>
                      {isExpired && (
                        <span className="text-[10px] text-rose-500 font-mono">Cycle Concluded</span>
                      )}
                    </div>

                    <a
                      href={scheme.officialCallUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors shadow-xs ${
                        isExpired ? 'bg-slate-600 hover:bg-slate-700' : 'bg-slate-900 hover:bg-slate-800'
                      }`}
                    >
                      <span>{isExpired ? 'Archive Portal' : 'Grant Guidelines & Portal'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
