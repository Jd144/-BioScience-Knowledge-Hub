import { TopicDetail } from '../types/index.ts';

export interface MultiLevelTopicData {
  slug: string;
  subjectSlug: string;
  title: {
    en: string;
    hinglish: string;
  };
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  readTimeMin: number;
  basicLevel: {
    overview: { en: string; hinglish: string };
    analogy: { en: string; hinglish: string };
    corePrinciples: { en: string; hinglish: string }[];
    basicVocabulary: { term: string; en: string; hinglish: string }[];
  };
  intermediateLevel: {
    biochemicalMechanism: { en: string; hinglish: string }[];
    reactionSteps: { step: number; title: string; en: string; hinglish: string }[];
    laboratoryTechniques: { en: string; hinglish: string }[];
    stoichiometryAndCofactors: { en: string; hinglish: string }[];
  };
  advancedLevel: {
    biophysicalThermodynamics: { en: string; hinglish: string };
    mathematicalEquations: { name: string; formula: string; description: string }[];
    modernInVivoRealities: { en: string; hinglish: string }[];
    examPitfallsAndTraps: { exam: string; pitfall: string; correction: string }[];
    scienceDatabases: {
      pdbId?: string;
      pdbTitle?: string;
      alphaFoldUniProt?: string;
      alphaFoldProtein?: string;
      pubchemCid?: number;
      pubchemName?: string;
      uniprotId?: string;
    };
  };
  practiceQuestions: {
    question: { en: string; hinglish: string };
    options: string[];
    correctIndex: number;
    explanation: { en: string; hinglish: string };
    examSource: string;
  }[];
  references: {
    citation: string;
    doiOrLink?: string;
    type: 'Textbook' | 'Nobel Lecture' | 'Research Paper' | 'Official Guideline';
  }[];
}

