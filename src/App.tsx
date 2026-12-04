/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { AdminAuthProvider } from './context/AdminAuthContext.tsx';
import { MaintenanceProvider, useMaintenance } from './context/MaintenanceContext.tsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.tsx';
import { SiteConfigProvider, useSiteConfig } from './context/SiteConfigContext.tsx';
import { Navbar } from './components/common/Navbar.tsx';
import { Footer } from './components/common/Footer.tsx';
import { BannerDisplayBar, BannerDisplayData } from './components/common/BannerDisplayBar.tsx';
import { PublicSettingsModal } from './components/common/PublicSettingsModal.tsx';
import { WebsitePopupRenderer } from './components/common/WebsitePopupRenderer.tsx';
import { RouteErrorBoundary } from './components/common/RouteErrorBoundary.tsx';
import { AdminProtectedRoute } from './components/admin/AdminProtectedRoute.tsx';
import { VirtualAssistantWidget } from './components/assistant/VirtualAssistantWidget.tsx';
import { safeFetchJson } from './utils/safeApi.ts';
import { lazyWithRetry } from './utils/lazyWithRetry.ts';

// Route-level code splitting with automatic retry on transient module fetch errors
const HomePage = lazyWithRetry(() => import('./pages/public/HomePage.tsx').then(m => ({ default: m.HomePage })), 'HomePage');
const SubjectsPage = lazyWithRetry(() => import('./pages/public/SubjectsPage.tsx').then(m => ({ default: m.SubjectsPage })), 'SubjectsPage');
const SubjectDetailPage = lazyWithRetry(() => import('./pages/public/SubjectDetailPage.tsx').then(m => ({ default: m.SubjectDetailPage })), 'SubjectDetailPage');
const TopicDetailPage = lazyWithRetry(() => import('./pages/public/TopicDetailPage.tsx').then(m => ({ default: m.TopicDetailPage })), 'TopicDetailPage');
const ExamsPage = lazyWithRetry(() => import('./pages/public/ExamsPage.tsx').then(m => ({ default: m.ExamsPage })), 'ExamsPage');
const ExamDetailPage = lazyWithRetry(() => import('./pages/public/ExamDetailPage.tsx').then(m => ({ default: m.ExamDetailPage })), 'ExamDetailPage');
const LabZonePage = lazyWithRetry(() => import('./pages/public/LabZonePage.tsx').then(m => ({ default: m.LabZonePage })), 'LabZonePage');
const AboutPage = lazyWithRetry(() => import('./pages/public/AboutPage.tsx').then(m => ({ default: m.AboutPage })), 'AboutPage');
const AllSectionsPage = lazyWithRetry(() => import('./pages/public/AllSectionsPage.tsx').then(m => ({ default: m.AllSectionsPage })), 'AllSectionsPage');
const ResourcesPage = lazyWithRetry(() => import('./pages/public/ResourcesPage.tsx').then(m => ({ default: m.ResourcesPage })), 'ResourcesPage');
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/public/LegalPages.tsx').then(m => ({ default: m.PrivacyPolicyPage })), 'PrivacyPolicyPage');
const TermsPage = lazyWithRetry(() => import('./pages/public/LegalPages.tsx').then(m => ({ default: m.TermsPage })), 'TermsPage');
const DisclaimerPage = lazyWithRetry(() => import('./pages/public/LegalPages.tsx').then(m => ({ default: m.DisclaimerPage })), 'DisclaimerPage');
const ContactPage = lazyWithRetry(() => import('./pages/public/LegalPages.tsx').then(m => ({ default: m.ContactPage })), 'ContactPage');

