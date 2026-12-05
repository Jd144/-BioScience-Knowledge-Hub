import type { Language, Subject } from '../types/index.ts';

export type ExamWeightage = 'High' | 'Medium';

export interface DisplayTopic {
  slug: string;
  title: string;
  readTimeMin: number;
  examWeightage: ExamWeightage;
}

export interface DisplayUnit {
  unitNum: number;
  title: string;
  topics: DisplayTopic[];
}

const TOPIC_META_MAP: Record<string, { readTimeMin: number; examWeightage: ExamWeightage }> = {
  'membrane-structure-and-transport': { readTimeMin: 14, examWeightage: 'High' },
  'solute-transport-and-channels': { readTimeMin: 14, examWeightage: 'High' },
  'er-protein-translocation': { readTimeMin: 15, examWeightage: 'High' },
  'gpcr-signaling-mechanisms': { readTimeMin: 16, examWeightage: 'High' },
  'cell-cycle-checkpoints': { readTimeMin: 18, examWeightage: 'High' },
  'enzyme-kinetics-and-inhibition': { readTimeMin: 15, examWeightage: 'High' },
  'linkage-mapping-and-three-point-testcross': { readTimeMin: 16, examWeightage: 'High' },
  'dna-replication-in-prokaryotes': { readTimeMin: 12, examWeightage: 'High' },
  'chromatin-organization-and-nucleosome-dynamics': { readTimeMin: 14, examWeightage: 'High' },
  'membrane-fluidity': { readTimeMin: 10, examWeightage: 'High' },
  'transport-kinetics': { readTimeMin: 12, examWeightage: 'High' },
  'macromolecular-thermodynamics': { readTimeMin: 11, examWeightage: 'Medium' },
  'enzyme-kinetics': { readTimeMin: 15, examWeightage: 'High' },
  'allosteric-regulation': { readTimeMin: 12, examWeightage: 'High' },
  'bioenergetic-flux': { readTimeMin: 14, examWeightage: 'High' },
  'dna-replication': { readTimeMin: 12, examWeightage: 'High' },
  'topological-constraints': { readTimeMin: 10, examWeightage: 'Medium' },
  'chromatin-remodeling': { readTimeMin: 14, examWeightage: 'High' },
  'recombinant-expression': { readTimeMin: 13, examWeightage: 'High' },
  'scale-up-considerations': { readTimeMin: 14, examWeightage: 'High' },
  'process-validation': { readTimeMin: 9, examWeightage: 'Medium' },
};

const SUBJECT_WEIGHTAGE_MAP: Record<string, { avgReadTimeMin: number; examWeightage: ExamWeightage }> = {
  'cell-biology': { avgReadTimeMin: 15, examWeightage: 'High' },
  'biochemistry': { avgReadTimeMin: 15, examWeightage: 'High' },
  'genetics': { avgReadTimeMin: 14, examWeightage: 'High' },
  'molecular-biology': { avgReadTimeMin: 14, examWeightage: 'High' },
  'microbiology': { avgReadTimeMin: 12, examWeightage: 'High' },
  'immunology': { avgReadTimeMin: 13, examWeightage: 'High' },
  'recombinant-dna-technology': { avgReadTimeMin: 14, examWeightage: 'High' },
  'bioprocess-engineering': { avgReadTimeMin: 14, examWeightage: 'High' },
  'bioinformatics': { avgReadTimeMin: 12, examWeightage: 'Medium' },
  'plant-animal-biotechnology': { avgReadTimeMin: 11, examWeightage: 'Medium' },
  'ipr-biosafety': { avgReadTimeMin: 8, examWeightage: 'Medium' },
};

export function getTopicStudyMeta(
  topicSlug: string,
  subjectSlug: string,
  explicitReadTime?: number
): { readTimeMin: number; examWeightage: ExamWeightage } {
  const mapped = TOPIC_META_MAP[topicSlug];
  const subjMeta = SUBJECT_WEIGHTAGE_MAP[subjectSlug] || { avgReadTimeMin: 12, examWeightage: 'Medium' as ExamWeightage };
  return {
    readTimeMin:
      typeof explicitReadTime === 'number' && explicitReadTime > 0
        ? explicitReadTime
        : mapped?.readTimeMin || subjMeta.avgReadTimeMin,
    examWeightage: mapped?.examWeightage || subjMeta.examWeightage,
  };
}

