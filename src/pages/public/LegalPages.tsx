import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, FileText, Mail, CheckCircle2, AlertCircle, Info, Send } from 'lucide-react';
import { safeFetchJson } from '../../utils/safeApi.ts';
import { useSiteConfig } from '../../context/SiteConfigContext.tsx';

export const PrivacyPolicyPage: React.FC = () => {
  const { seo } = useSiteConfig();
  const officialEmail = seo.officialEmail?.trim() || '';
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
          Audit Reference Date: 1 November 2026
        </p>
      </div>

      <div className="space-y-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <p>
          At BioScience Hub, we respect the privacy of students, scholars, and researchers accessing our platform. This Privacy Policy accurately describes how information is handled across our public educational website.
        </p>

        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          1. Open Public Access &amp; Independent Member Accounts
        </h2>
        <p>
          All educational subjects, examination guides, laboratory instruments, and scientific calculators remain 100% open to browse without creating an account. Optional student accounts created on BioScience Hub are strictly isolated to this domain and never share sessions with external portals.
        </p>

        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          2. Active Forms &amp; Data Collection
        </h2>
        <div className="space-y-2">
          <p>
            <strong>Newsletter Registration:</strong> When you voluntarily subscribe to the BioScience Weekly Dispatch, your email address and selected topic preferences are stored solely to deliver curriculum and opportunity alerts. We never sell subscriber addresses to commercial marketing agencies.
          </p>
          <p>
            <strong>Editorial Contact Inquiries:</strong> Messages submitted via our Contact page are delivered securely to the BioScience Hub editorial desk for responding to errata notices, syllabus feedback, and institutional announcements.
          </p>
        </div>

        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          3. Browser Storage &amp; Essential Preferences
        </h2>
        <p>
          We use local browser storage strictly for core user experience preferences:
        </p>
        <ul className="list-disc list-inside space-y-1 pl-2 text-xs">
          <li>
            <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">bioscience_language</code>: Remembers your selected language (English or Roman Hinglish).
          </li>
          <li>
            <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">bioscience_theme</code>: Saves your chosen light or dark display preference.
          </li>
          <li>
            <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono">bioscience_hub_supabase_auth</code>: Maintains isolated student sign-in state solely when you choose to log in.
          </li>
        </ul>

        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          4. Privacy Inquiries
        </h2>
        <p>
          For data removal requests or editorial privacy questions, reach us{' '}
          {officialEmail ? (
            <>
              at{' '}
              <a href={`mailto:${officialEmail}`} className="text-cyan-700 dark:text-cyan-400 underline font-medium">
                {officialEmail}
              </a>{' '}
              or{' '}
            </>
          ) : null}
          via our{' '}
          <Link to="/contact" className="text-cyan-700 dark:text-cyan-400 underline font-medium">
            Contact Editorial Desk
          </Link>.
        </p>
      </div>
    </div>
  );
};

export const TermsPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Terms of Service</h1>
        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
          Audit Reference Date: 1 November 2026
        </p>
      </div>

      <div className="space-y-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          1. Academic Fair Use &amp; Educational Purpose
        </h2>
        <p>
          All educational materials, molecular mechanisms, protocols, and biophysical calculators provided on BioScience Hub are designed solely for personal, non-commercial educational study, academic reference, and national competitive examination preparation.
        </p>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          2. Official Notices &amp; Application Deadlines
        </h2>
        <p>
          While every effort is made to keep notices aligned with official bulletins (NTA, IITs, CSIR, DBT, ICMR), candidates must always verify final eligibility rules, fee schedules, and submission deadlines directly on the respective conducting agency&apos;s official portal.
        </p>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          3. Intellectual Property
        </h2>
        <p>
          Scientific citations, textbook frameworks, and institutional trademarks referenced on this platform remain the intellectual property of their respective authors and issuing organizations.
        </p>
      </div>
    </div>
  );
};