const JobsPage = lazyWithRetry(() => import('./pages/public/JobsPage.tsx').then(m => ({ default: m.JobsPage })), 'JobsPage');
const JobDetailPage = lazyWithRetry(() => import('./pages/public/JobDetailPage.tsx').then(m => ({ default: m.JobDetailPage })), 'JobDetailPage');
const InternshipsPage = lazyWithRetry(() => import('./pages/public/InternshipsPage.tsx').then(m => ({ default: m.InternshipsPage })), 'InternshipsPage');
const InternshipDetailPage = lazyWithRetry(() => import('./pages/public/InternshipDetailPage.tsx').then(m => ({ default: m.InternshipDetailPage })), 'InternshipDetailPage');
const ScholarshipsAdmissionsPage = lazyWithRetry(() => import('./pages/public/ScholarshipsAdmissionsPage.tsx').then(m => ({ default: m.ScholarshipsAdmissionsPage })), 'ScholarshipsAdmissionsPage');
const BiotechNewsPage = lazyWithRetry(() => import('./pages/public/BiotechNewsPage.tsx').then(m => ({ default: m.BiotechNewsPage })), 'BiotechNewsPage');
const ResearchProposalsPage = lazyWithRetry(() => import('./pages/public/ResearchProposalsPage.tsx').then(m => ({ default: m.ResearchProposalsPage })), 'ResearchProposalsPage');
const EventsWorkshopsPage = lazyWithRetry(() => import('./pages/public/EventsWorkshopsPage.tsx').then(m => ({ default: m.EventsWorkshopsPage })), 'EventsWorkshopsPage');
const CareerGuidancePage = lazyWithRetry(() => import('./pages/public/CareerGuidancePage.tsx').then(m => ({ default: m.CareerGuidancePage })), 'CareerGuidancePage');
const ResearchClubsPage = lazyWithRetry(() => import('./pages/public/ResearchClubsPage.tsx').then(m => ({ default: m.ResearchClubsPage })), 'ResearchClubsPage');
const NewsletterPage = lazyWithRetry(() => import('./pages/public/NewsletterPage.tsx').then(m => ({ default: m.NewsletterPage })), 'NewsletterPage');
const WeeklyEditionPage = lazyWithRetry(() => import('./pages/public/WeeklyEditionPage.tsx').then(m => ({ default: m.WeeklyEditionPage })), 'WeeklyEditionPage');
const NotFoundPage = lazyWithRetry(() => import('./pages/public/NotFoundPage.tsx').then(m => ({ default: m.NotFoundPage })), 'NotFoundPage');

// Public Maintenance Page
const MaintenancePage = lazyWithRetry(() => import('./pages/public/MaintenancePage.tsx').then(m => ({ default: m.MaintenancePage })), 'MaintenancePage');

// Member Portal & Auth Pages
const LoginPage = lazyWithRetry(() => import('./pages/auth/LoginPage.tsx').then(m => ({ default: m.LoginPage })), 'LoginPage');
const RegisterPage = lazyWithRetry(() => import('./pages/auth/LoginPage.tsx').then(m => ({ default: m.RegisterPage })), 'RegisterPage');
const OnboardingPage = lazyWithRetry(() => import('./pages/onboarding/OnboardingPage.tsx').then(m => ({ default: m.OnboardingPage })), 'OnboardingPage');
const DashboardPage = lazyWithRetry(() => import('./pages/dashboard/DashboardPage.tsx').then(m => ({ default: m.DashboardPage })), 'DashboardPage');