// Master topic database covering core themes across subjects
export const TOPICS_COMPREHENSIVE_KNOWLEDGE: Record<string, MultiLevelTopicData> = {
  // CELL BIOLOGY
  'membrane-structure-and-transport': {
    slug: 'membrane-structure-and-transport',
    subjectSlug: 'cell-biology',
    title: {
      en: 'Biomembrane Fluidity, Lipid Rafts, and Transmembrane Transport Kinetics',
      hinglish: 'Cell Membrane Structure: Fluid Mosaic Model, Lipid Rafts aur Transport',
    },
    difficulty: 'Intermediate',
    readTimeMin: 14,
    basicLevel: {
      overview: {
        en: 'Every living cell is enveloped by a dynamic phospholipid bilayer approximately 4-5 nm thick. First modeled by Singer and Nicolson in 1972 as the Fluid Mosaic Model, proteins float within a fluid lipid sea, regulating selective permeability between the cytoplasm and the extracellular environment.',
        hinglish: 'Har cell ek dynamic phospholipid bilayer se enveloped hoti hai (4-5 nm thick). 1972 me Singer aur Nicolson ne Fluid Mosaic Model diya jisme bataya gaya ki proteins lipid ke fluid sea me float karte hain aur selective transport regulate karte hain.',
      },
      analogy: {
        en: 'Think of the plasma membrane as an international border with selective passport checkpoints. Lipids form the border fence, while transport proteins act as specialized gates that open only for authorized molecules.',
        hinglish: 'Cell membrane ko ek international border samjhein jahan lipid layer boundary wall hai aur transport proteins specialized gates hain jo specific molecules ko hi pass hone dete hain.',
      },
      corePrinciples: [
        {
          en: 'Amphipathic nature: Phospholipids possess polar hydrophilic heads (facing water) and hydrophobic fatty acyl tails (tucked inside).',
          hinglish: 'Amphipathic property: Hydrophilic head bahar water ki taraf aur hydrophobic tails andar facing rehti hain.',
        },
        {
          en: 'Selective permeability: Small nonpolar molecules (O2, CO2) diffuse freely, whereas charged ions (Na+, K+) and large polar molecules (glucose) require specialized transport proteins.',
          hinglish: 'Selective permeability: Gases freely cross karti hain lekin ions aur glucose ko protein channels ki zaroorat hoti hai.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Phospholipid Bilayer',
          en: 'Double layer of amphipathic lipid molecules forming the primary structural barrier of cells.',
          hinglish: 'Lipids ki do layers jo cell ka primary physical barrier banati hain.',
        },
        {
          term: 'Lipid Rafts',
          en: 'Microdomains enriched in cholesterol, sphingolipids, and GPI-anchored proteins organizing cell signaling complexes.',
          hinglish: 'Membrane ke specific microdomains jisme cholesterol aur sphingolipids zyada hote hain aur signaling help karte hain.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'Membrane Fluidity Regulation: Modulated by fatty acid unsaturation (cis-double bonds introduce kinks preventing tight packing) and cholesterol (acts as a bidirectional fluidity buffer: restricts fluidity at 37°C, prevents crystallization at low temperatures).',
          hinglish: 'Fluidity Control: Cis double bonds fatty acids me kinks banate hain jisse membrane fluid rehti hai; cholesterol temperature buffer ka kaam karta hai.',
        },
        {
          en: 'Primary Active Transport: Hydrolyzes ATP directly (e.g. Na+/K+-ATPase pumps 3 Na+ out and 2 K+ in per ATP, establishing the resting membrane potential).',
          hinglish: 'Primary Active Transport: Directly ATP use karke concentration gradient ke against ions pump karta hai (3 Na+ out, 2 K+ in).',
        },
        {
          en: 'Secondary Active Transport: Uses energy stored in electrochemical gradients (e.g. Na+-Glucose symporter SGLT1 in intestinal epithelia driven by the Na+ gradient).',
          hinglish: 'Secondary Active Transport: Na+ concentration gradient ki energy use karke glucose ko transport karta hai bina direct ATP tode.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Intracellular 3 Na+ Binding',
          en: 'Na+/K+-ATPase in E1 conformation binds three intracellular Na+ ions with high affinity.',
          hinglish: 'E1 state me pump cell ke andar se 3 Na+ ions bind karta hai.',
        },
        {
          step: 2,
          title: 'ATP Phosphorylation',
          en: 'Enzyme transfers gamma-phosphate from ATP to an invariant Aspartate residue (Asp376), forming a high-energy phosphoenzyme intermediate.',
          hinglish: 'ATP se phosphate Aspartate amino acid par transfer hota hai.',
        },
        {
          step: 3,
          title: 'Conformational Shift (E1 -> E2)',
          en: 'Phosphorylation drives conformational transition from E1 to E2, opening the channel to the extracellular side and releasing 3 Na+ ions.',
          hinglish: 'E1 se E2 shape change hoti hai aur 3 Na+ bahar release hote hain.',
        },
        {
          step: 4,
          title: 'Extracellular 2 K+ Binding & Dephosphorylation',
          en: 'Two extracellular K+ ions bind; spontaneous dephosphorylation triggers return to E1 state, discharging 2 K+ into the cytosol.',
          hinglish: '2 K+ bind karte hain aur phosphate release hokar pump wapas E1 me aakar K+ release karta hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Fluorescence Recovery After Photobleaching (FRAP): Measures lateral mobility coefficient (D) of GFP-tagged membrane proteins in living cells.',
          hinglish: 'FRAP experiment: Laser se fluorophore photobleach karke membrane protein ki movement speed measure karte hain.',
        },
        {
          en: 'Patch-Clamp Electrophysiology: Resolves pico-ampere single-ion channel opening and closing events in real time.',
          hinglish: 'Patch Clamp: Single ion channel ke electric current ko microsecond level par record karta hai.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: 'Stoichiometry of Na+/K+ Pump: 3 Na+(in) + 2 K+(out) + 1 ATP -> 3 Na+(out) + 2 K+(in) + 1 ADP + 1 Pi (Net: -1 charge transported outward).',
          hinglish: 'Net: 1 positive charge bahar jaata hai, making cell interior electro-negative.',
        },
        {
          en: 'Cofactor Requirement: Absolute requirement for Mg2+ to coordinate ATP phosphate hydrolysis.',
          hinglish: 'Mg2+ ion zaroori hota hai ATP coordinate karne ke liye.',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'The free energy change for uncharged solute transport is given by ΔG = RT ln([C_in] / [C_out]). For charged ions, electrical potential contributes: ΔG = RT ln([C_in] / [C_out]) + zF ΔΨ. Equilibrium occurs when ΔG = 0, deriving the Nernst Equation: E = (RT / zF) ln([Ion_out] / [Ion_in]).',
        hinglish: 'Charged ions ke transport me chemical gradient aur electrical potential dono combine hokar Electrochemical Potential banate hain. Equilibrium par Nernst Equation apply hoti hai: E = (RT/zF) ln([out]/[in]).',
      },
      mathematicalEquations: [
        {
          name: 'Nernst Equation',
          formula: 'E = (RT / zF) * ln([Ion]_out / [Ion]_in)',
          description: 'Calculates the equilibrium reversal potential across an ion-selective biological membrane.',
        },
        {
          name: 'Goldman-Hodgkin-Katz (GHK) Voltage Equation',
          formula: 'Vm = (RT / F) * ln( (P_K[K+]o + P_Na[Na+]o + P_Cl[Cl-]i) / (P_K[K+]i + P_Na[Na+]i + P_Cl[Cl-]o) )',
          description: 'Determines steady-state resting membrane potential accounting for relative ion permeabilities (P_K, P_Na, P_Cl).',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'Membrane Asymmetry: Outer leaflet is enriched in Phosphatidylcholine and Sphingomyelin; inner leaflet is rich in Phosphatidylethanolamine and Phosphatidylserine. Loss of asymmetry (Phosphatidylserine exposure on outer surface) is an apoptosis signal recognized by Annexin V.',
          hinglish: 'Phosphatidylserine normal cell me inner side rehta hai; jab cell apoptotic hoti hai toh bahar expose hota hai jise Annexin V detect karta hai.',
        },
        {
          en: 'Lipid Droplet Biogenesis: Occurs via oil lens nucleation between the leaflets of the Endoplasmic Reticulum membrane catalyzed by seipin and GPAT enzymes.',
          hinglish: 'Lipid droplets ER membrane ke beech neutral lipids accumulate hone se bud off hote hain.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET Life Sciences',
          pitfall: 'Assuming Ouabain inhibits the Na+/K+ pump from the intracellular face.',
          correction: 'Ouabain and digitalis bind strictly to the EXTRACELLULAR face of the alpha subunit in the E2-P conformation.',
        },
        {
          exam: 'GATE Biotechnology',
          pitfall: 'Confusing Chloride direction in GHK equation numerator vs denominator.',
          correction: 'Because Chloride is an anion (z = -1), its concentrations are inverted ([Cl-]internal in numerator, [Cl-]external in denominator).',
        },
      ],
      scienceDatabases: {
        pdbId: '1SU4',
        pdbTitle: 'Ca2+-ATPase (SERCA1a) in E1 conformation with two bound calcium ions',
        alphaFoldUniProt: 'P05023',
        alphaFoldProtein: 'Sodium/potassium-transporting ATPase subunit alpha-1',
        pubchemCid: 439501,
        pubchemName: 'Ouabain (Cardiac Glycoside Inhibitor)',
        uniprotId: 'P05023',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'Which of the following phospholipids is predominantly localized to the inner (cytoplasmic) leaflet of healthy eukaryotic plasma membranes and triggers phagocytosis when exposed on the outer leaflet?',
          hinglish: 'Healthy eukaryotic cell me kaun sa phospholipid inner leaflet me rehta hai aur outer leaflet pe aane par apoptosis/phagocytosis trigger karta hai?',
        },
        options: [
          'Phosphatidylcholine',
          'Phosphatidylserine',
          'Sphingomyelin',
          'Phosphatidylinositol'
        ],
        correctIndex: 1,
        explanation: {
          en: 'Phosphatidylserine (PS) carries a net negative charge and is restricted to the inner leaflet by ATP-dependent flippases. During apoptosis, scramblases expose PS on the outer surface as an "eat-me" signal for macrophages.',
          hinglish: 'Phosphatidylserine (PS) healthy cell me inner leaflet me rehta hai. Apoptosis me ye bahar aa jata hai aur macrophage phagocytosis trigger karta hai.',
        },
        examSource: 'CSIR-NET Life Sciences Part B',
      },
      {
        question: {
          en: 'If a mammalian neuron has [K+]in = 140 mM and [K+]out = 4 mM at 37°C (where 2.303 RT/F = 61.5 mV), what is the potassium equilibrium potential EK?',
          hinglish: 'Mammalian neuron me [K+]in = 140 mM aur [K+]out = 4 mM hai at 37°C. Potassium equilibrium potential EK kitna hoga?',
        },
        options: [
          '+61.5 mV',
          '-94.9 mV',
          '-70.0 mV',
          '-120.4 mV'
        ],
        correctIndex: 1,
        explanation: {
          en: 'EK = 61.5 * log10(4 / 140) = 61.5 * log10(0.02857) = 61.5 * (-1.544) ≈ -94.9 mV.',
          hinglish: 'Nernst equation formula: EK = 61.5 * log10([K+]out / [K+]in) = 61.5 * log10(4/140) = -94.9 mV.',
        },
        examSource: 'GATE Biotechnology',
      },
    ],
    references: [
      {
        citation: 'Singer S.J. & Nicolson G.L. The Fluid Mosaic Model of the Structure of Cell Membranes. Science 175(4023), 1972.',
        doiOrLink: 'https://doi.org/10.1126/science.175.4023.720',
        type: 'Research Paper',
      },
      {
        citation: 'Lodish H. et al. Molecular Cell Biology. 9th Edition, W. H. Freeman, 2021.',
        type: 'Textbook',
      },
    ],
  },

  // BIOCHEMISTRY
  'enzyme-kinetics-and-inhibition': {
    slug: 'enzyme-kinetics-and-inhibition',
    subjectSlug: 'biochemistry',
    title: {
      en: 'Enzyme Kinetics: Michaelis-Menten Steady-State, Allostery, and Inhibition Dynamics',
      hinglish: 'Enzyme Kinetics: Michaelis-Menten Equation, Lineweaver-Burk, aur Inhibition',
    },
    difficulty: 'Intermediate',
    readTimeMin: 15,
    basicLevel: {
      overview: {
        en: 'Enzymes are biological catalysts that dramatically accelerate biochemical reactions (by factors of 10^6 to 10^17) by lowering the activation energy (ΔG‡) without altering the overall thermodynamic equilibrium (ΔG°).',
        hinglish: 'Enzymes biological catalysts hain jo chemical reactions ki speed millions of times badha dete hain. Ye reaction ki activation energy (ΔG‡) kam karte hain, lekin overall equilibrium (ΔG°) ko change nahi karte.',
      },
      analogy: {
        en: 'Think of activation energy as a steep mountain pass. An enzyme does not move the cities (substrates and products), but carves a low-altitude tunnel through the mountain so travelers cross millions of times faster.',
        hinglish: 'Enzyme ko ek tunnel samajhein: substrate aur product ke beech pahad jaisi barrier (activation energy) hoti hai. Enzyme tunnel bana kar rasta aasan kar deta hai.',
      },
      corePrinciples: [
        {
          en: 'Active site specificity: Formed by tertiary folding, active sites bind substrates via weak non-covalent interactions (hydrogen bonds, ionic bonds, hydrophobic fit).',
          hinglish: 'Active site specificity: Substrate active site me lock-and-key ya induced fit model se bind hota hai.',
        },
        {
          en: 'Substrate Saturation: At low [S], velocity is first-order; at high [S], the enzyme becomes saturated and velocity approaches a constant maximum (Vmax, zero-order).',
          hinglish: 'Low substrate par speed substrate concentration ke proportional hoti hai, high substrate par enzyme saturate hokar Vmax reach karta hai.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Km (Michaelis Constant)',
          en: 'Substrate concentration at which reaction velocity is half of Vmax (Km = [S] at v0 = Vmax / 2). Reflects substrate affinity.',
          hinglish: 'Wo substrate concentration jahan reaction speed Vmax ki aadhi (Vmax/2) hoti hai. Km low matlab affinity high.',
        },
        {
          term: 'kcat (Turnover Number)',
          en: 'The number of substrate molecules converted to product per enzyme active site per unit time (kcat = Vmax / [E]total).',
          hinglish: 'Ek enzyme molecule ek second me kitne substrate molecules ko product me convert karta hai.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'Briggs-Haldane Steady-State Assumption: Assumes the concentration of enzyme-substrate complex [ES] remains constant over the initial measurement period: d[ES]/dt = 0.',
          hinglish: 'Steady-State Assumption: Reaction ke initial stage me [ES] complex banne aur tootne ki speed barabar rehti hai (d[ES]/dt = 0).',
        },
        {
          en: 'Competitive Inhibition: Inhibitor binds exclusively to free enzyme (E) at the active site, competing directly with substrate. Km increases (Km,app = Km * (1 + [I]/Ki)), while Vmax remains unchanged.',
          hinglish: 'Competitive: Inhibitor active site pe bind karta hai. Km badhta hai, Vmax same rehta hai.',
        },
        {
          en: 'Non-Competitive Inhibition: Inhibitor binds equally to free enzyme (E) and enzyme-substrate complex (ES) at an allosteric site. Vmax decreases, while Km remains unchanged.',
          hinglish: 'Non-Competitive: Inhibitor allosteric site pe bind karta hai chahe substrate ho ya na ho. Vmax kam hota hai, Km same rehta hai.',
        },
        {
          en: 'Uncompetitive Inhibition: Inhibitor binds ONLY to the pre-formed enzyme-substrate complex (ES). Both Vmax and Km decrease by the exact same factor alpha.',
          hinglish: 'Uncompetitive: Inhibitor sirf [ES] complex se bind karta hai. Lineweaver-Burk me parallel lines aati hain (dono Km aur Vmax decrease).',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Binding',
          en: 'E + S <-> ES (with forward rate k1 and reverse rate k-1).',
          hinglish: 'Enzyme aur substrate bind karke ES complex banate hain.',
        },
        {
          step: 2,
          title: 'Catalysis',
          en: 'ES -> E + P (with catalytic rate k2 or kcat).',
          hinglish: 'ES complex transition state cross karke product aur free enzyme banata hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Continuous Spectrophotometric Assay: Measures NADH oxidation at 340 nm or p-nitrophenol generation at 405 nm.',
          hinglish: 'Spectrophotometer se product formation ka absorbance vs time slope nikal kar initial velocity v0 calculate karte hain.',
        },
        {
          en: 'Isothermal Titration Calorimetry (ITC): Measures binding enthalpy (ΔH) and dissociation constant (Kd) directly without fluorescent labeling.',
          hinglish: 'ITC se inhibitor binding ki heat release measure karke exact binding affinity nikali jaati hai.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: 'Catalytic Efficiency: Defined by the ratio kcat / Km. The upper theoretical ceiling is dictated by aqueous diffusion limits (~10^8 to 10^9 M^-1 s^-1, "catalytic perfection").',
          hinglish: 'Catalytic efficiency = kcat / Km. Upper diffusion limit 10^8 - 10^9 M^-1 s^-1 hoti hai (jaise Carbonic Anhydrase aur Catalase).',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'Transition State Theory (Eyring equation): The catalytic rate constant relates exponentially to activation free energy: kcat = (kB * T / h) * exp(-ΔG‡ / RT). A reduction of just 5.7 kJ/mol in ΔG‡ yields a 10-fold acceleration in reaction rate at 298 K.',
        hinglish: 'Eyring equation se prove hota hai ki ΔG‡ me thoda sa reduction reaction speed ko exponentially increase kar deta hai.',
      },
      mathematicalEquations: [
        {
          name: 'Michaelis-Menten Equation',
          formula: 'v0 = (Vmax * [S]) / (Km + [S])',
          description: 'Fundamental steady-state hyperbolic rate law for unireactant enzyme systems.',
        },
        {
          name: 'Lineweaver-Burk Double Reciprocal Plot',
          formula: '1 / v0 = (Km / Vmax) * (1 / [S]) + (1 / Vmax)',
          description: 'Linear transformation where y-intercept = 1/Vmax, x-intercept = -1/Km, and slope = Km/Vmax.',
        },
        {
          name: 'Hanes-Woolf Transformation',
          formula: '[S] / v0 = (1 / Vmax) * [S] + (Km / Vmax)',
          description: 'Linear kinetic plot with superior statistical error distribution compared to Lineweaver-Burk.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'Macromolecular Crowding: Living cytoplasm contains 300-400 mg/mL macromolecules. In vivo enzyme kinetics deviate from dilute in vitro cuvettes due to excluded volume effects accelerating association rates.',
          hinglish: 'Living cell ke cytoplasm me 300 mg/mL proteins hote hain jisse crowding hoti hai aur in vivo kinetics dilute cuvette se differ karti hai.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'GAT-B / IIT-JAM',
          pitfall: 'Thinking an uncompetitive inhibitor decreases enzyme affinity because Km decreases.',
          correction: 'A lower apparent Km mathematically represents HIGHER apparent binding affinity because the inhibitor pulls the E + S <=> ES equilibrium to the right (Le Chatelier principle).',
        },
        {
          exam: 'GATE Biotechnology',
          pitfall: 'Failing to identify parallel lines on a Lineweaver-Burk plot as uncompetitive inhibition.',
          correction: 'Parallel lines indicate slope (Km/Vmax) is constant because Km and Vmax are decreased by the identical factor alpha.',
        },
      ],
      scienceDatabases: {
        pdbId: '1AO6',
        pdbTitle: 'Taq DNA Polymerase complexed with DNA template-primer',
        alphaFoldUniProt: 'P00720',
        alphaFoldProtein: 'DNA Polymerase I (Escherichia coli)',
        pubchemCid: 5957,
        pubchemName: 'Adenosine Triphosphate (ATP)',
        uniprotId: 'P00720',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'In a Lineweaver-Burk plot, addition of an unknown inhibitor results in an increased slope, an unchanged y-intercept, and an x-intercept shifted closer to the origin (less negative). What type of inhibition is this?',
          hinglish: 'Lineweaver-Burk plot me inhibitor add karne par y-intercept same rehta hai lekin x-intercept origin ke pass shift ho jata hai (Km badh jata hai). Ye kaun sa inhibition hai?',
        },
        options: [
          'Competitive Inhibition',
          'Non-Competitive Inhibition',
          'Uncompetitive Inhibition',
          'Suicide Inactivation'
        ],
        correctIndex: 0,
        explanation: {
          en: 'Unchanged y-intercept means 1/Vmax is unchanged (Vmax constant). Shifted x-intercept (-1/Km,app) means apparent Km has increased. This is the classical hallmark of Competitive Inhibition.',
          hinglish: 'Y-intercept same matlab Vmax constant hai, x-intercept shift matlab Km badh gaya. Ye Competitive inhibition ka signature hai.',
        },
        examSource: 'GATE Biotechnology',
      },
    ],
    references: [
      {
        citation: 'Cornish-Bowden A. Fundamentals of Enzyme Kinetics. 4th Edition, Wiley-Blackwell, 2012.',
        type: 'Textbook',
      },
    ],
  },

  // GENETICS
  'linkage-mapping-and-three-point-testcross': {
    slug: 'linkage-mapping-and-three-point-testcross',
    subjectSlug: 'genetics',
    title: {
      en: 'Genetic Linkage, Three-Point Testcross, and Chromosome Mapping Mechanics',
      hinglish: 'Gene Linkage, Recombination, aur Three-Point Test Cross Mapping',
    },
    difficulty: 'Advanced',
    readTimeMin: 16,
    basicLevel: {
      overview: {
        en: 'Mendel\'s Law of Independent Assortment applies only when genes are located on different chromosomes or far apart on the same chromosome. When two or more genes reside physically close on the same chromosome, they tend to be inherited together—a phenomenon known as Genetic Linkage.',
        hinglish: 'Mendel ka Independent Assortment law tabhi kaam karta hai jab genes alag chromosomes par hon. Jab do genes ek hi chromosome par paas-paas hote hain toh wo saath inherit hote hain—ise Linkage kehte hain.',
      },
      analogy: {
        en: 'Imagine passengers traveling on the same train car. Unless a severe derailment separates the car, all passengers arrive together at the same station. Linked genes travel together on the chromosome train.',
        hinglish: 'Chromosome ko ek train samjhein: ek hi dabbe me baithe log (linked genes) ek sath safar karte hain, jab tak crossing-over unhe alag na kar de.',
      },
      corePrinciples: [
        {
          en: 'Crossing over in Prophase I of Meiosis: Homologous non-sister chromatids exchange reciprocal segments, producing recombinant non-parental genotypes.',
          hinglish: 'Meiosis ke Pachynema stage me crossing-over hoti hai jisse recombinant progeny banti hai.',
        },
        {
          en: '1 Map Unit (mu) = 1 Centimorgan (cM) = 1% Recombination Frequency.',
          hinglish: '1 centimorgan (cM) map distance ka matlab hota hai 1% recombination frequency.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Syntenic Genes',
          en: 'Genes situated on the same chromosome, regardless of whether they exhibit linkage or independent assortment.',
          hinglish: 'Ek hi chromosome par present saare genes ko syntenic genes kehte hain.',
        },
        {
          term: 'Coefficient of Coincidence (C)',
          en: 'Ratio of observed double crossovers to expected double crossovers: C = Observed DCO / Expected DCO.',
          hinglish: 'Observed double crossovers aur expected double crossovers ka ratio.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'Three-Point Testcross Principle: Crossing a trihybrid heterozygous individual (Aa Bb Cc) with a homozygous recessive tester (aa bb cc) allows the direct visualization of all eight gametic types in the offspring phenotype frequencies.',
          hinglish: 'Trihybrid heterozygote ko homozygous recessive tester se cross karke aathon gamete types ko identify karte hain.',
        },
        {
          en: 'Determining Gene Order: Compare the most frequent class (Parental Types, Non-Crossovers) with the least frequent class (Double Crossovers, DCO). The single gene that is swapped between parental and DCO classes is unambiguously the MIDDLE gene.',
          hinglish: 'Gene order nikalne ka rule: Parental class (sabse zyada) aur DCO class (sabse kam) ko compare karein. Jo single gene flip hota hai, wahi middle gene hota hai.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Identify Parental & DCO Classes',
          en: 'Parental classes possess the highest offspring counts; DCO classes have the two lowest counts.',
          hinglish: 'Highest frequency = Parental, lowest frequency = Double Crossover (DCO).',
        },
        {
          step: 2,
          title: 'Identify Middle Locus',
          en: 'Identify the allele that has swapped partners relative to the parental configuration.',
          hinglish: 'Parental aur DCO me jo allele switch hua hai wo middle gene hai.',
        },
        {
          step: 3,
          title: 'Calculate Region I & Region II Distances',
          en: 'Distance = ((Single Crossovers in Region + DCO) / Total Progeny) * 100 cM.',
          hinglish: 'Har interval ka distance calculate karein including DCO counts.',
        },
        {
          step: 4,
          title: 'Calculate Interference (I)',
          en: 'Interference = 1 - Coefficient of Coincidence = 1 - (Observed DCO / Expected DCO). Positive interference means a crossover in one region suppresses a crossover nearby.',
          hinglish: 'Interference = 1 - C. Positive interference ka matlab ek crossing over doosri ko rok rahi hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Drosophila Melanogaster Genetic Crosses: Classical Morgan and Sturtevant linkage mapping using eye color, wing shape, and body pigmentation markers.',
          hinglish: 'Drosophila me eye color aur wing shape markers use karke chromosome map banaya gaya tha.',
        },
      ],
      stoichiometryAndCofactors: [],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'Recombination is initiated by Spo11-induced double-strand breaks (DSBs) followed by 5\'->3\' resection generating 3\' single-stranded tails. Rad51 and Dmc1 recombinases catalyze strand invasion forming double Holliday junctions (dHJ) resolved by MutLgamma and structure-specific nucleases.',
        hinglish: 'Molecular level par Spo11 protein double strand break banata hai, aur Rad51/Dmc1 Holliday junction banate hain jiska resolution crossing over create karta hai.',
      },
      mathematicalEquations: [
        {
          name: 'Haldane Mapping Function',
          formula: 'w = -0.5 * ln(1 - 2 * RF)',
          description: 'Corrects map distance (w in Morgans) for undetected multiple crossover events over long chromosomal intervals.',
        },
        {
          name: 'Kosambi Mapping Function',
          formula: 'w = 0.25 * ln((1 + 2 * RF) / (1 - 2 * RF))',
          description: 'Incorporates crossover interference into the relationship between recombination frequency and physical map distance.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'Recombination Hotspots: Crossing over is not uniformly distributed across chromosomes. Hotspots are determined by PRDM9 histone methyltransferase binding to specific 13-mer motifs, catalyzing H3K4me3 and H3K36me3 chromatin opening.',
          hinglish: 'Crossing over random nahi hoti; PRDM9 protein specific hotspots par chromatin open karta hai jahan recombination 100 times higher hoti hai.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET / GATE',
          pitfall: 'Forgetting to add DCO numbers when calculating single-crossover map distances.',
          correction: 'Every double crossover event involves a crossover in Region 1 AND Region 2. DCO counts MUST be included in the numerators for both intervals.',
        },
      ],
      scienceDatabases: {
        pdbId: '1TUP',
        pdbTitle: 'Tumor suppressor p53 core domain complexed with DNA',
        alphaFoldUniProt: 'P04637',
        alphaFoldProtein: 'Cellular tumor antigen p53 (Human TP53)',
        pubchemCid: 5862,
        pubchemName: 'D-Glucose',
        uniprotId: 'P04637',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'In a three-point testcross involving genes a, b, and c with total 1000 progeny, Parental count is 800, Single crossover Region I is 100, Region II is 80, and DCO count is 20. Expected DCO is 24. What is the genetic interference (I)?',
          hinglish: '1000 progeny me observed DCO = 20 aur expected DCO = 24 hai. Genetic interference (I) kitna hoga?',
        },
        options: [
          '0.167 (16.7%)',
          '0.833 (83.3%)',
          '0.200 (20.0%)',
          'Zero'
        ],
        correctIndex: 0,
        explanation: {
          en: 'Coefficient of Coincidence C = Observed DCO / Expected DCO = 20 / 24 = 0.833. Interference I = 1 - C = 1 - 0.833 = 0.167 (or 16.7%).',
          hinglish: 'C = 20 / 24 = 0.833. Interference I = 1 - C = 1 - 0.833 = 0.167.',
        },
        examSource: 'CSIR-NET Life Sciences Part C',
      },
    ],
    references: [
      {
        citation: 'Griffiths A.J.F. et al. Introduction to Genetic Analysis. 12th Edition, W. H. Freeman, 2020.',
        type: 'Textbook',
      },
    ],
  },

  'cell-cycle-checkpoints': {
    slug: 'cell-cycle-checkpoints',
    subjectSlug: 'cell-biology',
    title: {
      en: 'Cell Cycle Checkpoints (G1/S, G2/M), p53-Rb Surveillance & Cyclin-CDK Regulation',
      hinglish: 'Cell Cycle Checkpoints (G1/S, G2/M), p53-Rb Axis aur Cyclin-CDK Regulation',
    },
    difficulty: 'Advanced',
    readTimeMin: 18,
    basicLevel: {
      overview: {
        en: 'Eukaryotic cell proliferation is policed by conserved molecular checkpoints at the G1/S restriction point, intra-S replication fork surveillance, G2/M mitotic entry, and the Metaphase-to-Anaphase Spindle Assembly Checkpoint (SAC). Sequential waves of Cyclins bind and activate Cyclin-Dependent Kinases (CDKs), while tumor suppressors Rb and p53 halt division upon DNA damage or metabolic stress.',
        hinglish: 'Eukaryotic cell division ko G1/S restriction point, G2/M entry, aur Spindle Assembly Checkpoint (SAC) strict control karte hain. Cyclins aur CDKs ka rhythmic activation division ko drive karta hai, jabki Rb aur p53 tumor suppressors DNA damage par cell cycle ko rok dete hain.',
      },
      analogy: {
        en: 'Think of the cell cycle as an automated launchpad with locked blast doors: Cyclins act as single-use ignition keys that unlock CDK engines, CKI inhibitors (p21, p16) act as emergency brake clamps, and p53 serves as the chief safety inspector who refuses launch clearance until every chromosomal defect is repaired.',
        hinglish: 'Cell cycle ko ek rocket launch checklist samjhein: Cyclins ignition keys hain jo CDK engines chalati hain, p21/p16 emergency brakes hain, aur p53 safety officer hai jo DNA repair hone tak launch rok deta hai.',
      },
      corePrinciples: [
        {
          en: 'Restriction Point (R-point / G1/S): Mitogenic growth factors activate Cyclin D–CDK4/6, initiating partial phosphorylation of Retinoblastoma (Rb) protein and releasing E2F transcription factors.',
          hinglish: 'G1/S Restriction Point: Growth factors Cyclin D–CDK4/6 ko activate karte hain jo Rb protein ko phosphorylate karke E2F transcription factor ko free kar deta hai.',
        },
        {
          en: 'G2/M Positive Feedback Loop: Mitotic Cyclin B–CDK1 (MPF) is kept inhibited by Wee1 Tyr15 phosphorylation until Cdc25 phosphatase rapidly removes the inhibitory phosphate.',
          hinglish: 'G2/M Switch: Wee1 kinase CDK1 par Tyr15 inhibitory phosphate lagakar use lock rakhta hai, jise Cdc25 phosphatase remove karke rapid mitosis start karta hai.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Cyclin-CDK Holoenzyme',
          en: 'Heterodimer where a periodically synthesized regulatory Cyclin subunit relieves the T-loop steric block of a constitutively expressed CDK catalytic kinase.',
          hinglish: 'Regulatory Cyclin aur catalytic CDK ka active complex jo specific cell cycle phase ke target proteins ko phosphorylate karta hai.',
        },
        {
          term: 'Retinoblastoma (Rb) & E2F Axis',
          en: 'Hypophosphorylated Rb sequesters E2F in G0/early G1; sequential CDK4/6 and CDK2 hyperphosphorylation dissociates Rb, unlocking S-phase genes (Cyclin E, PCNA, Pol alpha).',
          hinglish: 'Unphosphorylated Rb E2F ko bandh kar rakhta hai; hyperphosphorylation ke baad E2F S-phase DNA replication genes start karta hai.',
        },
        {
          term: 'p53–p21 (CIP1/WAF1) Axis',
          en: 'ATM/ATR damage kinases phosphorylate p53 (preventing Mdm2-mediated ubiquitination), driving transcription of p21 to inhibit Cyclin E/A–CDK2 complexes.',
          hinglish: 'DNA damage par ATM/ATR p53 ko stabilize karte hain, jo p21 inhibitor banakar CDK2 ko block karta hai aur G1 arrest karata hai.',
        },
        {
          term: 'APC/C–Cdc20 & Securin',
          en: 'E3 ubiquitin ligase complex silenced by Mad2/MCC until amphitelic kinetochore tension is achieved, then targets Securin and Cyclin B for 26S proteasomal degradation.',
          hinglish: 'Spindle attachment sahi hone par APC/C-Cdc20 Securin ko degrade karke Separase active karta hai aur sister chromatids alag hote hain.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'G1/S Commitment & Irreversibility: Cyclin D–CDK4/6 mono-phosphorylates Rb, permitting low-level E2F expression of Cyclin E. Cyclin E–CDK2 then hyperphosphorylates Rb in a double-negative feedback loop that degrades p27^Kip1 via SCF^Skp2, locking commitment past the Restriction Point.',
          hinglish: 'Cyclin D–CDK4/6 Rb ko partially phosphorylate karta hai, jisse Cyclin E banta hai; Cyclin E–CDK2 Rb ko hyperphosphorylate karke division ko irreversible banata hai.',
        },
        {
          en: 'DNA Damage Signaling (ATM/ATR -> Chk2/Chk1): Double-strand breaks activate ATM->Chk2 while single-stranded RPA-coated gaps activate ATR->Chk1. Both phosphorylate Cdc25 phosphatases (creating 14-3-3 cytoplasmic sequestration sites) and stabilize p53.',
          hinglish: 'DSB se ATM->Chk2 aur ssDNA se ATR->Chk1 activate hote hain; yeh Cdc25 ko inhibit karke aur p53 ko stabilize karke cell cycle rok dete hain.',
        },
        {
          en: 'G2/M MPF Amplification & Mitotic Exit: Full CDK1 activation requires T-loop Thr161 phosphorylation by CAK alongside Cdc25B/C removal of Wee1 (Tyr15) and Myt1 (Thr14) phosphates. Active CDK1 activates more Cdc25 and inhibits Wee1, creating bistable mitotic entry.',
          hinglish: 'CDK1 activation ke liye CAK dwara Thr161 phosphorylation aur Cdc25 dwara Tyr15/Thr14 dephosphorylation zaroori hai.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Mitogenic Entry & Rb Hyperphosphorylation (G1 -> S)',
          en: 'Ras/MAPK signaling induces Cyclin D; CDK4/6 primes Rb and Cyclin E–CDK2 hyperphosphorylates Rb, releasing E2F to transcribe origin firing and dNTP synthesis machinery.',
          hinglish: 'Cyclin D-CDK4/6 aur Cyclin E-CDK2 milkar Rb ko inactivate karte hain jisse E2F S-phase genes chalu karta hai.',
        },
        {
          step: 2,
          title: 'Origin Licensing vs. Origin Firing Switch (S Phase)',
          en: 'Low CDK in G1 permits MCM2-7 helicase loading (ORC/Cdc6/Cdt1); high S-CDK/DDK fires origins once and phosphorylates Cdc6/Geminin to prevent re-replication.',
          hinglish: 'G1 me low CDK origin licensing allow karta hai; S-phase me high CDK origins fire karta hai aur re-replication rokta hai.',
        },
        {
          step: 3,
          title: 'G2/M Bistable MPF Activation (Cdc25 vs Wee1)',
          en: 'Plk1 and CDK1 phosphorylate Wee1 for degradation while activating Cdc25C, flipping CDK1–Cyclin B into all-or-none mitotic chromosome condensation and NEBD.',
          hinglish: 'Cdc25 activation aur Wee1 inhibition se MPF (Cyclin B–CDK1) turant active hokar mitosis shuru karwata hai.',
        },
        {
          step: 4,
          title: 'Spindle Assembly Checkpoint & Anaphase Onset (APC/C)',
          en: 'Unattached kinetochores assemble the Mitotic Checkpoint Complex (Mad2–BubR1–Bub3–Cdc20). Bi-oriented tension silences MCC, freeing APC/C–Cdc20 to polyubiquitinate Securin and Cyclin B.',
          hinglish: 'Sabhi chromosomes ke spindle par bi-orient attach hote hi APC/C-Cdc20 Securin aur Cyclin B ko degrade karke Anaphase start karta hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Propidium Iodide (PI) Flow Cytometry (FACS) & BrdU/EdU Pulse Labeling: Quantifies 2N (G0/G1), intermediate S-phase, and 4N (G2/M) DNA content populations to pinpoint checkpoint arrest.',
          hinglish: 'PI Flow Cytometry (FACS) se 2N (G1), S-phase, aur 4N (G2/M) cell percentages measure karke checkpoint arrest detect kiya jaata hai.',
        },
        {
          en: 'Phospho-Histone H3 (Ser10) & Phospho-CDK1 (Tyr15) Immunoblotting: Distinguishes G2 arrest (high phospho-Tyr15, low p-H3) from Mitotic SAC arrest (low Tyr15, high p-H3).',
          hinglish: 'Phospho-Tyr15 CDK1 aur Phospho-Histone H3 blots se G2 arrest aur Mitotic arrest ko clearly distinguish kiya jaata hai.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: 'ATP–Mg2+ gamma-phosphate transfer on Ser/Thr–Pro minimal consensus motifs by Cyclin–CDK active sites; Ink4 family inhibitors (p15, p16, p18, p19) selectively bind monomeric CDK4/6, whereas Cip/Kip inhibitors (p21, p27, p57) inhibit Cyclin E/A/B–CDK complexes.',
          hinglish: 'CDKs Ser/Thr-Pro sites ko ATP-Mg2+ se phosphorylate karte hain; INK4 inhibitors sirf CDK4/6 par kaam karte hain jabki CIP/KIP (p21, p27) broadly CDK1/2 ko roktein hain.',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'Mitotic entry behaves as an irreversible bistable toggle switch driven by double-negative feedback (CDK1 inhibits Wee1) and positive feedback (CDK1 activates Cdc25), governed by Hill-like ultrasensitivity (multisite phosphorylation thresholds). Once Cyclin B surpasses the activation threshold, active MPF locks in until APC/C–Cdc20 resets Cyclin B below the lower inactivation threshold (hysteresis).',
        hinglish: 'G2/M transition ek bistable switch ki tarah kaam karta hai jahan positive (Cdc25) aur double-negative (Wee1) feedback loops hysteresis generate karte hain, taaki cell beech me wapas G2 me slip na ho.',
      },
      mathematicalEquations: [
        {
          name: 'Cdc25–Wee1 Steady-State CDK1 Fractional Activation',
          formula: 'f_CDK1 = (k_act * Cdc25) / (k_act * Cdc25 + k_inh * Wee1)',
          description: 'Models fractional active CDK1–Cyclin B as a competition between activating Cdc25 phosphatase and inhibitory Wee1 kinase.',
        },
        {
          name: 'Mitotic Cyclin B Accumulation & APC/C Degradation ODE',
          formula: 'd[CycB]/dt = k_syn - k_deg * [APC/C^Cdc20] * [CycB]',
          description: 'Describes mitotic cyclin mass-balance driving oscillation between interphase synthesis and APC/C-mediated mitotic exit.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'CDK4/6 Targeted Therapy (Palbociclib / Ribociclib): Selective ATP-competitive CDK4/6 inhibitors restore G1 arrest in ER+ breast cancers harboring intact RB1, whereas RB1 loss confers intrinsic drug resistance.',
          hinglish: 'Palbociclib jaise CDK4/6 inhibitors Rb-positive cancers me G1 arrest induce karte hain, lekin agar Rb gene mutated/deleted ho to dawai asar nahi karti.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET Life Sciences Part C',
          pitfall: 'Assuming Wee1 phosphorylates Thr161 to activate CDK1, or that p53 directly phosphorylates CDKs.',
          correction: 'CAK (CDK7–Cyclin H) phosphorylates activating Thr161; Wee1/Myt1 phosphorylate inhibitory Tyr15/Thr14. p53 is a transcription factor that induces p21 (CDKN1A), which inhibits CDK2.',
        },
        {
          exam: 'GATE Biotechnology',
          pitfall: 'Confusing Cohesin cleavage timing with Cyclin B synthesis at the Spindle Assembly Checkpoint.',
          correction: 'APC/C–Cdc20 degrades Securin to unleash Separase (cleaving Scc1/Rad21 Cohesin) AND degrades Cyclin B to drive mitotic exit only after Mad2-MCC inhibition is satisfied.',
        },
      ],
      scienceDatabases: {
        pdbId: '1FIN',
        pdbTitle: 'Human Cyclin A–CDK2 complex structure revealing T-loop activation',
        alphaFoldUniProt: 'P04637',
        alphaFoldProtein: 'Cellular tumor antigen p53 (TP53)',
        pubchemCid: 5330286,
        pubchemName: 'Palbociclib (Selective CDK4/6 Inhibitor)',
        uniprotId: 'P06493',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'In mammalian cells sustaining double-strand DNA breaks during G2 phase, failure of which enzymatic step directly prevents CDK1 (MPF) Tyr15 dephosphorylation and mitotic entry?',
          hinglish: 'G2 phase DNA damage par kaun sa checkpoint step Cdc25 phosphatase ko inhibit karke CDK1 Tyr15 dephosphorylation aur mitosis ko rokta hai?',
        },
        options: [
          'ATM/Chk2 phosphorylation of Cdc25C promoting 14-3-3 sequestration',
          'CAK (CDK7-Cyclin H) phosphorylation of CDK1 Thr161',
          'SCF-mediated ubiquitination of Retinoblastoma (Rb) protein',
          'Activation of Separase prior to Anaphase onset',
        ],
        correctIndex: 0,
        explanation: {
          en: 'Double-strand breaks activate ATM -> Chk2, which phosphorylates Cdc25C on Ser216, creating a 14-3-3 binding site that exports/sequesters Cdc25C in the cytoplasm. Inhibitory Tyr15 phosphorylation by Wee1 persists, arresting cells in G2.',
          hinglish: 'DNA damage ATM->Chk2 ko activate karta hai jo Cdc25C ko phosphorylate karke 14-3-3 protein se bind karwa deta hai; isse CDK1 par inhibitory Tyr15 phosphate bana rehta hai aur cell G2 me arrest rehti hai.',
        },
        examSource: 'CSIR-NET Life Sciences Part C',
      },
      {
        question: {
          en: 'A cancer cell line acquires a homozygous loss-of-function mutation in RB1. How will its cell cycle respond to treatment with a selective CDK4/6 inhibitor such as Palbociclib?',
          hinglish: 'Agar kisi tumor cell line me RB1 gene completely lost ho jaye, toh CDK4/6 inhibitor (Palbociclib) dene par kya hoga?',
        },
        options: [
          'The cells become resistant and continue proliferating past the G1/S transition',
          'The cells undergo immediate irreversible arrest at the G1 Restriction Point',
          'APC/C–Cdc20 immediately degrades p53 in M phase',
          'Wee1 hyperactivity permanently locks cells in G2/M',
        ],
        correctIndex: 0,
        explanation: {
          en: 'Cyclin D–CDK4/6 acts immediately upstream to relieve Rb-mediated repression of E2F. If functional Rb protein is absent, E2F remains constitutively free, rendering cells insensitive to CDK4/6 inhibition.',
          hinglish: 'CDK4/6 ka main target Rb protein hai. Agar Rb missing hai toh E2F hamesha active rehta hai aur cells Palbociclib ke bawajood S-phase me enter karti rehti hain.',
        },
        examSource: 'GATE Biotechnology',
      },
    ],
    references: [
      {
        citation: 'Alberts B. et al. Molecular Biology of the Cell. 7th Edition, Chapter 17: The Cell Cycle. W. W. Norton & Company, 2022.',
        type: 'Textbook',
      },
      {
        citation: 'Morgan D.O. The Cell Cycle: Principles of Control. New Science Press / Oxford University Press, 2007.',
        type: 'Textbook',
      },
    ],
  },

  'solute-transport-and-channels': {
    slug: 'solute-transport-and-channels',
    subjectSlug: 'cell-biology',
    title: {
      en: 'Passive Diffusion, Ion Channels, P-Type ATPases & ABC Transporters',
      hinglish: 'Passive Diffusion, Ion Channels, Na+/K+ ATPase aur ABC Transporters',
    },
    difficulty: 'Intermediate',
    readTimeMin: 14,
    basicLevel: {
      overview: {
        en: 'Because the hydrophobic core of phospholipid bilayers blocks polar ions and macromolecules, cells employ specialized transmembrane carriers, gated ion channels, P-type/V-type/F-type ATP-driven pumps, and ATP-Binding Cassette (ABC) transporters to regulate intracellular osmolarity, resting membrane potential, and nutrient uptake.',
        hinglish: 'Hydrophobic lipid bilayer polar ions ko directly pass nahi hone deti; isliye cell channels, carriers, aur ATP pumps (jaise Na+/K+ ATPase aur ABC transporters) use karta hai.',
      },
      analogy: {
        en: 'Ion channels are selective turnstiles that spin rapidly once unlocked, carrier proteins are revolving doors that bind one passenger at a time, and ATPases are powered escalators pumping cargo uphill against concentration gradients.',
        hinglish: 'Ion channels khule darwaze ki tarah fast flow allow karte hain, carriers revolving door hain, aur ATP pumps energy kharch karke molecules ko gradient ke against move karte hain.',
      },
      corePrinciples: [
        {
          en: 'Passive vs Active Thermodynamics: Passive transport moves down the electrochemical gradient (ΔG < 0), whereas active transport couples uphill movement to ATP hydrolysis or ion co-transport.',
          hinglish: 'Passive transport downhill electrochemical gradient follow karta hai (bina ATP), jabki active transport uphill movement ke liye ATP ya ion gradient use karta hai.',
        },
        {
          en: 'Na+/K+ ATPase Electrogenic Stoichiometry: Hydrolysis of 1 ATP pumps 3 Na+ ions out and 2 K+ ions in via an E1–E2 conformational cycle phosphorylated at a conserved Aspartate residue.',
          hinglish: 'Har 1 ATP par Na+/K+ ATPase 3 Na+ bahar aur 2 K+ andar bhejta hai, jisse negative resting membrane potential aur osmotic balance maintain rehta hai.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Selectivity Filter (TVGYG Motif)',
          en: 'Backbone carbonyl oxygens in KcsA/Kv K+ channels precisely mimic the hydration shell of dehydrated K+ (1.33 Å), sterically rejecting smaller Na+ ions.',
          hinglish: 'K+ channel ka TVGYG filter K+ ke hydration shell ko mimic karta hai aur chhote Na+ ion ko energetical barrier se reject kar deta hai.',
        },
        {
          term: 'Symporter vs Antiporter',
          en: 'Secondary active cotransporters: symporters (SGLT1 Na+/glucose) move solutes in the same direction; antiporters (NCX Na+/Ca2+) move solutes in opposite directions.',
          hinglish: 'Symporter dono solutes ek direction me aur antiporter opposite directions me move karte hain.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'E1–E2 Phosphoenzyme Cycle of P-type Pumps: Intracellular 3 Na+ binding triggers γ-phosphate transfer from ATP onto Asp369 (E1-P state); conformational transition to E2-P releases 3 Na+ extracellularly, binds 2 K+, and triggers dephosphorylation back to E1.',
          hinglish: 'E1 state me 3 Na+ bind hote hain aur ATP Asp residue ko phosphorylate karta hai; E2-P state me Na+ bahar aur 2 K+ andar aate hain.',
        },
        {
          en: 'ABC Transporter Alternating Access (MDR1 / CFTR): Two cytosolic nucleotide-binding domains (NBDs) dimerize upon ATP binding to flip transmembrane domains from inward-facing to outward-facing conformations, expelling xenobiotics.',
          hinglish: 'ABC transporters me ATP binding se dono NBD domains judte hain aur substrate ko cell ke bahar pump kar dete hain.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'High-Affinity Cytosolic Ion Binding (E1 State)',
          en: 'Pump exposes 3 high-affinity Na+ sites toward cytoplasm and undergoes autophosphorylation.',
          hinglish: 'E1 state cytoplasm ki taraf 3 Na+ bind karke phosphorylated hoti hai.',
        },
        {
          step: 2,
          title: 'E1-P -> E2-P Occluded Flip & Cardiac Glycoside Target',
          en: 'Conformational inversion exposes Na+ outside with low affinity; Ouabain selectively locks the E2-P extracellular state.',
          hinglish: 'Conformational change se Na+ bahar release hota hai; Ouabain drug E2-P state ko block karti hai.',
        },
        {
          step: 3,
          title: '2 K+ Binding & Aspartate Dephosphorylation',
          en: 'Extracellular K+ binding stimulates dephosphorylation, returning the transporter to E1 and releasing K+ inside.',
          hinglish: 'Bahar se 2 K+ bind hote hi phosphate group hat jaata hai aur K+ cell ke andar aa jata hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Whole-Cell & Inside-Out Patch-Clamp Electrophysiology: Resolves picoampere single-channel opening kinetics and voltage gating curves.',
          hinglish: 'Patch-clamp technique se single ion channel ki pA current aur opening kinetics record ki jaati hai.',
        },
        {
          en: 'Calcein-AM / Rhodamine-123 Efflux Assays: Quantifies P-glycoprotein (ABCB1) multidrug resistance transporter activity in tumor cells.',
          hinglish: 'Rhodamine-123 efflux assay se cancer cells me P-glycoprotein (MDR1) activity check karte hain.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: '3 Na+ (out) : 2 K+ (in) : 1 ATP hydrolyzed (inhibited by Ouabain and Vanadate, an analog of the pentacovalent phosphate transition state).',
          hinglish: 'Stoichiometry: 3 Na+ bahar, 2 K+ andar per 1 ATP; Ouabain aur Vanadate is pump ko inhibit karte hain.',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'For a charged solute carrying valence z, the net electrochemical free energy change is ΔG = RT ln([C]_in/[C]_out) + zF·Vm. Carrier-mediated transport follows saturable Michaelis-Menten hyperbolas (Vmax, Kt), whereas open ion channels conduct near diffusion-limited rates (~10^7–10^8 ions/s).',
        hinglish: 'Charged ions ke liye electrochemical gradient dono concentration aur membrane voltage (Vm) par depend karta hai: ΔG = RT ln([C]_in/[C]_out) + zF·Vm.',
      },
      mathematicalEquations: [
        {
          name: 'Fick Passive Membrane Flux',
          formula: 'J = -P * ([C]_in - [C]_out)',
          description: 'Relates net passive permeability coefficient (P) and transmembrane concentration difference to solute flux density J.',
        },
        {
          name: 'Nernst Equilibrium Potential',
          formula: 'E = (RT / zF) * ln([Ion]_out / [Ion]_in)',
          description: 'Computes the reversal potential where electrical drift balances chemical diffusion.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'CFTR Channelopathies & Corrector/Potentiator Drugs: Cystic fibrosis ΔF508 misfolding impairs ER export; Trikafta combines folding correctors with Ivacaftor to restore Cl- conductance.',
          hinglish: 'Cystic Fibrosis me CFTR (ABCC7) chloride channel mutation se mucus thick ho jaata hai; correctors protein folding thik karte hain.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET Life Sciences',
          pitfall: 'Claiming smaller Na+ ions diffuse faster through KcsA channels than larger K+ ions.',
          correction: 'Hydrated Na+ binds its water shell tightly; the KcsA carbonyl cage exactly matches dehydrated K+ geometry, making Na+ permeation energetically unfavorable by ~10^4-fold.',
        },
      ],
      scienceDatabases: {
        pdbId: '1BL8',
        pdbTitle: 'Potassium channel (KcsA) tetrameric selectivity filter structure',
        alphaFoldUniProt: 'P05023',
        alphaFoldProtein: 'Sodium/potassium-transporting ATPase subunit alpha-1 (ATP1A1)',
        pubchemCid: 439501,
        pubchemName: 'Ouabain (Specific Na+/K+ ATPase Inhibitor)',
        uniprotId: 'P05023',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'Why does the KcsA potassium channel conduct K+ (ionic radius 1.33 Å) over 1,000-fold better than the smaller Na+ ion (ionic radius 0.95 Å)?',
          hinglish: 'KcsA K+ channel chhote Na+ ion ke comparison me bade K+ ion ko 1,000x faster kyun pass karta hai?',
        },
        options: [
          'The selectivity filter carbonyl oxygens replace K+ hydration waters with near-zero energetic cost, whereas smaller Na+ cannot coordinate all four oxygens simultaneously',
          'Na+ is actively pumped outward by the selectivity filter using ATP hydrolysis',
          'KcsA carries a positively charged arginine ring inside the pore that repels Na+ but attracts K+',
          'Na+ forms covalent bonds with the TVGYG backbone',
        ],
        correctIndex: 0,
        explanation: {
          en: 'Both ions must shed their hydration shells to enter the narrow TVGYG pore. Only K+ precisely matches the spacing of backbone carbonyl oxygens, stabilizing the dehydrated ion.',
          hinglish: 'Pore me enter karne ke liye dehydration energy lagti hai, jise K+ channel ke carbonyl oxygens sirf K+ ke liye compensate kar paate hain.',
        },
        examSource: 'GATE Life Sciences / CSIR-NET',
      },
    ],
    references: [
      {
        citation: 'Lodish H. et al. Molecular Cell Biology. 9th Edition, Chapter 11: Transmembrane Transport of Ions and Small Molecules, 2021.',
        type: 'Textbook',
      },
    ],
  },

  'er-protein-translocation': {
    slug: 'er-protein-translocation',
    subjectSlug: 'cell-biology',
    title: {
      en: 'Co-Translational ER Translocation, SRP Targeting & N-Linked Glycosylation',
      hinglish: 'Co-translational ER Translocation, SRP Cycle aur N-Linked Glycosylation',
    },
    difficulty: 'Intermediate',
    readTimeMin: 15,
    basicLevel: {
      overview: {
        en: 'Secretory, lysosomal, and integral plasma-membrane proteins enter the endomembrane system via the Rough Endoplasmic Reticulum. An N-terminal hydrophobic signal sequence emerges from the translating ribosome, recruits the Signal Recognition Particle (SRP), pauses elongation, and docks at the Sec61 translocon pore.',
        hinglish: 'Secretory aur membrane proteins Rough ER me Sec61 translocon ke through enter karte hain. SRP nascent peptide ke hydrophobic signal ko pehchan kar ribosome ko ER membrane par dock karwata hai.',
      },
      analogy: {
        en: 'Think of SRP as an air-traffic tug that attaches to a ribosome emerging from the hangar, temporarily holds its engines on standby, guides it onto the Sec61 runway gate, and unlocks translocation via dual GTP hydrolysis.',
        hinglish: 'SRP ek guide crane hai jo signal peptide dekhkar translation ko thoda hold karta hai, ribosome ko Sec61 pore par fit karta hai aur GTP hydrolysis se release ho jaata hai.',
      },
      corePrinciples: [
        {
          en: 'Co-Translational GTP Switch: Both SRP54 and the SRP Receptor (SRα/SRβ) are GTPases whose mutual GTP-bound dimerization hands off the nascent chain to Sec61αβγ; reciprocal GAP-like activation hydrolyzes GTP to release SRP.',
          hinglish: 'SRP aur SRP Receptor dono GTP-bound state me judte hain aur GTP hydrolysis hote hi SRP release ho jaata hai.',
        },
        {
          en: 'Quality Control & ERAD: Dolichol-linked Glc3Man9GlcNAc2 N-glycans undergo Calnexin/Calreticulin lectin-chaperone folding cycles; persistently misfolded proteins undergo retrograde export for ubiquitin-proteasome ERAD.',
          hinglish: 'N-linked glycosylation aur Calnexin/Calreticulin chaperone folding quality check karte hain; kharab folded proteins ERAD se destroy kiye jaate hain.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Signal Recognition Particle (SRP)',
          en: 'Ribonucleoprotein complex (7SL RNA + 6 polypeptides including SRP54) recognizing N-terminal 8–12 hydrophobic core signal peptides.',
          hinglish: '7SL RNA aur 6 proteins ka complex jo N-terminal signal sequence ko recognize karta hai.',
        },
        {
          term: 'Sec61 Translocon & Stop-Transfer Anchor',
          en: 'Protein-conducting heterotrimeric channel whose lateral gate partitions ~20-aa hydrophobic transmembrane α-helices directly into the lipid bilayer.',
          hinglish: 'ER membrane ka channel jiska lateral gate hydrophobic transmembrane helices ko bilayer me slide kar deta hai.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'N-Linked Oligosaccharyltransferase (OST): Transfers pre-assembled 14-sugar block (Glc3Man9GlcNAc2) en bloc from Dolichol-pyrophosphate onto the side-chain amide of Asparagine inside Asn-X-Ser/Thr motifs (X != Pro) in the ER lumen.',
          hinglish: 'ER lumen me OST enzyme Dolichol-PP se 14-sugar tree (Glc3Man9GlcNAc2) ko Asn-X-Ser/Thr ke Asn par transfer karta hai.',
        },
        {
          en: 'ER Retention & Retrieval (KDEL Receptor): Escaped ER-resident chaperones (BiP, PDI) carrying C-terminal KDEL sequences bind acidic pH-sensitive KDEL receptors in cis-Golgi and return via COPI vesicles.',
          hinglish: 'Agar BiP/PDI Golgi me chale jayein toh cis-Golgi ke acidic pH par KDEL receptor unhe pakad kar COPI vesicles se ER me wapas bhej deta hai.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Signal Recognition & Translational Pause',
          en: 'SRP54 M-domain binds the emerging hydrophobic signal peptide while Alu domain blocks elongation factor binding.',
          hinglish: 'SRP54 signal peptide se bind hokar translation elongation ko pause karta hai.',
        },
        {
          step: 2,
          title: 'Sec61 Docking & Reciprocal GTP Hydrolysis',
          en: 'SRP-GTP binds SR-GTP on the ER; ribosome-nascent complex transfers onto Sec61, triggering GTP hydrolysis and SRP recycling.',
          hinglish: 'GTP-bound SRP aur SR dock hokar polypeptide ko Sec61 pore me push karte hain aur GTP hydrolyze hota hai.',
        },
        {
          step: 3,
          title: 'Signal Peptidase Cleavage & Glycosylation',
          en: 'Luminal signal peptidase cleaves the N-terminal signal sequence (unless uncleaved internal signal-anchor), and OST attaches Glc3Man9GlcNAc2.',
          hinglish: 'Signal peptidase N-terminal tag cut karta hai aur OST enzyme glycosylation add karta hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Endoglycosidase H (Endo H) Sensitivity Assay: High-mannose ER glycans remain Endo H-sensitive, whereas Golgi-processed complex glycans acquire Endo H resistance—tracking ER-to-Golgi transit.',
          hinglish: 'Endo H digestion assay se pata chalta hai ki protein abhi ER/cis-Golgi me hai ya medial-Golgi pass kar chuka hai.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: 'Dolichol-PP carrier requires Mn2+ cofactor for OST transfer; Tunicamycin inhibits GlcNAc-1-P transferase blocking the first step of Dolichol precursor synthesis.',
          hinglish: 'Tunicamycin N-linked glycosylation ke pehle Dolichol-PP step ko block karke Unfolded Protein Response (UPR) trigger karta hai.',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'Hydrophobic transmembrane helices partition laterally through the Sec61 lateral gate based on biological hydrophobicity free energy (ΔG_app) scaled by positive-inside flanking Lys/Arg topology charges.',
        hinglish: 'Sec61 lateral gate ke across helix insertion hydrophobicity (ΔG_app) aur cytosolic positive-inside rule (Lys/Arg) se determine hota hai.',
      },
      mathematicalEquations: [
        {
          name: 'Translocon Membrane Insertion Apparent Free Energy',
          formula: 'ΔG_app = ΔG_lip + ΔG_sec',
          description: 'Sum of favorable lipid solvation energy of hydrophobic residues and Sec61 lateral-gate conformational cost.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'Unfolded Protein Response (UPR Sensors: IRE1α, PERK, ATF6): Accumulation of misfolded ER proteins titrates BiP away from luminal sensors, attenuating global translation via eIF2α phosphorylation while inducing chaperone transcription.',
          hinglish: 'ER stress par BiP misfolded proteins par chipak jaata hai, jisse IRE1, PERK aur ATF6 activate hokar folding capacity badhate hain.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET / GATE',
          pitfall: 'Stating that O-linked glycosylation begins in the ER on Dolichol-PP.',
          correction: 'N-linked glycosylation happens co-translationally in the ER via Dolichol-PP (blocked by Tunicamycin); O-linked glycosylation occurs post-translationally in the Golgi on Ser/Thr OH groups.',
        },
      ],
      scienceDatabases: {
        pdbId: '1RHZ',
        pdbTitle: 'SecYEβ protein-conducting channel (bacterial homolog of Sec61)',
        alphaFoldUniProt: 'P61619',
        alphaFoldProtein: 'Protein transport protein Sec61 subunit alpha',
        pubchemCid: 11104835,
        pubchemName: 'Tunicamycin (Inhibitor of Dolichol-PP N-Glycosylation)',
        uniprotId: 'P61619',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'In an in vitro pancreatic microsome translation assay, adding Tunicamycin specifically blocks which step?',
          hinglish: 'In vitro translation assay me Tunicamycin add karne par kaun sa process block ho jaata hai?',
        },
        options: [
          'En bloc transfer of Glc3Man9GlcNAc2 onto Asn-X-Ser/Thr by blocking Dolichol-PP assembly',
          'Cleavage of the N-terminal hydrophobic signal peptide by Signal Peptidase',
          'Binding of SRP54 to the nascent peptide emerging from the 60S exit tunnel',
          'COPII vesicle budding mediated by Sar1-GTP',
        ],
        correctIndex: 0,
        explanation: {
          en: 'Tunicamycin inhibits GlcNAc phosphotransferase (DPAGT1), halting synthesis of Dolichol-PP-Glc3Man9GlcNAc2 and thereby preventing N-linked glycosylation in the ER lumen.',
          hinglish: 'Tunicamycin Dolichol-PP par sugar precursor banne ka pehla step rok deta hai, jisse N-linked glycosylation band ho jaati hai.',
        },
        examSource: 'CSIR-NET Life Sciences',
      },
    ],
    references: [
      {
        citation: 'Alberts B. et al. Molecular Biology of the Cell. 7th Edition, Chapter 12: Intracellular Compartments and Protein Sorting, 2022.',
        type: 'Textbook',
      },
    ],
  },

  'gpcr-signaling-mechanisms': {
    slug: 'gpcr-signaling-mechanisms',
    subjectSlug: 'cell-biology',
    title: {
      en: 'GPCR Signal Transduction, Gαs/Gαi/Gαq Switches, cAMP & IP3/DAG Cascades',
      hinglish: 'GPCR Signaling, G-Protein Molecular Switches, cAMP aur IP3/DAG Cascades',
    },
    difficulty: 'Advanced',
    readTimeMin: 16,
    basicLevel: {
      overview: {
        en: 'G-Protein-Coupled Receptors (GPCRs) form the largest superfamily of 7-transmembrane cell-surface sensors in humans (~800 genes). Ligand binding converts the receptor into a Guanine Nucleotide Exchange Factor (GEF) for heterotrimeric Gαβγ proteins, triggering rapid enzymatic amplification through cAMP/PKA or IP3/DAG/Ca2+ second messenger cascades.',
        hinglish: '7-transmembrane GPCRs extracellular hormone ya neurotransmitter bind karke heterotrimeric G-protein (Gαβγ) ko GDP se GTP me exchange karwate hain, jisse cAMP aur IP3/DAG pathways activate hote hain.',
      },
      analogy: {
        en: 'Think of a GPCR as a doorbell button whose press swaps an expired battery (GDP) for a charged battery (GTP) inside a relay switch (Gα), letting a single hormone molecule ignite millions of downstream kinase phosphorylations.',
        hinglish: 'GPCR ek molecular relay switch hai jo ligand bind karte hi Gα se purani GDP nikal kar active GTP daalta hai, jisse ek signal millions of molecules me amplify ho jaata hai.',
      },
      corePrinciples: [
        {
          en: 'Gα Subunit Specificity: Gαs stimulates Adenylyl Cyclase (+cAMP), Gαi inhibits Adenylyl Cyclase (-cAMP), and Gαq activates Phospholipase C-β (PLCβ) to cleave PIP2 into IP3 and DAG.',
          hinglish: 'Gαs cAMP badhata hai, Gαi cAMP ghatata hai, aur Gαq PLC-beta ko chala kar IP3 aur DAG banata hai.',
        },
        {
          en: 'Desensitization & Adaptation: Sustained stimulation recruits GRK kinases to phosphorylate the GPCR C-terminal tail, inviting β-Arrestin binding to sterically block G-protein coupling and trigger Clathrin endocytosis.',
          hinglish: 'Continuous signaling par GRK receptor ko phosphorylate karta hai aur Arrestin bind hokar receptor ko desensitize aur internalize kar deta hai.',
        },
      ],
      basicVocabulary: [
        {
          term: 'Adenylyl Cyclase & PKA',
          en: 'Membrane enzyme converting ATP into 3\',5\'-cyclic AMP; four cAMP molecules bind two regulatory subunits of Protein Kinase A to release active catalytic monomers.',
          hinglish: 'Adenylyl cyclase ATP ko cAMP me convert karta hai; 4 cAMP bind hone par PKA ke catalytic subunits free hokar target proteins phosphorylate karte hain.',
        },
        {
          term: 'IP3 & Diacylglycerol (DAG)',
          en: 'Hydrolysis products of membrane PIP2; water-soluble IP3 opens ER IP3R Ca2+ channels while membrane-bound DAG + Ca2+ activate Protein Kinase C (PKC).',
          hinglish: 'IP3 ER se Ca2+ release karta hai jabki membrane-bound DAG aur Ca2+ milkar PKC kinase ko active karte hain.',
        },
      ],
    },
    intermediateLevel: {
      biochemicalMechanism: [
        {
          en: 'Cholera vs. Pertussis Toxin Molecular Actions: Cholera toxin ADP-ribosylates Arg201 of Gαs, locking GTPase OFF so cAMP stays persistently elevated; Pertussis toxin ADP-ribosylates Cys352 of Gαi, preventing GPCR GEF coupling so Gαi stays locked GDP-bound.',
          hinglish: 'Cholera toxin Gαs ko hamesha ON rakhta hai (high cAMP), jabki Pertussis toxin Gαi ko GDP state me OFF lock kar deta hai.',
        },
        {
          en: 'RGS GTPase-Activating Proteins: Regulator of G-protein Signaling (RGS) proteins accelerate intrinsic Gα GTP hydrolysis by >100-fold, ensuring millisecond turn-off kinetics.',
          hinglish: 'RGS proteins Gα ki GTPase speed ko badha kar signal ko quickly off karne me madad karte hain.',
        },
      ],
      reactionSteps: [
        {
          step: 1,
          title: 'Agonist Binding & TM6 Outward Shift (GEF Action)',
          en: 'Ligand stabilizes active GPCR conformation, opening the intracellular cavity to eject GDP from Gα.',
          hinglish: 'Ligand binding se receptor ki TM6 helix shift hoti hai aur Gα se GDP release ho jaata hai.',
        },
        {
          step: 2,
          title: 'GTP Loading & Heterotrimer Dissociation',
          en: 'High cytosolic [GTP] binds Gα, altering Switch I/II regions to dissociate Gα-GTP from the Gβγ dimer.',
          hinglish: 'GTP bind hote hi Gα-GTP aur Gβγ alag hokar apne downstream effectors par kaam karte hain.',
        },
        {
          step: 3,
          title: 'Second Messenger Amplification & Hydrolysis Reset',
          en: 'PKA/PKC/Ca2+-Calmodulin trigger cellular responses until RGS-assisted GTP hydrolysis restores inactive Gα-GDP·Gβγ.',
          hinglish: 'cAMP/IP3 signal amplify karne ke baad GTP hydrolysis se Gα-GDP wapas Gβγ se jud jaata hai.',
        },
      ],
      laboratoryTechniques: [
        {
          en: 'Fura-2 / Fluo-4 Ratiometric Calcium Imaging: Visualizes IP3-triggered cytosolic Ca2+ oscillations in live single cells following Gαq agonist stimulation.',
          hinglish: 'Fura-2 fluorescence dye se Gαq signaling ke baad cell me Ca2+ waves live measure ki jaati hain.',
        },
      ],
      stoichiometryAndCofactors: [
        {
          en: 'PKA activation requires binding of 4 cAMP molecules to the R2C2 holoenzyme (2 per regulatory subunit) to liberate 2 active C subunits; Mg2+ is essential for both Gα GTP binding/hydrolysis and adenylyl cyclase catalysis.',
          hinglish: 'R2C2 inactive PKA par 4 cAMP molecules lagne se 2 active catalytic subunits release hote hain.',
        },
      ],
    },
    advancedLevel: {
      biophysicalThermodynamics: {
        en: 'Receptor occupancy (θ) follows hyperbolic equilibrium saturation θ = [L]/(Kd + [L]), yet downstream cascades achieve massive sensitivity amplification (EC50 << Kd) because sparse active GPCRs serially activate dozens of Gα subunits and enzymes before GRK-Arrestin quenching.',
        hinglish: 'Signal amplification ke kaaran kam receptor occupancy (EC50 << Kd) par bhi full cellular response mil sakta hai kyunki ek active GPCR kai G-proteins ko serial activate karta hai.',
      },
      mathematicalEquations: [
        {
          name: 'Hill–Langmuir Fractional Receptor Occupancy',
          formula: 'θ = [L] / (Kd + [L])',
          description: 'Computes fraction of GPCR binding sites occupied at agonist concentration [L] and dissociation constant Kd.',
        },
      ],
      modernInVivoRealities: [
        {
          en: 'Biased Agonism (G-Protein vs. β-Arrestin): Modern GPCR pharmacology designs ligands stabilizing selective TM7/helix-8 states that favor analgesic Gα signaling while avoiding β-Arrestin-mediated tolerance.',
          hinglish: 'Biased agonists aise design kiye jaate hain ki woh sirf beneficial G-protein pathway chalu karein aur β-Arrestin desensitization avoid karein.',
        },
      ],
      examPitfallsAndTraps: [
        {
          exam: 'CSIR-NET Life Sciences',
          pitfall: 'Claiming BOTH Cholera and Pertussis toxins inhibit GTPase activity to keep their respective Gα subunits active.',
          correction: 'Cholera toxin locks Gαs constitutively ON (inhibits GTPase), whereas Pertussis toxin locks Gαi constitutively OFF (blocks GPCR-mediated GDP release). Both result in elevated cAMP!',
        },
      ],
      scienceDatabases: {
        pdbId: '3SN6',
        pdbTitle: 'Crystal structure of the β2 adrenergic receptor–Gs protein complex (Nobel Prize 2012)',
        alphaFoldUniProt: 'P07550',
        alphaFoldProtein: 'Beta-2 adrenergic receptor (ADRB2)',
        pubchemCid: 5816,
        pubchemName: 'Epinephrine (Adrenaline — Endogenous GPCR Agonist)',
        uniprotId: 'P07550',
      },
    },
    practiceQuestions: [
      {
        question: {
          en: 'How does Pertussis toxin elevate intracellular cAMP in target mammalian cells?',
          hinglish: 'Pertussis toxin cells me intracellular cAMP level ko kaise badhata hai?',
        },
        options: [
          'It ADP-ribosylates Gαi, locking it in the inactive GDP-bound state so it cannot inhibit Adenylyl Cyclase',
          'It ADP-ribosylates Gαs, inhibiting its intrinsic GTPase activity',
          'It directly activates Protein Kinase A independent of cAMP',
          'It inhibits phosphodiesterase-4 (PDE4) cAMP hydrolysis',
        ],
        correctIndex: 0,
        explanation: {
          en: 'Pertussis toxin modifies a C-terminal cysteine on Gαi, uncoupling it from GPCRs so Gαi stays trapped in the GDP-bound inactive state and fails to suppress Adenylyl Cyclase.',
          hinglish: 'Pertussis toxin Gαi ko GDP-bound inactive state me lock kar deta hai, jisse Adenylyl Cyclase par Gαi ka brake hat jaata hai aur cAMP badh jaata hai.',
        },
        examSource: 'CSIR-NET Life Sciences Part C',
      },
    ],
    references: [
      {
        citation: 'Alberts B. et al. Molecular Biology of the Cell. 7th Edition, Chapter 15: Cell Signaling. W. W. Norton & Company, 2022.',
        type: 'Textbook',
      },
      {
        citation: 'Kobilka B.K. & Lefkowitz R.J. Structural Basis of G Protein-Coupled Receptor Signaling. Nobel Lecture, 2012.',
        type: 'Nobel Lecture',
      },
    ],
  },
};