export const DisclaimerPage: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Academic &amp; Laboratory Disclaimer
        </h1>
        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
          Transparency &amp; Experimental Responsibility Standards
        </p>
      </div>

      <div className="space-y-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-950 dark:text-amber-200 text-xs leading-relaxed">
          BioScience Hub is an independent educational portal and is not officially affiliated with NTA, DBT, CSIR, ICMR, UGC, or IITs. Always confirm final application requirements on official government portals.
        </div>

        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          1. Wet-Lab Instruments &amp; Calculator Outputs
        </h2>
        <p>
          Laboratory calculation modules and protocol notes serve as educational decision aids. Prior to preparing hazardous reagents, biological samples, or sterile media, researchers must follow institutional Biosafety Officer (BSO) SOPs, manufacturer manuals, and Material Safety Data Sheets (MSDS).
        </p>

        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono pt-2">
          2. Report Corrections &amp; Errata
        </h2>
        <p>
          If you notice an outdated circular link or conceptual ambiguity, please notify us via the{' '}
          <Link to="/contact" className="text-cyan-700 dark:text-cyan-400 underline font-medium">
            Contact Editorial Desk
          </Link>.
        </p>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { seo } = useSiteConfig();
  const officialEmail = seo.officialEmail?.trim() || '';
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmittedId(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (form.name.trim().length < 2) {
      setErrorMessage('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!emailRegex.test(form.email.trim())) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }
    if (form.subject.trim().length < 3) {
      setErrorMessage('Please specify the subject of your inquiry.');
      return;
    }
    if (form.message.trim().length < 10) {
      setErrorMessage('Please provide a descriptive message (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await safeFetchJson<{ success?: boolean; id?: string; error?: string; message?: string }>(
        '/api/public/contact',
        {
          method: 'POST',
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            subject: form.subject.trim(),
            message: form.message.trim(),
          }),
        }
      );

      if (res.ok && res.data?.success) {
        setSubmittedId(res.data.id || 'SUBMITTED');
        setForm({ name: '', email: '', subject: '', message: '' });
      } else {
        setErrorMessage(res.data?.error || res.error || 'Unable to submit inquiry right now. Please try again shortly.');
      }
    } catch {
      setErrorMessage('Network error submitting inquiry. Please try again shortly.');
    } finally {
      setSubmitting(false);
    }
  };

  const buildMailtoHref = () =>
    `mailto:${officialEmail}?subject=${encodeURIComponent(
      `[BioScience Hub Inquiry] ${form.subject.trim() || 'Academic Inquiry'}`
    )}&body=${encodeURIComponent(
      `Name: ${form.name.trim()}\nEmail: ${form.email.trim()}\n\nMessage:\n${form.message.trim()}`
    )}`;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div>
        <div className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 font-semibold mb-1">
          Academic Communication &amp; Errata Desk
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Contact Editorial Desk
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
          Submit curriculum feedback, scientific errata, institution notices, or collaboration inquiries directly to the BioScience Hub editorial team.
        </p>
      </div>

      <div className="p-4 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-3">
        <Info className="w-4 h-4 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
        <div>
          {officialEmail ? (
            <>
              <span className="font-semibold text-slate-900 dark:text-white">Direct Editorial Email:</span>{' '}
              <a href={`mailto:${officialEmail}`} className="text-cyan-700 dark:text-cyan-400 underline font-medium">
                {officialEmail}
              </a>
              .{' '}
            </>
          ) : null}
          Submissions sent via this form are recorded directly in our editorial inbox for review.
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs"
      >
        {errorMessage && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {submittedId && (
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div>
              <div className="font-bold">Inquiry Submitted Successfully</div>
              <div className="mt-0.5">
                Reference ID: <span className="font-mono">{submittedId}</span>. Our editorial team will review your message shortly.
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 uppercase tracking-wider">
            Full Name
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value });
              setErrorMessage(null);
            }}
            placeholder="Dr. / Prof. / Scholar Name"
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 uppercase tracking-wider">
            Academic or Contact Email
          </label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              setErrorMessage(null);
            }}
            placeholder="scholar@university.ac.in"
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 uppercase tracking-wider">
            Subject
          </label>
          <input
            type="text"
            required
            value={form.subject}
            onChange={(e) => {
              setForm({ ...form, subject: e.target.value });
              setErrorMessage(null);
            }}
            placeholder="e.g. Syllabus Update / Job Verification / Instrument Query"
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 uppercase tracking-wider">
            Message
          </label>
          <textarea
            rows={4}
            required
            value={form.message}
            onChange={(e) => {
              setForm({ ...form, message: e.target.value });
              setErrorMessage(null);
            }}
            placeholder="Provide context, references, or specific questions..."
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Submitting Inquiry...' : 'Submit to Editorial Desk'}</span>
          </button>

          {officialEmail && (
            <a
              href={buildMailtoHref()}
              className="py-2.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Open Email Client</span>
            </a>
          )}
        </div>
      </form>
    </div>
  );
};