export function getSubjectStudyMeta(
  subject: Subject & { units?: any[] }
): { avgReadTimeMin: number; totalReadTimeMin: number; examWeightage: ExamWeightage } {
  const slug = subject?.slug || '';
  const base = SUBJECT_WEIGHTAGE_MAP[slug] || { avgReadTimeMin: 12, examWeightage: 'Medium' as ExamWeightage };
  const units = getSubjectDisplayUnits(subject, 'en');
  const allTopics = units.flatMap((u) => u.topics);
  if (allTopics.length === 0) {
    return {
      avgReadTimeMin: base.avgReadTimeMin,
      totalReadTimeMin: base.avgReadTimeMin * 4,
      examWeightage: base.examWeightage,
    };
  }
  const totalReadTimeMin = allTopics.reduce((sum, t) => sum + t.readTimeMin, 0);
  const avgReadTimeMin = Math.round(totalReadTimeMin / allTopics.length);
  return {
    avgReadTimeMin,
    totalReadTimeMin,
    examWeightage: base.examWeightage,
  };
}

export function buildSampleUnitsForSubject(subjectSlug: string): DisplayUnit[] {
  return [
    {
      unitNum: 1,
      title: 'Structural Architecture & Biochemical Foundations',
      topics: [
        {
          title: 'Membrane Fluidity and Lipid Bilayer Asymmetry',
          slug: 'membrane-fluidity',
          ...getTopicStudyMeta('membrane-fluidity', subjectSlug),
        },
        {
          title: 'Transport Kinetics: Active vs Facilitated Diffusion',
          slug: 'transport-kinetics',
          ...getTopicStudyMeta('transport-kinetics', subjectSlug),
        },
        {
          title: 'Thermodynamics of Macromolecular Assemblies',
          slug: 'macromolecular-thermodynamics',
          ...getTopicStudyMeta('macromolecular-thermodynamics', subjectSlug),
        },
      ],
    },
    {
      unitNum: 2,
      title: 'Catalytic Mechanics & Metabolic Networks',
      topics: [
        {
          title: 'Michaelis-Menten Kinetics and Bisubstrate Reactions',
          slug: 'enzyme-kinetics',
          ...getTopicStudyMeta('enzyme-kinetics', subjectSlug),
        },
        {
          title: 'Allosteric Regulation and Feedback Inhibition',
          slug: 'allosteric-regulation',
          ...getTopicStudyMeta('allosteric-regulation', subjectSlug),
        },
        {
          title: 'Bioenergetic Flux in Respiratory Chains',
          slug: 'bioenergetic-flux',
          ...getTopicStudyMeta('bioenergetic-flux', subjectSlug),
        },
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
          ...getTopicStudyMeta(
            subjectSlug === 'molecular-biology' ? 'dna-replication-in-prokaryotes' : 'dna-replication',
            subjectSlug
          ),
        },
        {
          title: 'Topological Constraints: Supercoiling and Topoisomerases',
          slug: 'topological-constraints',
          ...getTopicStudyMeta('topological-constraints', subjectSlug),
        },
        {
          title: 'Chromatin Remodeling and Epigenetic States',
          slug: 'chromatin-remodeling',
          ...getTopicStudyMeta('chromatin-remodeling', subjectSlug),
        },
      ],
    },
    {
      unitNum: 4,
      title: 'Biotechnological Applications & Industrial Frontiers',
      topics: [
        {
          title: 'Recombinant Expression Optimization in Microbial Hosts',
          slug: 'recombinant-expression',
          ...getTopicStudyMeta('recombinant-expression', subjectSlug),
        },
        {
          title: 'Scale-Up Considerations and Kinetic Modeling',
          slug: 'scale-up-considerations',
          ...getTopicStudyMeta('scale-up-considerations', subjectSlug),
        },
        {
          title: 'Analytical Quality Control and Process Validation',
          slug: 'process-validation',
          ...getTopicStudyMeta('process-validation', subjectSlug),
        },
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
          .map((top: any) => {
            const meta = getTopicStudyMeta(top.slug, subject?.slug || '', top.readTimeMin);
            return {
              slug: top.slug,
              title:
                language === 'hinglish'
                  ? top.title?.hinglish || top.title?.en || top.slug
                  : top.title?.en || top.slug,
              readTimeMin: meta.readTimeMin,
              examWeightage: meta.examWeightage,
            };
          })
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

  const sample = buildSampleUnitsForSubject(subject?.slug || '');
  return {
    unitsCount: sample.length,
    topicsCount: sample.reduce((acc, u) => acc + u.topics.length, 0),
  };
}
