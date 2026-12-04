import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { SearchModal } from './SearchModal.tsx';
import {
  Search,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Zap,
  Briefcase,
  GraduationCap,
  Calendar,
  Award,
  BookOpen,
  FlaskConical,
  Newspaper,
  Compass,
  Download,
  Users,
  Mail,
  User,
  LogIn,
  LogOut,
  ExternalLink,
  Settings,
  Sun,
  Moon
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';
import { safeFetchJson } from '../../utils/safeApi.ts';

export const Navbar: React.FC = () => {
  const { language, setLanguage } = useLanguage();
  const { user, logout } = useAuth();
  const { effectiveTheme, toggleTheme, openSettings } = useTheme();
  const { seo, ecosystem } = useSiteConfig();
  const location = useLocation();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global search shortcut listener (Cmd+K / Ctrl+K)
  React.useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const [weeklyIssueBadge, setWeeklyIssueBadge] = useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    safeFetchJson<{ hasLiveEdition?: boolean; latestIssueNumber?: number | null }>(
      '/api/weekly-edition/status-notification',
      { cache: 'no-store' }
    )
      .then((res) => {
        if (active && res.ok && res.data?.hasLiveEdition && res.data.latestIssueNumber) {
          setWeeklyIssueBadge(res.data.latestIssueNumber);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const whatsappUrl = seo.socialLinks?.whatsappChannel || 'https://whatsapp.com/channel/0029VbBeWMxA89MgAovtkf2j';
  const linkedinUrl = seo.socialLinks?.linkedinPage || 'https://www.linkedin.com/company/https-bioscienceknowledge-hub.vercel.app-/';
  const masteryPortalUrl = ecosystem.examsPortal || 'https://biosciencemastery.vercel.app/';
  const masteryEnabled = ecosystem.activeFlags?.examsPortal !== false;
  const siteBrandName = seo.siteName || 'BioScience Hub';
  const announcement = seo.announcementBanner;

  const quickRibbonItems = [
    ...(masteryEnabled
      ? [{ label: '🎓 Exam Preparation (Mastery)', path: masteryPortalUrl, isExternal: true, highlight: true }]
      : []),
    { label: 'All Sections', path: '/sections', highlight: false },
    { label: weeklyIssueBadge ? `Weekly Edition · #${weeklyIssueBadge}` : 'Weekly Edition', path: '/weekly-edition', highlight: false },
    { label: '⚡ Live Alerts', path: '/exams', highlight: false },
    { label: 'Govt Jobs', path: '/jobs' },
    { label: 'Summer Internships', path: '/internships' },
    { label: 'Scholarships', path: '/scholarships' },
    { label: 'Admissions', path: '/admissions' },
    { label: 'Research Grants', path: '/research-proposals' },
    { label: 'Conferences & Events', path: '/events' },
    { label: 'Workshops', path: '/workshops' },
    { label: 'Career Roadmaps', path: '/career-guidance' },
    { label: 'Lab Instruments', path: '/lab-zone/instruments' },
    { label: 'Scientific Calculators', path: '/lab-zone/calculators' },
    { label: 'Free Downloads', path: '/resources' },
    { label: 'Research Clubs', path: '/research-clubs' },
    { label: 'Newsletter', path: '/newsletter' },
    { label: 'About Us', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  return (
    <>
      {announcement?.enabled && announcement.text?.trim() && (
        <div className="bg-cyan-800 text-white text-[11px] sm:text-xs py-1.5 px-4 text-center font-medium border-b border-cyan-700">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-2">
            <span>{announcement.text}</span>
            {announcement.linkUrl && (
              announcement.linkUrl.startsWith('/') ? (
                <Link to={announcement.linkUrl} className="underline font-bold text-cyan-200 hover:text-white">
                  View Details →
                </Link>
              ) : (
                <a
                  href={announcement.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold text-cyan-200 hover:text-white"
                >
                  View Details →
                </a>
              )
            )}
          </div>
        </div>
      )}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
        {/* Primary Header Row */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8 min-w-0">
          {/* Zone 1: Brand Wordmark (Single Text Element) */}
          <Link
            to="/"
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-900 dark:bg-cyan-950 flex items-center justify-center text-cyan-400 font-mono text-xs sm:text-sm font-bold shadow-xs border border-cyan-800/40">
              {siteBrandName.charAt(0).toUpperCase() || 'B'}
            </div>
            <div className="flex flex-col">
              <span className="leading-tight font-extrabold text-slate-900 dark:text-white text-sm sm:text-base">{siteBrandName}</span>
              <span className="text-[9px] sm:text-[10px] font-semibold text-cyan-700 dark:text-cyan-400 tracking-wider uppercase leading-none hidden xs:inline">Educational Platform</span>
            </div>
          </Link>

          {/* Zone 2: 6 Core Single-Line Navigation Pillars */}
          <nav className="hidden lg:flex items-center gap-6 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
            <Link
              to="/subjects"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/subjects') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Learn
            </Link>
            <Link
              to="/jobs"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/jobs') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Jobs
            </Link>
            <Link
              to="/internships"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/internships') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Internships
            </Link>
            <Link
              to="/exams"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/exams') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Exam Alerts
            </Link>
            {masteryEnabled && (
              <a
                href={masteryPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-cyan-950 dark:hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 text-cyan-800 dark:text-cyan-300 font-bold bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 px-2.5 py-1 rounded-lg border border-cyan-200/80 dark:border-cyan-800 shadow-2xs"
                title="Indian National Exam Preparation on BioScience Mastery"
              >
                <GraduationCap className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
                <span>Exam Preparation</span>
              </a>
            )}
            <Link
              to="/lab-zone"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/lab-zone') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Lab Zone
            </Link>
            <Link
              to="/news"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/news') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Biotech News
            </Link>
            <Link
              to="/weekly-edition"
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                isActive('/weekly-edition') ? 'text-slate-900 dark:text-white font-bold border-b-2 border-cyan-600 pb-0.5' : ''
              }`}
            >
              Weekly Edition
            </Link>
          </nav>

          {/* Zone 3: Clean Search, Bilingual Language Controls & Settings */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Global Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search knowledge hub"
              className="p-2 sm:px-3 sm:py-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-2 text-xs border border-slate-200 dark:border-slate-700"
              title="Search database (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden xl:inline-block px-1 py-0.2 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                ⌘K
              </kbd>
            </button>

            {/* Language Switcher Button (hidden on mobile, visible on md+) */}
            <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  language === 'en'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="English"
              >
                EN
              </button>
              <button
                onClick={() => setLanguage('hinglish')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  language === 'hinglish'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Roman Hinglish"
              >
                HI-EN
              </button>
            </div>

            {/* Official WhatsApp Channel Link */}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-lg border border-emerald-200/80 dark:border-emerald-800 transition-colors"
                title="Follow BioScience Mastery ™ on WhatsApp"
              >
                <span>WhatsApp</span>
              </a>
            )}

            {/* User Login / Member Portal */}
            {user ? (
              <div className="flex items-center gap-1">
                <Link
                  to="/dashboard"
                  className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors"
                  title="My Student Dashboard"
                >
                  <div className="w-5 h-5 rounded-full bg-slate-900 dark:bg-slate-700 text-cyan-400 font-mono text-[10px] flex items-center justify-center font-bold">
                    {user.fullName ? user.fullName.charAt(0).toUpperCase() : 'S'}
                  </div>
                  <span className="hidden md:inline font-mono text-xs">{user.fullName?.split(' ')[0] || 'Scholar'}</span>
                </Link>
                <button
                  onClick={() => logout()}
                  title="Sign Out"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1 px-2 sm:px-3 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors shadow-2xs border border-slate-800 dark:border-slate-700"
                title="Sign In to Student Hub"
              >
                <LogIn className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline">Log In</span>
              </Link>
            )}

            {/* Direct Manual Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
              title={effectiveTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={effectiveTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-pressed={effectiveTheme === 'dark'}
            >
              {effectiveTheme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-700" />
              )}
              <span className="hidden md:inline">
                {effectiveTheme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>

            {/* Prominent Settings Button with Gear Icon (Always visible) */}
            <button
              onClick={openSettings}
              className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
              title="Website Settings & Appearance"
              aria-label="Open website settings"
            >
              <Settings className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {/* Mobile Hamburger Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Secondary Category Quick Ribbon (Horizontal Scroll Strip across all 19 sections) */}
        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 overflow-x-auto scrollbar-none py-2 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {quickRibbonItems.map((item, idx) =>
              item.isExternal ? (
                <a
                  key={idx}
                  href={item.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors shrink-0 flex items-center gap-1 ${
                    item.highlight
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-bold hover:bg-amber-200 dark:hover:bg-amber-900 border border-amber-300/80 dark:border-amber-800 shadow-2xs'
                      : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={idx}
                  to={item.path}
                  className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors shrink-0 ${
                    item.highlight
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold hover:bg-amber-200 dark:hover:bg-amber-900'
                      : isActive(item.path)
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                      : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </Link>
              )
            )}
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden px-4 pt-3 pb-6 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 max-h-[80vh] overflow-y-auto">
            {/* Prominent Cross-Platform Mastery CTA in Mobile Menu */}
            {masteryEnabled && (
              <a
                href={masteryPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between p-3 rounded-xl bg-gradient-to-r from-cyan-900 to-slate-900 text-white border border-cyan-500/40 shadow-sm mb-3"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-400 text-slate-950 flex items-center justify-center font-bold text-xs">
                    🎓
                  </div>
                  <div>
                    <span className="text-xs font-bold block leading-tight">Exam Preparation (Mastery)</span>
                    <span className="text-[10px] text-cyan-300">GAT-B, CSIR-NET & GATE Practice</span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-cyan-300">Open →</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                window.dispatchEvent(new CustomEvent('bsm-open-assistant'));
              }}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-teal-950/90 hover:bg-teal-900 text-white border border-teal-500/40 shadow-sm mb-3 touch-manipulation"
            >
              <div className="flex items-center gap-2.5 text-left">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold block leading-tight">AI Virtual Assistant</span>
                  <span className="text-[10px] text-teal-300">Live Chat & Voice · Hindi / Hinglish / EN</span>
                </div>
              </div>
              <span className="text-[11px] font-bold text-teal-300">Ask AI →</span>
            </button>

            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 px-3 pt-1">
              Primary Knowledge Hub
            </div>
            <Link
              to="/subjects"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <BookOpen className="w-4 h-4 text-cyan-600" />
              <span>Learn (11 Core Subjects)</span>
            </Link>
            <Link
              to="/jobs"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Briefcase className="w-4 h-4 text-blue-600" />
              <span>Biotech Jobs & JRF Openings</span>
            </Link>
            <Link
              to="/internships"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <span>Summer Internships & Fellowships</span>
            </Link>
            <Link
              to="/exams"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Zap className="w-4 h-4 text-amber-600" />
              <span>Exam Alerts (GAT-B, GATE, CSIR-NET)</span>
            </Link>
            <Link
              to="/lab-zone"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <FlaskConical className="w-4 h-4 text-purple-600" />
              <span>Lab Zone (18 Instruments & 9 Calculators)</span>
            </Link>
            <Link
              to="/news"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Newspaper className="w-4 h-4 text-rose-600" />
              <span>Biotechnology News & Dispatches</span>
            </Link>

            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 px-3 pt-3">
              Opportunities & Research
            </div>
            <Link
              to="/scholarships"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Award className="w-4 h-4 text-teal-600" />
              <span>Scholarships</span>
            </Link>
            <Link
              to="/admissions"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <GraduationCap className="w-4 h-4 text-cyan-600" />
              <span>Ph.D. & M.Sc. Admissions</span>
            </Link>
            <Link
              to="/research-proposals"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Research Proposals & Grants</span>
            </Link>
            <Link
              to="/events"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Calendar className="w-4 h-4 text-slate-600" />
              <span>Conferences & Events</span>
            </Link>
            <Link
              to="/workshops"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Award className="w-4 h-4 text-emerald-600" />
              <span>Awards & Workshops</span>
            </Link>
            <Link
              to="/career-guidance"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Compass className="w-4 h-4 text-indigo-600" />
              <span>Career Guidance & Roadmaps</span>
            </Link>
            <Link
              to="/resources"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Free Downloads & Formula Sheets</span>
            </Link>
            <Link
              to="/research-clubs"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Users className="w-4 h-4 text-pink-600" />
              <span>Research Clubs</span>
            </Link>
            <Link
              to="/weekly-edition"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold text-teal-900 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/70 dark:hover:bg-teal-900/40 rounded-lg"
            >
              <span className="flex items-center gap-2.5">
                <Newspaper className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>BioScience Weekly Edition</span>
              </span>
              {weeklyIssueBadge && (
                <span className="font-mono text-[10px]">#{weeklyIssueBadge}</span>
              )}
            </Link>
            <Link
              to="/newsletter"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Mail className="w-4 h-4 text-cyan-600" />
              <span>Weekly Newsletter</span>
            </Link>

            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 px-3 pt-3">
              Platform Sections &amp; Editorial Info
            </div>
            <Link
              to="/sections"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <BookOpen className="w-4 h-4 text-cyan-600" />
              <span>All Platform Sections Directory</span>
            </Link>
            <Link
              to="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>About BioScience Hub</span>
            </Link>
            <Link
              to="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Mail className="w-4 h-4 text-blue-600" />
              <span>Contact Editorial Desk</span>
            </Link>

            {/* Official Community Channels */}
            {(whatsappUrl || linkedinUrl) && (
              <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 px-3 pt-3">
                Official Channels & Community
              </div>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg border border-emerald-200 dark:border-emerald-800"
              >
                <span>BioScience Mastery ™ WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              </a>
            )}
            {linkedinUrl && (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-lg border border-sky-200 dark:border-sky-800"
              >
                <span>{siteBrandName} LinkedIn</span>
                <ExternalLink className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              </a>
            )}

            {/* Mobile Language Selector & Settings */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    language === 'en'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  English
                </button>
                <button
                  onClick={() => setLanguage('hinglish')}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    language === 'hinglish'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Hinglish
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  {effectiveTheme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 text-slate-700" />
                  )}
                  <span>{effectiveTheme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>

                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openSettings();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  <Settings className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>Settings</span>
                </button>
              </div>
            </div>

            {/* User Account & Login */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              {user ? (
                <div className="space-y-2">
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
                  >
                    <User className="w-4 h-4 text-cyan-600" />
                    <span>My Student Dashboard ({user.fullName?.split(' ')[0] || 'Scholar'})</span>
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" />
                    <span>Log Out</span>
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg shadow-sm"
                >
                  <LogIn className="w-4 h-4 text-cyan-400 dark:text-white" />
                  <span>Log In to Student Hub</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Global Search Modal */}
      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
};
