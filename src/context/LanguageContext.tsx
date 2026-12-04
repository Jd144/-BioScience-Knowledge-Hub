import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language } from '../types/index.ts';

export const UI_TRANSLATIONS = {
  // Navigation
  'nav.learn': { en: 'Learn', hinglish: 'Learn (Subjects)' },
  'nav.exams': { en: 'Exams', hinglish: 'Exams (Pariksha)' },
  'nav.jobsGrants': { en: 'Jobs & Grants', hinglish: 'Jobs & Grants' },
  'nav.labZone': { en: 'Lab Zone', hinglish: 'Lab Zone (Tools)' },
  'nav.search': { en: 'Search', hinglish: 'Search' },
  'nav.signIn': { en: 'Sign In', hinglish: 'Sign In' },
  'nav.dashboard': { en: 'Dashboard', hinglish: 'Dashboard' },
  'nav.settings': { en: 'Settings', hinglish: 'Settings' },
  'nav.whatsapp': { en: 'WhatsApp', hinglish: 'WhatsApp' },

  // Hero & Homepage
  'home.badge': {
    en: 'VERIFIED INDIAN BIOTECHNOLOGY EDUCATION HUB',
    hinglish: 'VERIFIED BHARATIYA BIOTECHNOLOGY KNOWLEDGE HUB',
  },
  'home.heroTitle': {
    en: 'Structured Biotechnology Learning, Lab Calculators & Career Intelligence',
    hinglish: 'Structured Biotechnology Study Notes, Lab Calculators aur Verified Career Alerts',
  },
  'home.heroSubtitle': {
    en: 'Bilingual conceptual encyclopedia aligned with CSIR-NET, GATE-BT, DBT-JRF, GAT-B, IIT-JAM, and CUET-PG — paired with verified institutional calls and wet-lab tools.',
    hinglish: 'CSIR-NET, GATE-BT, DBT-JRF, GAT-B, IIT-JAM aur CUET-PG ke liye bilingual conceptual notes, lab protocols, calculators aur verified recruitment alerts.',
  },
  'home.ctaExploreSubjects': { en: 'Explore 11 Core Subjects', hinglish: '11 Core Subjects Padhein' },
  'home.ctaLabZone': { en: 'Open Lab Zone Tools', hinglish: 'Lab Zone Calculators Kholein' },
  'home.ctaExamPortal': { en: 'Exams & Syllabus Hub', hinglish: 'Exams aur Syllabus Dekhein' },
  'home.alertsTitle': { en: 'LIVE OPEN ALERTS:', hinglish: 'LIVE ACTIVE ALERTS:' },
  'home.exploreOpportunities': { en: 'View All Opportunities', hinglish: 'Saare Opportunities Dekhein' },
  'home.subjectsTitle': { en: '11 Core Biotechnology Academic Pillars', hinglish: '11 Core Biotechnology Subjects (Bilingual Notes)' },
  'home.subjectsSubtitle': {
    en: 'Select any discipline below for complete unit-wise syllabus notes, equations, and database links.',
    hinglish: 'Kisi bhi subject ko select karein aur unit-wise study notes, formulas aur database links padhein.',
  },
  'home.viewAllSubjects': { en: 'All 11 Subjects', hinglish: 'Sabhi 11 Subjects' },
  'home.openModule': { en: 'Explore Curriculum', hinglish: 'Syllabus Dekhein' },
  'home.examsTitle': { en: 'National Competitive Exam Portals', hinglish: 'National Competitive Exam Portals (India)' },
  'home.examsSubtitle': {
    en: 'Verified exam patterns, conducting bodies, official timelines, and high-yield preparation strategies.',
    hinglish: 'Verified exam pattern, conducting authority, official syllabus aur exam strategy ek jagah.',
  },
  'home.viewAllExams': { en: 'All 6 Exam Guides', hinglish: 'Sabhi 6 Exams Dekhein' },
  'home.labTitle': { en: 'Wet-Lab Instrumentation & Scientific Calculators', hinglish: 'Wet-Lab Instruments, Protocols aur Calculators' },
  'home.labSubtitle': {
    en: 'Interactive molarity, dilution, RPM-to-RCF, nucleic acid purity, buffer pH calculators & SOP handbooks.',
    hinglish: 'Molarity, dilution, centrifuge RPM-RCF, DNA purity aur buffer preparation calculators + lab SOPs.',
  },

  // Exams Pages
  'exams.badge': { en: 'NATIONAL COMPETITIVE EXAM HUB', hinglish: 'NATIONAL COMPETITIVE EXAM PORTAL' },
  'exams.title': {
    en: 'Indian Biotechnology & Life Sciences Examinations',
    hinglish: 'India ke Top Biotechnology & Life Sciences Exams',
  },
  'exams.subtitle': {
    en: 'Official portals, verified eligibility rules, paper patterns, subject weightage, and free bilingual guides for national M.Sc. and Ph.D./JRF entrance tests.',
    hinglish: 'M.Sc. aur Ph.D./JRF entrance exams ke official portals, eligibility, exam pattern aur syllabus guidelines.',
  },
  'exams.searchPlaceholder': {
    en: 'Search exams (e.g. CSIR-NET, GATE, GAT-B, ICMR)...',
    hinglish: 'Exam search karein (jaise CSIR-NET, GATE, GAT-B)...',
  },
  'exams.viewDetails': { en: 'Full Syllabus & Pattern', hinglish: 'Full Guide & Pattern' },
  'exams.practiceBridgeTitle': {
    en: 'Take Full-Length Mock Tests on BioScience Mastery',
    hinglish: 'BioScience Mastery par Full Mock Tests aur PYQs Practice Karein',
  },
  'exams.conductingBody': { en: 'Conducting Authority', hinglish: 'Conducting Body' },
  'exams.targetDegree': { en: 'Target Program / Fellowship', hinglish: 'Target Degree / Fellowship' },
  'exams.examFrequency': { en: 'Exam Cycle Frequency', hinglish: 'Exam Frequency' },
  'exams.eligibilityTitle': { en: 'Eligibility & Qualification Criteria', hinglish: 'Eligibility aur Qualification Rules' },
  'exams.patternTitle': { en: 'Question Paper Structure & Marking Scheme', hinglish: 'Exam Paper Pattern aur Marking Scheme' },
  'exams.colSection': { en: 'Section Name', hinglish: 'Section' },
  'exams.colQuestions': { en: 'Questions', hinglish: 'Sawaal (Questions)' },
  'exams.colMarks': { en: 'Total Marks', hinglish: 'Total Marks' },
  'exams.colScope': { en: 'Syllabus Scope & Strategy', hinglish: 'Syllabus Focus' },
  'exams.syllabusTopicsTitle': { en: 'Core Syllabus Weightage & High-Yield Units', hinglish: 'Important Syllabus Units & Weightage' },
  'exams.strategyTitle': { en: 'Verified Preparation Strategy & Cut-off Guidance', hinglish: 'Preparation Strategy aur Cut-off Tips' },
  'exams.officialPortal': { en: 'Official Notification Portal', hinglish: 'Official Exam Portal' },
  'exams.backToExams': { en: 'Back to All Exams', hinglish: 'Sabhi Exams par Wapas Jaayein' },

  // Footer
  'footer.tagline': {
    en: 'Verified Indian Biotechnology Knowledge Hub — empowering students and researchers with structured syllabus notes, wet-lab protocols, scientific calculators, and transparent career intelligence.',
    hinglish: 'Verified Bharatiya Biotechnology Knowledge Hub — students aur researchers ke liye structured notes, lab calculators aur authentic career updates.',
  },
  'footer.academicsTitle': { en: 'Academics & Tools', hinglish: 'Study & Lab Tools' },
  'footer.opportunitiesTitle': { en: 'Verified Opportunities', hinglish: 'Careers & Funding' },
  'footer.ecosystemTitle': { en: 'Platform & Ecosystem', hinglish: 'Platform aur Community' },
  'footer.copyright': {
    en: 'Educational Knowledge Ecosystem. Open-access academic resource.',
    hinglish: 'Educational Knowledge Ecosystem. Open-access academic platform.',
  },
  'footer.disclaimer': {
    en: 'All examination dates, fellowships, and regulatory calls are cross-checked against public official notices. Verify final deadlines on respective government portals before applying.',
    hinglish: 'Sabhi exam dates aur job alerts official websites se verify karke update kiye jaate hain. Apply karne se pehle official portal par final date zaroor check karein.',
  },
} as const;

export type TranslationKey = keyof typeof UI_TRANSLATIONS;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (en: string, hinglish?: string) => string;
  tr: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'bioscience_preferred_language';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'hinglish' || saved === 'en') return saved;
    }
    return 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, lang);
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hinglish' : 'en');
  };

  const t = (en: string, hinglish?: string): string => {
    if (language === 'hinglish' && hinglish) {
      return hinglish;
    }
    return en;
  };

  const tr = (key: TranslationKey): string => {
    const entry = UI_TRANSLATIONS[key];
    return language === 'hinglish' ? entry.hinglish : entry.en;
  };

  useEffect(() => {
    document.documentElement.lang = language === 'hinglish' ? 'hi-Latn' : 'en';
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t, tr }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
