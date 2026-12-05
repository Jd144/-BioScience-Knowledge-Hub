import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';

export const Footer: React.FC = () => {
  const { t, tr } = useLanguage();
  const { seo, ecosystem } = useSiteConfig();
  const siteBrandName = seo.siteName || 'BioScience Hub';
  const whatsappUrl = seo.socialLinks?.whatsappChannel || '';
  const linkedinUrl = seo.socialLinks?.linkedinPage || '';
  const masteryPortalUrl = ecosystem.examsPortal || 'https://biosciencemastery.vercel.app/';

  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Col 1: Brand & Academic Statement */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-400 font-mono font-bold text-xs">
                {siteBrandName.charAt(0).toUpperCase() || 'B'}
              </div>
              <span className="text-sm font-bold text-white tracking-tight">
                {siteBrandName}
              </span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              {tr('footer.tagline')}
            </p>
            <div className="text-[11px] text-slate-500 pt-1">
              {t(
                'Grounded in official gazettes, NTA/DBT bulletins, and peer-reviewed reference texts (Lehninger, Alberts, Lodish, Brock).',
                'Official gazettes, NTA/DBT bulletins aur standard textbooks (Lehninger, Alberts, Lodish, Brock) par aadharit.'
              )}
            </div>
          </div>

          {/* Col 2: Core Subjects (11) */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">
              {tr('footer.academicsTitle')}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link to="/subjects/cell-biology" className="hover:text-slate-200 transition-colors">
                  {t('Cell Biology', 'Cell Biology (Koshika Vigyan)')}
                </Link>
              </li>
              <li>
                <Link to="/subjects/biochemistry" className="hover:text-slate-200 transition-colors">
                  Biochemistry
                </Link>
              </li>
              <li>
                <Link to="/subjects/genetics" className="hover:text-slate-200 transition-colors">
                  Genetics
                </Link>
              </li>
              <li>
                <Link to="/subjects/molecular-biology" className="hover:text-slate-200 transition-colors">
                  Molecular Biology
                </Link>
              </li>
              <li>
                <Link to="/subjects/microbiology" className="hover:text-slate-200 transition-colors">
                  Microbiology
                </Link>
              </li>
              <li>
                <Link to="/subjects/immunology" className="hover:text-slate-200 transition-colors">
                  Immunology
                </Link>
              </li>
              <li>
                <Link to="/subjects" className="text-cyan-400 hover:underline">
                  {t('View all 11 subjects →', 'Sabhi 11 subjects dekhein →')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Jobs & Opportunities */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">
              {tr('footer.opportunitiesTitle')}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link to="/jobs" className="hover:text-slate-200 transition-colors">
                  {t('Biotech Jobs & JRF', 'Biotech Jobs aur JRF')}
                </Link>
              </li>
              <li>
                <Link to="/internships" className="hover:text-slate-200 transition-colors">
                  {t('Summer Internships', 'Summer Internships')}
                </Link>
              </li>
              <li>
                <Link to="/scholarships" className="hover:text-slate-200 transition-colors">
                  {t('Scholarships & Fellowships', 'Scholarships aur Fellowships')}
                </Link>
              </li>
              <li>
                <Link to="/admissions" className="hover:text-slate-200 transition-colors">
                  {t('Ph.D. & Master Admissions', 'Ph.D. aur M.Sc. Admissions')}
                </Link>
              </li>
              <li>
                <Link to="/career-guidance" className="hover:text-slate-200 transition-colors">
                  {t('Career Roadmaps', 'Career Roadmaps')}
                </Link>
              </li>
              <li>
                <Link to="/news" className="hover:text-slate-200 transition-colors">
                  {t('Biotechnology News', 'Biotechnology News')}
                </Link>
              </li>
              <li>
                <Link to="/weekly-edition" className="text-cyan-400 font-semibold hover:underline">
                  {t('BioScience Weekly Edition →', 'BioScience Weekly Edition →')}
                </Link>
              </li>
              <li>
                <Link to="/newsletter" className="text-cyan-400 hover:underline">
                  {t('Weekly Newsletter →', 'Weekly Newsletter →')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Examinations & Lab Zone */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">
              {t('Exams & Lab Zone', 'Exams aur Lab Zone')}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link to="/exams/gat-b" className="hover:text-slate-200 transition-colors">
                  GAT-B (DBT NTA)
                </Link>
              </li>
              <li>
                <Link to="/exams/dbt-jrf" className="hover:text-slate-200 transition-colors">
                  DBT-JRF / BET
                </Link>
              </li>
              <li>
                <Link to="/exams/gate-bt" className="hover:text-slate-200 transition-colors">
                  GATE Biotechnology
                </Link>
              </li>
              <li>
                <Link to="/exams/csir-net" className="hover:text-slate-200 transition-colors">
                  CSIR-NET Life Sciences
                </Link>
              </li>
              <li>
                <Link to="/lab-zone/instruments" className="hover:text-slate-200 transition-colors">
                  {t('18 Lab Instruments', '18 Lab Instruments')}
                </Link>
              </li>
              <li>
                <Link to="/lab-zone/calculators" className="hover:text-slate-200 transition-colors">
                  {t('9 Scientific Calculators', '9 Scientific Calculators')}
                </Link>
              </li>
              <li>
                <Link to="/resources" className="hover:text-slate-200 transition-colors">
                  {t('Free Formula Sheets', 'Free Formula Sheets')}
                </Link>
              </li>
              {ecosystem.activeFlags?.examsPortal !== false && (
                <li>
                  <a
                    href={masteryPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-400 font-semibold hover:underline flex items-center gap-1"
                  >
                    <span>{t('Exam Prep (Mastery) →', 'Exam Prep (Mastery) →')}</span>
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Col 5: Research & Platform */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">
              {tr('footer.ecosystemTitle')}
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link to="/research-proposals" className="hover:text-slate-200 transition-colors">
                  {t('Research Proposals & Grants', 'Research Grants aur Proposals')}
                </Link>
              </li>
              <li>
                <Link to="/events" className="hover:text-slate-200 transition-colors">
                  {t('Conferences & Symposia', 'Conferences aur Seminars')}
                </Link>
              </li>
              <li>
                <Link to="/workshops" className="hover:text-slate-200 transition-colors">
                  {t('Hands-on Workshops', 'Hands-on Lab Workshops')}
                </Link>
              </li>
              <li>
                <Link to="/research-clubs" className="hover:text-slate-200 transition-colors">
                  {t('Research Clubs & Circles', 'Research Clubs')}
                </Link>
              </li>
              <li>
                <Link to="/sections" className="text-cyan-400 font-semibold hover:underline">
                  {t('All Platform Sections →', 'Sabhi Sections Dekhein →')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-slate-200 transition-colors">
                  {t('About Us & Rigor', 'Hamare Baare Mein')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-slate-200 transition-colors">
                  {t('Contact Us', 'Sampark Karein')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-cyan-400 font-semibold hover:underline">
                  {t('Student Sign In / Login →', 'Student Login →')}
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-slate-200 transition-colors">
                  {t('Privacy Policy & Terms', 'Privacy Policy & Terms')}
                </Link>
              </li>
              <li>
                <Link to="/disclaimer" className="hover:text-slate-200 transition-colors">
                  {t('Academic Disclaimer', 'Academic Disclaimer')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Official Channels & Community Banner */}
        {(whatsappUrl || linkedinUrl) && (
          <div className="mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-4">
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-emerald-500/30 flex items-center justify-between group transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">
                    WA
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block group-hover:text-emerald-400 transition-colors">
                      {t('Follow BioScience Mastery ™ on WhatsApp', 'WhatsApp par BioScience Mastery ™ Follow Karein')}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {t('Daily verified biotechnology updates, exam alerts & vacancies', 'Daily biotech updates, exam dates aur job alerts')}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-400 group-hover:translate-x-1 transition-transform">
                  {t('Join Channel →', 'Channel Join Karein →')}
                </span>
              </a>
            )}

            {linkedinUrl && (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-sky-500/30 flex items-center justify-between group transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold text-sm">
                    in
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block group-hover:text-sky-400 transition-colors">
                      {siteBrandName} LinkedIn
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {t('Professional network, academic discourse & research career alerts', 'Research network, academic updates aur career opportunities')}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-sky-400 group-hover:translate-x-1 transition-transform">
                  {t('Follow on LinkedIn →', 'LinkedIn Follow →')}
                </span>
              </a>
            )}
          </div>
        )}

        {/* Bottom Bar */}
        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            {seo.footerNotice || `© ${new Date().getFullYear()} ${siteBrandName}. ${tr('footer.copyright')}`}
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <span>{t('Bilingual Edition: English & Roman Hinglish', 'Bilingual Mode: English aur Roman Hinglish')}</span>
            <span>·</span>
            <span>{t('Zero Hallucinated Vacancies', 'Zero Fake Vacancies')}</span>
            <span>·</span>
            <span>{t('Public Education Platform', '100% Free Public Platform')}</span>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
          {tr('footer.disclaimer')}
        </p>
      </div>
    </footer>
  );
};
