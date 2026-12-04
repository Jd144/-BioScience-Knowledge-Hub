/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { safeFetchJson } from '../utils/safeApi.ts';
import { BIOSCIENCE_MASTERY_URLS } from '../data/ecosystemLinks.ts';

export interface PublicSeoConfig {
  websiteTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  siteName: string;
  tagline: string;
  officialEmail: string;
  footerNotice: string;
  socialLinks: {
    whatsappChannel?: string;
    linkedinPage?: string;
    telegram?: string;
    youtube?: string;
    twitter?: string;
  };
  announcementBanner: {
    enabled: boolean;
    text: string;
    linkUrl?: string;
  };
}

export interface PublicEcosystemConfig {
  home: string;
  examsPortal: string;
  gatB: string;
  dbtJrf: string;
  gateBt: string;
  iitJam: string;
  cuetPg: string;
  csirNet: string;
  activeFlags: {
    home: boolean;
    examsPortal: boolean;
    gatB: boolean;
    dbtJrf: boolean;
    gateBt: boolean;
    iitJam: boolean;
    cuetPg: boolean;
    csirNet: boolean;
  };
}

const DEFAULT_SEO: PublicSeoConfig = {
  websiteTitle: 'BioScience Hub | Indian Biotechnology Knowledge Ecosystem & Competitive Exam Portal',
  metaDescription:
    'Free public biotechnology knowledge ecosystem featuring 11 core subjects, verified JRF & industry jobs, summer internships, 6 competitive exam portals, and laboratory calculators.',
  ogTitle: 'BioScience Hub | Indian Biotechnology Knowledge Ecosystem',
  ogDescription:
    'Authoritative academic literature, verified vacancies, and competitive examination resources for GAT-B, DBT-JRF, GATE BT, and CSIR-NET.',
  siteName: 'BioScience Hub',
  tagline: 'Indian Biotechnology Knowledge Ecosystem',
  officialEmail: 'contact@biosciencehub.edu.in',
  footerNotice:
    '© BioScience Hub. Dedicated to open biotechnology knowledge. Zero fabricated vacancies or unverified citations.',
  socialLinks: {
    whatsappChannel: 'https://whatsapp.com/channel/0029VbBeWMxA89MgAovtkf2j',
    linkedinPage: 'https://www.linkedin.com/company/https-bioscienceknowledge-hub.vercel.app-/',
  },
  announcementBanner: {
    enabled: false,
    text: '',
    linkUrl: '',
  },
};

const DEFAULT_ECOSYSTEM: PublicEcosystemConfig = {
  home: BIOSCIENCE_MASTERY_URLS.HOME,
  examsPortal: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  gatB: BIOSCIENCE_MASTERY_URLS.GAT_B_COURSE,
  dbtJrf: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  gateBt: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  iitJam: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  cuetPg: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  csirNet: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL,
  activeFlags: {
    home: true,
    examsPortal: true,
    gatB: true,
    dbtJrf: true,
    gateBt: true,
    iitJam: true,
    cuetPg: true,
    csirNet: true,
  },
};

interface SiteConfigContextValue {
  seo: PublicSeoConfig;
  ecosystem: PublicEcosystemConfig;
  refreshSiteConfig: () => Promise<void>;
  getExamMasteryUrl: (examCode: string) => { url: string; active: boolean };
}

const SiteConfigContext = createContext<SiteConfigContextValue>({
  seo: DEFAULT_SEO,
  ecosystem: DEFAULT_ECOSYSTEM,
  refreshSiteConfig: async () => {},
  getExamMasteryUrl: () => ({ url: BIOSCIENCE_MASTERY_URLS.EXAMS_PORTAL, active: true }),
});

function setMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  if (!content || typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export const SiteConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [seo, setSeo] = useState<PublicSeoConfig>(DEFAULT_SEO);
  const [ecosystem, setEcosystem] = useState<PublicEcosystemConfig>(DEFAULT_ECOSYSTEM);

  const refreshSiteConfig = useCallback(async () => {
    try {
      const [seoRes, ecoRes] = await Promise.all([
        safeFetchJson<Partial<PublicSeoConfig>>('/api/public/seo', { cache: 'no-store' }),
        safeFetchJson<Partial<PublicEcosystemConfig>>('/api/public/ecosystem', { cache: 'no-store' }),
      ]);

      if (seoRes.ok && seoRes.data) {
        const mergedSeo: PublicSeoConfig = {
          ...DEFAULT_SEO,
          ...seoRes.data,
          socialLinks: {
            ...DEFAULT_SEO.socialLinks,
            ...(seoRes.data.socialLinks || {}),
          },
          announcementBanner: {
            ...DEFAULT_SEO.announcementBanner,
            ...(seoRes.data.announcementBanner || {}),
          },
        };
        setSeo(mergedSeo);

        if (typeof document !== 'undefined') {
          if (mergedSeo.websiteTitle) document.title = mergedSeo.websiteTitle;
          if (mergedSeo.metaDescription) setMetaTag('name', 'description', mergedSeo.metaDescription);
          if (mergedSeo.ogTitle) setMetaTag('property', 'og:title', mergedSeo.ogTitle);
          if (mergedSeo.ogDescription) setMetaTag('property', 'og:description', mergedSeo.ogDescription);
        }
      }

      if (ecoRes.ok && ecoRes.data) {
        setEcosystem({
          ...DEFAULT_ECOSYSTEM,
          ...ecoRes.data,
          activeFlags: {
            ...DEFAULT_ECOSYSTEM.activeFlags,
            ...(ecoRes.data.activeFlags || {}),
          },
        });
      }
    } catch {
      // Retain defaults cleanly when offline
    }
  }, []);

  useEffect(() => {
    void refreshSiteConfig();
  }, [refreshSiteConfig]);

  const getExamMasteryUrl = useCallback(
    (examCode: string): { url: string; active: boolean } => {
      switch (String(examCode || '').toUpperCase()) {
        case 'GAT-B':
          return { url: ecosystem.gatB || DEFAULT_ECOSYSTEM.gatB, active: ecosystem.activeFlags.gatB !== false };
        case 'DBT-JRF':
          return { url: ecosystem.dbtJrf || DEFAULT_ECOSYSTEM.dbtJrf, active: ecosystem.activeFlags.dbtJrf !== false };
        case 'GATE-BT':
          return { url: ecosystem.gateBt || DEFAULT_ECOSYSTEM.gateBt, active: ecosystem.activeFlags.gateBt !== false };
        case 'IIT-JAM':
          return { url: ecosystem.iitJam || DEFAULT_ECOSYSTEM.iitJam, active: ecosystem.activeFlags.iitJam !== false };
        case 'CUET-PG':
          return { url: ecosystem.cuetPg || DEFAULT_ECOSYSTEM.cuetPg, active: ecosystem.activeFlags.cuetPg !== false };
        case 'CSIR-NET':
          return { url: ecosystem.csirNet || DEFAULT_ECOSYSTEM.csirNet, active: ecosystem.activeFlags.csirNet !== false };
        default:
          return { url: ecosystem.examsPortal || DEFAULT_ECOSYSTEM.examsPortal, active: ecosystem.activeFlags.examsPortal !== false };
      }
    },
    [ecosystem]
  );

  return (
    <SiteConfigContext.Provider value={{ seo, ecosystem, refreshSiteConfig, getExamMasteryUrl }}>
      {children}
    </SiteConfigContext.Provider>
  );
};

export const useSiteConfig = () => useContext(SiteConfigContext);
