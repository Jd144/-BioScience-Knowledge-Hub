import type { Language, Subject } from '../types/index.ts';

export interface DisplayTopic {
  slug: string;
  title: string;
}

export interface DisplayUnit {
  unitNum: number;
  title: string;
  topics: DisplayTopic[];
}

export function buildSampleUnitsForSubject(subjectSlug: string): DisplayUnit[] {
  return [
    {
      unitNum: 1,
      title: 'Structural Architecture & Biochemical Foundations',
      topics: [
        { title: 'Membrane Fluidity and Lipid Bilayer Asymmetry', slug: 'membrane-fluidity' },
        { title: 'Transport Kinetics: Active vs Facilitated Diffusion', slug: 'transport-kinetics' },
        { title: 'Thermodynamics of Macromolecular Assemblies', slug: 'macromolecular-thermodynamics' },
      ],
    },
    {
      unitNum: 2,
      title: 'Catalytic Mechanics & Metabolic Networks',
      topics: [
        { title: 'Michaelis-Menten Kinetics and Bisubstrate Reactions', slug: 'enzyme-kinetics' },
        { title: 'Allosteric Regulation and Feedback Inhibition', slug: 'allosteric-regulation' },
        { title: 'Bioenergetic Flux in Respiratory Chains', slug: 'bioenergetic-flux' },
      ],
    },
    {
      unitNum: 3,
      title: 'Information Storage & Genetic Replication Fidelity',
      topics: [
        {
          title:
            subjectSlug === 'molecular-biology'
              ? 'DNA Replication in Prokaryotes: Molecular Architecture and Fidelity'
              : 'Genetic Transmission and Semiconservative Replication',
          slug: subjectSlug === 'molecular-biology' ? 'dna-replication-in-prokaryotes' : 'dna-replication',
        },
        { title: 'Topological Constraints: Supercoiling and Topoisomerases', slug: 'topological-constraints' },
        { title: 'Chromatin Remodeling and Epigenetic States', slug: 'chromatin-remodeling' },
      ],
    },
    {
      unitNum: 4,
      title: 'Biotechnological Applications & Industrial Frontiers',
      topics: [
        { title: 'Recombinant Expression Optimization in Microbial Hosts', slug: 'recombinant-expression' },
        { title: 'Scale-Up Considerations and Kinetic Modeling', slug: 'scale-up-considerations' },
        { title: 'Analytical Quality Control and Process Validation', slug: 'process-validation' },
      ],
    },
  ];
}

/**
 * Single authoritative builder for units and topics rendered on a subject page.
 * Ensures subject cards, dashboards, and detail pages display matching unit and topic counts.
 */
export function getSubjectDisplayUnits(
  subject: Subject & { units?: any[] },
  language: Language = 'en'
): DisplayUnit[] {
  const cmsUnits = Array.isArray(subject?.units) ? subject.units : [];
  if (cmsUnits.length > 0) {
    return cmsUnits.map((u: any, idx: number) => ({
      unitNum: u.unitNumber || idx + 1,
      title:
        language === 'hinglish'
          ? u.title?.hinglish || u.title?.en || `Unit ${idx + 1}`
          : u.title?.en || `Unit ${idx + 1}`,
      topics: (u.chapters || []).flatMap((ch: any) =>
        (ch.topics || [])
          .filter((top: any) => top.isPublished !== false)
          .map((top: any) => ({
            slug: top.slug,
            title:
              language === 'hinglish'
                ? top.title?.hinglish || top.title?.en || top.slug
                : top.title?.en || top.slug,
          }))
      ),
    }));
  }
  return buildSampleUnitsForSubject(subject?.slug || '');
}

/**
 * Computes exact rendered unit and topic counts for a subject.
 */
export function getActualSubjectCounts(subject: Subject & { units?: any[] }): {
  unitsCount: number;
  topicsCount: number;
} {
  const cmsUnits = Array.isArray(subject?.units) ? subject.units : [];
  if (cmsUnits.length > 0) {
    const units = getSubjectDisplayUnits(subject, 'en');
    const topicsCount = units.reduce((acc, u) => acc + u.topics.length, 0);
    return {
      unitsCount: units.length,
      topicsCount,
    };
  }

  // When static fallback data has no embedded units array yet, honor server-synced counts if
  // already aligned, or match the 4 sample units / 12 topics rendered on SubjectDetailPage.
  const sample = buildSampleUnitsForSubject(subject?.slug || '');
  return {
    unitsCount: sample.length,
    topicsCount: sample.reduce((acc, u) => acc + u.topics.length, 0),
  };
}