// Admin Pages
const AdminLoginPage = lazyWithRetry(() => import('./pages/admin/AdminLoginPage.tsx').then(m => ({ default: m.AdminLoginPage })), 'AdminLoginPage');
const AdminLayout = lazyWithRetry(() => import('./pages/admin/AdminLayout.tsx').then(m => ({ default: m.AdminLayout })), 'AdminLayout');
const AdminDashboardPage = lazyWithRetry(() => import('./pages/admin/AdminDashboardPage.tsx').then(m => ({ default: m.AdminDashboardPage })), 'AdminDashboardPage');
const AdminAiControlCenterPage = lazyWithRetry(() => import('./pages/admin/AdminAiControlCenterPage.tsx').then(m => ({ default: m.AdminAiControlCenterPage })), 'AdminAiControlCenterPage');
const AdminAssistantPage = lazyWithRetry(() => import('./pages/admin/AdminAssistantPage.tsx').then(m => ({ default: m.AdminAssistantPage })), 'AdminAssistantPage');
const AdminWeeklyEditionPage = lazyWithRetry(() => import('./pages/admin/AdminWeeklyEditionPage.tsx').then(m => ({ default: m.AdminWeeklyEditionPage })), 'AdminWeeklyEditionPage');
const AdminMaintenancePage = lazyWithRetry(() => import('./pages/admin/AdminMaintenancePage.tsx').then(m => ({ default: m.AdminMaintenancePage })), 'AdminMaintenancePage');
const AdminPopupsPage = lazyWithRetry(() => import('./pages/admin/AdminPopupsPage.tsx').then(m => ({ default: m.AdminPopupsPage })), 'AdminPopupsPage');
const AdminBannersPage = lazyWithRetry(() => import('./pages/admin/AdminBannersPage.tsx').then(m => ({ default: m.AdminBannersPage })), 'AdminBannersPage');
const AdminSubjectsTopicsPage = lazyWithRetry(() => import('./pages/admin/AdminSubjectsTopicsPage.tsx').then(m => ({ default: m.AdminSubjectsTopicsPage })), 'AdminSubjectsTopicsPage');
const AdminArticlesPage = lazyWithRetry(() => import('./pages/admin/AdminArticlesPage.tsx').then(m => ({ default: m.AdminArticlesPage })), 'AdminArticlesPage');
const AdminExamsPage = lazyWithRetry(() => import('./pages/admin/AdminExamsPage.tsx').then(m => ({ default: m.AdminExamsPage })), 'AdminExamsPage');
const AdminOpportunitiesPage = lazyWithRetry(() => import('./pages/admin/AdminOpportunitiesPage.tsx').then(m => ({ default: m.AdminOpportunitiesPage })), 'AdminOpportunitiesPage');
const AdminLabZonePage = lazyWithRetry(() => import('./pages/admin/AdminLabZonePage.tsx').then(m => ({ default: m.AdminLabZonePage })), 'AdminLabZonePage');
const AdminNewsEventsPage = lazyWithRetry(() => import('./pages/admin/AdminNewsEventsPage.tsx').then(m => ({ default: m.AdminNewsEventsPage })), 'AdminNewsEventsPage');
const AdminMediaPage = lazyWithRetry(() => import('./pages/admin/AdminMediaPage.tsx').then(m => ({ default: m.AdminMediaPage })), 'AdminMediaPage');
const AdminEcosystemPage = lazyWithRetry(() => import('./pages/admin/AdminEcosystemPage.tsx').then(m => ({ default: m.AdminEcosystemPage })), 'AdminEcosystemPage');
const AdminContactNewsletterPage = lazyWithRetry(() => import('./pages/admin/AdminContactNewsletterPage.tsx').then(m => ({ default: m.AdminContactNewsletterPage })), 'AdminContactNewsletterPage');
const AdminSeoSettingsPage = lazyWithRetry(() => import('./pages/admin/AdminSeoSettingsPage.tsx').then(m => ({ default: m.AdminSeoSettingsPage })), 'AdminSeoSettingsPage');
const AdminSettingsPage = lazyWithRetry(() => import('./pages/admin/AdminSettingsPage.tsx').then(m => ({ default: m.AdminSettingsPage })), 'AdminSettingsPage');
const AdminUsersAuditPage = lazyWithRetry(() => import('./pages/admin/AdminUsersAuditPage.tsx').then(m => ({ default: m.AdminUsersAuditPage })), 'AdminUsersAuditPage');

function PageLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 font-serif" aria-label="Loading page content">
      <div className="w-10 h-10 border-3 border-cyan-500/30 border-t-cyan-600 rounded-full animate-spin mb-4" />
      <span className="text-xs uppercase tracking-widest text-slate-500 font-semibold">Loading BioScience Hub...</span>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppContent() {
  const { isMaintenanceActive, loading: maintenanceLoading } = useMaintenance();
  const { syncRouteTheme } = useTheme();
  const { refreshSiteConfig } = useSiteConfig();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const [aboveFooterBanner, setAboveFooterBanner] = useState<BannerDisplayData | null>(null);

  useEffect(() => {
    syncRouteTheme(location.pathname);
  }, [location.pathname, syncRouteTheme]);

  useEffect(() => {
    if (isAdmin) return;
    void refreshSiteConfig();
    let active = true;
    safeFetchJson<{ aboveFooter: BannerDisplayData | null }>('/api/public/banners/active', {
      cache: 'no-store',
    })
      .then((res) => {
        if (active && res.ok && res.data) {
          setAboveFooterBanner(res.data.aboveFooter || null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin, location.pathname, refreshSiteConfig]);

  // Gating check for maintenance mode:
  // If maintenance is enabled AND user is NOT on an admin route, show the Public Maintenance Page
  if (!maintenanceLoading && isMaintenanceActive && !isAdmin) {
    return (
      <RouteErrorBoundary>
        <Suspense fallback={<PageLoadingFallback />}>
          <MaintenancePage />
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  // Admin Routes (Isolated layout, no public navbar or footer)
  if (isAdmin) {
    return (
      <RouteErrorBoundary>
        <Suspense fallback={<PageLoadingFallback />}>
          <Routes>
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <AdminProtectedRoute>
                  <AdminLayout />
                </AdminProtectedRoute>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="ai" element={<AdminAiControlCenterPage />} />
              <Route path="assistant" element={<AdminAssistantPage />} />
              <Route path="weekly-edition" element={<AdminWeeklyEditionPage />} />
              <Route path="maintenance" element={<AdminMaintenancePage />} />
              <Route path="popups" element={<AdminPopupsPage />} />
              <Route path="banners" element={<AdminBannersPage />} />
              <Route path="subjects" element={<AdminSubjectsTopicsPage />} />
              <Route path="articles" element={<AdminArticlesPage />} />
              <Route path="exams" element={<AdminExamsPage />} />
              <Route path="opportunities" element={<AdminOpportunitiesPage />} />
              <Route path="lab-zone" element={<AdminLabZonePage />} />
              <Route path="news-events" element={<AdminNewsEventsPage />} />
              <Route path="media" element={<AdminMediaPage />} />
              <Route path="ecosystem" element={<AdminEcosystemPage />} />
              <Route path="contacts" element={<AdminContactNewsletterPage />} />
              <Route path="seo" element={<AdminSeoSettingsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="users" element={<AdminUsersAuditPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  // Standard Public Website Layout
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased font-serif transition-colors overflow-x-clip max-w-full w-full">
      <WebsitePopupRenderer />
      <PublicSettingsModal />
      <Navbar />
      <main className="flex-1 overflow-x-clip max-w-full w-full public-theme-surface">
        <RouteErrorBoundary>
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
            {/* 1. Home */}
            <Route path="/" element={<HomePage />} />

            {/* 2. Learn (11 Core Subjects) */}
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/subjects/:slug" element={<SubjectDetailPage />} />
            <Route path="/subjects/:slug/:topic" element={<TopicDetailPage />} />

            {/* 3. Jobs */}
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/jobs/:slug" element={<JobDetailPage />} />

            {/* 4. Internships */}
            <Route path="/internships" element={<InternshipsPage />} />
            <Route path="/internships/:slug" element={<InternshipDetailPage />} />

            {/* 5. Exam Alerts (6 Competitive Portals) */}
            <Route path="/exams" element={<ExamsPage />} />
            <Route path="/exams/:code" element={<ExamDetailPage />} />

            {/* 6 & 7. Scholarships & Admissions */}
            <Route path="/scholarships" element={<ScholarshipsAdmissionsPage />} />
            <Route path="/admissions" element={<ScholarshipsAdmissionsPage />} />

            {/* 8 & 10. Research Opportunities & Proposals */}
            <Route path="/research-opportunities" element={<ResearchProposalsPage />} />
            <Route path="/research-proposals" element={<ResearchProposalsPage />} />

            {/* 9. Biotechnology News */}
            <Route path="/news" element={<BiotechNewsPage />} />

            {/* 11 & 12. Conferences, Events, Awards & Workshops */}
            <Route path="/events" element={<EventsWorkshopsPage />} />
            <Route path="/workshops" element={<EventsWorkshopsPage />} />

            {/* 13. Career Guidance */}
            <Route path="/career-guidance" element={<CareerGuidancePage />} />

            {/* 14. Lab Zone (Instruments, Protocols, Calculators) */}
            <Route path="/lab-zone" element={<LabZonePage />} />
            <Route path="/lab-zone/instruments" element={<LabZonePage />} />
            <Route path="/lab-zone/protocols" element={<LabZonePage />} />
            <Route path="/lab-zone/calculators" element={<LabZonePage />} />

            {/* 15. Free Downloads */}
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/downloads" element={<ResourcesPage />} />

            {/* 16. Research Clubs */}
            <Route path="/research-clubs" element={<ResearchClubsPage />} />

            {/* 17. Newsletter & Weekly Science Edition */}
            <Route path="/newsletter" element={<NewsletterPage />} />
            <Route path="/weekly-edition" element={<WeeklyEditionPage />} />
            <Route path="/weekly-edition/:issueNumber" element={<WeeklyEditionPage />} />

            {/* 18 & 19. Directory, About, Contact & Governance */}
            <Route path="/sections" element={<AllSectionsPage />} />
            <Route path="/explore" element={<AllSectionsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/disclaimer" element={<DisclaimerPage />} />

            {/* Member Portal (Optional) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />

            {/* Catch-all 404 Page */}
            <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>
      <BannerDisplayBar banner={aboveFooterBanner} />
      <Footer />
      <VirtualAssistantWidget />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <AdminAuthProvider>
            <MaintenanceProvider>
              <SiteConfigProvider>
                <BrowserRouter>
                  <ScrollToTop />
                  <AppContent />
                </BrowserRouter>
              </SiteConfigProvider>
            </MaintenanceProvider>
          </AdminAuthProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
