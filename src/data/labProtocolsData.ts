import { LabProtocol } from '../types/index.ts';

export const LAB_PROTOCOLS: LabProtocol[] = [
  {
    slug: 'alkaline-lysis-plasmid-isolation',
    title: {
      en: 'Plasmid DNA Isolation by Alkaline Lysis (Birnboim & Doly)',
      hinglish: 'Alkaline Lysis se Plasmid DNA Isolation (Birnboim & Doly Method)',
    },
    category: 'Molecular Biology',
    duration: '45 min',
    biosafetyLevel: 'BSL-1',
    linkedInstruments: ['centrifuge', 'micropipette', 'uv-vis-spectrophotometer'],
    objective: {
      en: 'Isolate high-purity covalently closed circular (ccc) plasmid DNA from recombinant Escherichia coli bacterial cultures.',
      hinglish: 'E. coli bacterial culture se closed circular plasmid DNA ko high purity me separate aur purify karna.',
    },
    principle: {
      en: 'Based on differential alkaline denaturation of high-molecular-weight chromosomal DNA versus small covalently closed supercoiled plasmid DNA. Treatment with SDS-NaOH lyses cells and denatures all DNA. Neutralization with Potassium Acetate (pH 4.8–5.2) precipitates chromosomal DNA and SDS-protein complexes while plasmids rapidly renature and remain in solution.',
      hinglish: 'Alkaline conditions (NaOH + SDS) me chromosomal aur plasmid dono DNA denature hote hain. Acidic potassium acetate add karne par small circular plasmid DNA rapidly renature ho jata hai jabki giant genomic DNA protein complex ke sath precipitate banata hai.',
    },
    materials: [
      'Overnight recombinant E. coli culture in LB broth with selective antibiotic (OD600 ~ 2.0–3.0)',
      '1.5 mL sterile microcentrifuge tubes and refrigerated microcentrifuge',
      'Calibrated micropipettes (P1000, P200, P20) with aerosol-barrier filter tips',
      'Vortex mixer and crushed ice bucket',
    ],
    reagents: [
      'Solution I (Resuspension Buffer): 50 mM Glucose, 25 mM Tris-Cl (pH 8.0), 10 mM EDTA (pH 8.0), RNase A (100 µg/mL)',
      'Solution II (Lysis Solution — prepare fresh): 0.2 N NaOH, 1% (w/v) SDS',
      'Solution III (Neutralization Solution): 3.0 M Potassium Acetate, glacial acetic acid (chilled to 4°C, pH 4.8–5.2)',
      'Isopropanol (100%, molecular biology grade) and 70% (v/v) Ethanol',
      'TE Buffer: 10 mM Tris-Cl (pH 8.0), 1 mM EDTA',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Pellet 1.5–3.0 mL of overnight bacterial culture by centrifugation at 12,000 × g for 2 minutes at room temperature. Decant and aspirate supernatant completely.',
          hinglish: 'Overnight bacterial culture ko 12,000 × g par 2 minute centrifuge karke bacterial pellet banayein aur supernatant discard karein.',
        },
      },
      {
        step: 2,
        instruction: {
          en: 'Resuspend the bacterial pellet thoroughly in 200 µL of ice-cold Solution I by vigorous vortexing until zero visible clumps remain.',
          hinglish: 'Pellet ko 200 µL chilled Solution I me vortex karke completely dissolve karein.',
        },
        criticalNote: 'Incomplete resuspension causes uneven alkaline lysis and sharply lowers plasmid yield.',
      },
      {
        step: 3,
        instruction: {
          en: 'Add 200 µL of freshly prepared Solution II. Invert the tube gently 4–6 times to mix. DO NOT VORTEX.',
          hinglish: '200 µL Solution II daalein aur tube ko 4–6 baar gently invert karein. Vortex BILKUL NA KAREIN.',
        },
        criticalNote: 'Vortexing shears high-MW chromosomal DNA, causing genomic DNA contamination in plasmid prep.',
      },
      {
        step: 4,
        instruction: {
          en: 'Incubate at room temperature for strictly 3–5 minutes until the suspension becomes translucent and viscous.',
          hinglish: 'Room temperature par 3–5 minute incubate karein jab tak solution clear aur viscous na ho jaye.',
        },
        criticalNote: 'Prolonged alkaline incubation (>5 min) causes irreversible denaturation of supercoiled plasmid into nicked forms.',
      },
      {
        step: 5,
        instruction: {
          en: 'Add 200 µL of ice-cold Solution III. Invert tube immediately 6–8 times to disperse. A flocculent white precipitate of SDS–protein–chromosomal DNA complexes will form.',
          hinglish: 'Chilled 200 µL Solution III add karein aur turant 6–8 baar invert karein. White precipitate ban jayega.',
        },
      },
      {
        step: 6,
        instruction: {
          en: 'Incubate on ice for 5 minutes, then centrifuge at 14,000 × g for 10 minutes at 4°C. Transfer clear supernatant to a fresh sterile microfuge tube.',
          hinglish: '5 minute ice par rakhein, fir 14,000 × g par 10 min (4°C) centrifuge karein aur clear supernatant fresh tube me lein.',
        },
      },
      {
        step: 7,
        instruction: {
          en: 'Precipitate plasmid DNA by adding 0.7 volumes of room-temperature isopropanol (~350 µL). Mix by inversion and centrifuge at 14,000 × g for 10 minutes at 4°C.',
          hinglish: 'Isopropanol (0.7 volume) daal kar 14,000 × g par 10 minute centrifuge karein to pellet plasmid DNA.',
        },
      },
      {
        step: 8,
        instruction: {
          en: 'Discard supernatant. Wash pellet with 500 µL of 70% ethanol, centrifuge 5 minutes, air-dry pellet for 10 minutes, and dissolve in 40 µL TE buffer. Quantify via UV-Vis at A260/A280 (target ratio 1.80–1.95).',
          hinglish: '70% ethanol se wash karein, air-dry karein aur 40 µL TE buffer me dissolve karke A260/A280 ratio (1.80–1.95) verify karein.',
        },
      },
    ],
    calculations: 'dsDNA Concentration (µg/mL) = A260 × 50 µg/mL × Dilution Factor. Pure plasmid target: A260/A280 = 1.80–1.90; A260/A230 > 2.00.',
    troubleshooting: [
      {
        problem: 'Low plasmid DNA yield (<1 µg from 3 mL culture)',
        probableCause: 'Low-copy origin of replication (e.g. pSC101), degraded antibiotic in LB, or incomplete pellet resuspension in Solution I.',
        solution: 'Verify copy number; for low-copy plasmids, scale culture volume to 10–15 mL or amplify with chloramphenicol; vortex pellet completely in Solution I before lysis.',
      },
      {
        problem: 'High-molecular-weight smear (>10 kb) above plasmid bands',
        probableCause: 'Vigorous shaking or vortexing after adding Solution II.',
        solution: 'Always invert tubes gently by hand after adding Solution II and Solution III; never vortex.',
      },
      {
        problem: 'Irreversibly denatured plasmid (fast-migrating band resistant to restriction enzymes)',
        probableCause: 'Alkaline lysis in Solution II exceeded 5 minutes.',
        solution: 'Strictly limit lysis incubation to ≤ 4 minutes prior to neutralizing with chilled Solution III.',
      },
    ],
    safetyPrecautions: [
      'NaOH in Solution II is corrosive; wear splash-proof safety goggles and nitrile gloves.',
      'Solution III contains glacial acetic acid; dispense inside a chemical fume hood.',
    ],
    references: [
      'Birnboim H.C. & Doly J. (1979). A rapid alkaline extraction procedure for screening recombinant plasmid DNA. Nucleic Acids Res. 7(6):1513–1523.',
      'Sambrook J. & Russell D.W. Molecular Cloning: A Laboratory Manual. 4th Ed., Cold Spring Harbor Laboratory Press.',
    ],
  },
  {
    slug: 'sds-page-protein-electrophoresis',
    title: {
      en: 'SDS-PAGE: Denaturing Polyacrylamide Gel Electrophoresis (Laemmli)',
      hinglish: 'SDS-PAGE: Denaturing Polyacrylamide Gel Electrophoresis',
    },
    category: 'Biochemistry',
    duration: '120 min (incl. gel casting)',
    biosafetyLevel: 'BSL-1 (Chemical Fume Hood for Acrylamide)',
    linkedInstruments: ['gel-electrophoresis-system', 'micropipette', 'centrifuge'],
    objective: {
      en: 'Separate denatured polypeptides and determine subunit molecular weights using a discontinuous Tris-Glycine SDS-polyacrylamide gel system.',
      hinglish: 'Proteins ko unke molecular weight ke basis par separate aur subunit size determine karna using Laemmli SDS-PAGE.',
    },
    principle: {
      en: 'Sodium Dodecyl Sulfate (SDS) binds polypeptides uniformly (~1.4 g SDS per g protein), masking intrinsic charge and conferring constant negative charge-to-mass ratio. Beta-mercaptoethanol or DTT reduces disulfide crosslinks. In Laemmli discontinuous buffers, isotachophoresis concentrates proteins between fast chloride and slow glycine ions in the stacking gel (pH 6.8), followed by molecular sieving in the resolving gel (pH 8.8).',
      hinglish: 'SDS protein par uniform negative charge deta hai aur secondary/tertiary structure ko unfold karta hai. Beta-mercaptoethanol disulfide bonds break karta hai. Stacking gel (pH 6.8) me proteins concentrate hote hain aur resolving gel (pH 8.8) me molecular weight ke according separate hote hain.',
    },
    materials: [
      'Vertical gel electrophoresis cassette and glass plates (1.0 mm or 1.5 mm spacers)',
      '10-well or 15-well Teflon sample combs',
      'Regulated DC power supply and 95°C heating block',
      'Pre-stained broad-range protein molecular weight ladder (10–250 kDa)',
    ],
    reagents: [
      '30% Acrylamide / Bis-acrylamide (29:1 crosslinker ratio)',
      '1.5 M Tris-HCl buffer (pH 8.8) for Resolving gel; 0.5 M Tris-HCl (pH 6.8) for Stacking gel',
      '10% (w/v) Sodium Dodecyl Sulfate (SDS)',
      'Fresh 10% (w/v) Ammonium Persulfate (APS) and TEMED catalyst',
      '4× Laemmli Sample Buffer (Tris-HCl pH 6.8, 8% SDS, 40% Glycerol, 0.04% Bromophenol Blue, 20% β-mercaptoethanol)',
      '1× Tris-Glycine-SDS Running Buffer: 25 mM Tris, 192 mM Glycine, 0.1% (w/v) SDS (pH 8.3)',
      'Coomassie Brilliant Blue R-250 stain (0.1% dye in 40% MeOH, 10% acetic acid) & destain',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Assemble clean glass plates in casting frame. Fill with deionized water to verify leak-free seal for 5 minutes, then blot dry.',
          hinglish: 'Glass plates ko align karke casting stand me lock karein aur distilled water daal kar leak check karein.',
        },
      },
      {
        step: 2,
        instruction: {
          en: 'Prepare 12% Resolving Gel mix (for 15–100 kDa proteins). Add APS and TEMED last, swirl gently, pour up to 2 cm below short plate edge, and overlay with 1 mL water-saturated isobutanol.',
          hinglish: 'Resolving gel mix banayein, APS aur TEMED add karke pour karein aur surface flat karne ke liye isobutanol layer daalein.',
        },
      },
      {
        step: 3,
        instruction: {
          en: 'Polymerize 30 minutes. Pour off isobutanol overlay, rinse top surface 3× with deionized water, and remove residual droplets with filter paper.',
          hinglish: '30 minute me gel set ho jayegi. Isobutanol pour out karke water se rinse aur blot karein.',
        },
      },
      {
        step: 4,
        instruction: {
          en: 'Pour 4% Stacking Gel mix over resolving gel and immediately insert clean well comb without trapping bubbles. Allow 30 minutes to polymerize.',
          hinglish: 'Stacking gel mix pour karein aur bubble-free comb insert karein. 30 minute polymerize hone dein.',
        },
      },
      {
        step: 5,
        instruction: {
          en: 'Mix protein lysates (10–25 µg total protein) with 4× Laemmli buffer, heat at 95°C for 5 minutes, and pulse-spin at 10,000 × g for 30 seconds.',
          hinglish: 'Sample me 4× buffer mix karein aur 95°C par 5 minute boil karke denature karein.',
        },
      },
      {
        step: 6,
        instruction: {
          en: 'Lock cassette into tank, fill chambers with 1× Running Buffer, gently remove comb vertically, and load samples alongside 5 µL pre-stained protein ladder.',
          hinglish: 'Comb nikaal kar wells me 1× running buffer bharein aur samples + protein ladder load karein.',
        },
      },
      {
        step: 7,
        instruction: {
          en: 'Apply constant 80 V through the stacking gel (~20 min) until dye forms a tight line, then step up to 120–140 V until tracking dye reaches 5 mm above bottom.',
          hinglish: 'Stacking gel me 80 V par run karein, fir resolving gel me 120–140 V par run karein jab tak blue dye bottom na pahunch jaye.',
        },
      },
      {
        step: 8,
        instruction: {
          en: 'Stain gel in Coomassie R-250 for 60 minutes with gentle rocking, then destain in 40% methanol / 10% acetic acid until discrete blue protein bands resolve clearly.',
          hinglish: 'Gel ko Coomassie blue me 1 hour stain karein aur destain solution me rinse karke sharp protein bands visualize karein.',
        },
      },
    ],
    calculations: 'Relative Mobility (Rf) = (Distance migrated by protein) / (Distance migrated by Bromophenol Blue front). Plot log10(MW) vs Rf of standards to interpolate unknown band MW.',
    troubleshooting: [
      {
        problem: 'Gel fails to polymerize within 45 min',
        probableCause: 'Decomposed APS stock or atmospheric oxygen inhibiting free-radical vinyl polymerization.',
        solution: 'Prepare fresh 10% APS (<1 week old at 4°C); verify TEMED is clear and sealed under nitrogen/argon.',
      },
      {
        problem: 'Smiling curved bands across outer lanes',
        probableCause: 'Excessive voltage generating uneven central Joule heating.',
        solution: 'Lower running voltage to ≤ 120 V or circulate chilled water/ice pack inside the electrophoresis tank.',
      },
      {
        problem: 'Vertical streaking or distorted smears',
        probableCause: 'Overloaded protein (>30 µg), high salt (>200 mM), or viscous genomic DNA.',
        solution: 'Limit load to 10–20 µg/lane; sonicate or treat lysates with Benzonase nuclease prior to boiling.',
      },
    ],
    safetyPrecautions: [
      'Unpolymerized Acrylamide is a cumulative neurotoxin and suspected carcinogen; handle monomer solutions inside a fume hood with nitrile gloves.',
      'Beta-mercaptoethanol is volatile and toxic; prepare sample buffers inside a fume hood.',
    ],
    references: [
      'Laemmli U.K. (1970). Cleavage of structural proteins during the assembly of the head of bacteriophage T4. Nature 227:680–685.',
      'Gallagher S.R. One-dimensional SDS gel electrophoresis of proteins. Current Protocols in Molecular Biology.',
    ],
  },
  {
    slug: 'pcr-dna-amplification',
    title: {
      en: 'Conventional End-Point PCR Amplification (Taq / High-Fidelity)',
      hinglish: 'End-Point PCR DNA Amplification Protocol',
    },
    category: 'Molecular Biology',
    duration: '90 min',
    biosafetyLevel: 'BSL-1 (Dedicated Pre-PCR Workspace)',
    linkedInstruments: ['pcr-machine', 'micropipette', 'gel-electrophoresis-system'],
    objective: {
      en: 'Exponentially amplify a specific target DNA region flanked by forward and reverse oligonucleotide primers for downstream cloning or diagnostic verification.',
      hinglish: 'Specific forward aur reverse primers ke beech wale target DNA fragment ko millions of copies me amplify karna.',
    },
    principle: {
      en: 'Three repetitive thermal stages drive exponential synthesis (N = N0 × (1 + E)^n): dsDNA strands melt at 95°C (Denaturation), sequence-specific primers hybridize at 50–65°C (Annealing), and thermostable DNA polymerase incorporates dNTPs 5\'→3\' at 72°C (Extension) using Mg2+ cofactor.',
      hinglish: '95°C par DNA denature hota hai, 50–65°C par primers bind karte hain aur 72°C par Taq DNA polymerase Mg2+ ki presence me naya DNA strand synthesize karta hai.',
    },
    materials: [
      '96-well gradient thermal cycler with 105°C heated lid',
      '0.2 mL thin-walled PCR tubes or 8-tube strips',
      'Aerosol-barrier filtered pipette tips (P2, P10, P200)',
      'Mini-centrifuge and ice block',
    ],
    reagents: [
      '10× Standard Taq Reaction Buffer (containing 15 mM MgCl2) or 5× High-Fidelity Buffer',
      '10 mM dNTP Mix (2.5 mM each of dATP, dCTP, dGTP, dTTP)',
      '10 µM Forward Primer & 10 µM Reverse Primer (final 0.2–0.5 µM each)',
      'DNA Template: 1–10 ng plasmid DNA or 50–200 ng genomic DNA per 50 µL reaction',
      'Taq DNA Polymerase (5 U/µL) or Q5/Phusion High-Fidelity Polymerase (2 U/µL)',
      'Nuclease-free PCR water',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Thaw buffer, dNTPs, and primers on ice; vortex briefly and spin down before opening. Keep DNA polymerase in a −20°C cold block until the very end.',
          hinglish: 'Sabhi reagents ice par thaw karke vortex aur spin down karein. Polymerase enzyme ko sabse end me −20°C block se nikalein.',
        },
      },
      {
        step: 2,
        instruction: {
          en: 'Prepare a 50 µL reaction master mix on ice (multiply per-well volumes by N+1): 36.75 µL H2O, 5.0 µL 10× Buffer, 1.0 µL 10 mM dNTPs (200 µM final), 2.5 µL Forward Primer, 2.5 µL Reverse Primer, 0.25 µL Taq (1.25 U).',
          hinglish: 'N+1 samples ke hisab se ice par Master Mix banayein (Buffer, dNTPs, Primers, H2O, Taq polymerase).',
        },
        criticalNote: 'Always prepare a No-Template Control (NTC) containing nuclease-free water instead of DNA to rule out amplicon contamination.',
      },
      {
        step: 3,
        instruction: {
          en: 'Aliquot 48 µL Master Mix into labeled 0.2 mL tubes, then add 2 µL template DNA separately using fresh filter tips. Cap tightly and spin down 5 seconds.',
          hinglish: 'Tubes me 48 µL mix daal kar 2 µL template DNA add karein aur mini-centrifuge me 5 sec spin down karein.',
        },
      },
      {
        step: 4,
        instruction: {
          en: 'Program thermal cycler (lid 105°C): Initial Denaturation 95°C × 3 min; 32 cycles of [95°C × 30 s → Annealing (Tm − 5°C) × 30 s → 72°C × 1 min/kb]; Final Extension 72°C × 5 min; Hold 4°C.',
          hinglish: 'PCR program set karein: 95°C (3 min) → 32 cycles [95°C 30s, Annealing 30s, 72°C 1 min/kb] → 72°C (5 min) → 4°C hold.',
        },
      },
      {
        step: 5,
        instruction: {
          en: 'Verify amplification by mixing 5 µL product with 1 µL 6× loading dye and resolving on a 1.2% agarose TAE gel alongside a 1 kb Plus DNA ladder.',
          hinglish: '5 µL product ko 1.2% agarose gel par DNA ladder ke sath run karke exact amplicon band size check karein.',
        },
      },
    ],
    calculations: 'Wallace Rule (short primers <20 nt): Tm (°C) = 2(A+T) + 4(G+C). Typical annealing temperature Ta = min(Tm_fwd, Tm_rev) − 3 to 5°C. Expected copy gain ≈ 2^32 (~4.29 × 10^9) ideal copies.',
    troubleshooting: [
      {
        problem: 'No amplicon band observed on gel (including positive control)',
        probableCause: 'Missing MgCl2, degraded dNTPs, annealing temperature too high, or omitted polymerase.',
        solution: 'Verify dNTP integrity, run a 12-column gradient (50°C–65°C) to optimize Ta, and titrate MgCl2 from 1.5 to 4.0 mM.',
      },
      {
        problem: 'Band present in No-Template Control (NTC)',
        probableCause: 'Carryover aerosol contamination of previous PCR amplicons in primers or pipettes.',
        solution: 'Discard water and primer aliquots, clean pipettes with 10% bleach/UV, and set up pre-PCR mixes in a separate dead-air hood.',
      },
      {
        problem: 'Multiple non-specific smear bands',
        probableCause: 'Annealing temperature too low, excessive cycles (>38), or excess primer/enzyme.',
        solution: 'Raise Ta by 3–5°C, reduce cycles to 28–30, or switch to Hot-Start polymerase.',
      },
    ],
    safetyPrecautions: [
      'Never open amplified post-PCR tubes in the pre-PCR reaction setup area to prevent permanent aerosol amplicon carryover.',
    ],
    references: [
      'Mullis K.B. & Faloona F.A. (1987). Specific synthesis of DNA in vitro via a polymerase-catalyzed chain reaction. Methods Enzymol. 155:335–350.',
      'Green M.R. & Sambrook J. (2019). Polymerase Chain Reaction. Cold Spring Harbor Protocols.',
    ],
  },
  {
    slug: 'agarose-gel-electrophoresis',
    title: {
      en: 'Horizontal Agarose Gel Electrophoresis & DNA Fragment Sizing',
      hinglish: 'Agarose Gel Electrophoresis aur DNA Sizing SOP',
    },
    category: 'Molecular Biology',
    duration: '60 min',
    biosafetyLevel: 'BSL-1',
    linkedInstruments: ['gel-electrophoresis-system', 'micropipette'],
    objective: {
      en: 'Separate and size double-stranded DNA fragments (100 bp – 20 kb) from PCR reactions or restriction enzyme digests.',
      hinglish: 'PCR product ya restriction digestion DNA fragments ko size (base pairs) ke hisab se separate aur verify karna.',
    },
    principle: {
      en: 'An electric field drives negatively charged sugar-phosphate DNA backbones from the negative cathode (black) toward the positive anode (red). Cross-linked agarose fibers form sieving pores (100–500 nm depending on % w/v agarose); smaller DNA fragments traverse pores faster than larger fragments.',
      hinglish: 'Negatively charged DNA electric field me black cathode (-) se red anode (+) ki taraf move karta hai; chote DNA fragments jaldi niche pahunchte hain.',
    },
    materials: [
      'Horizontal submarine electrophoresis tank, UV-transparent tray, and comb',
      '250 mL Erlenmeyer flask and microwave oven',
      'DC Power Pack (0–300 V) and Blue-light / 302 nm UV Gel Documentation system',
    ],
    reagents: [
      'Molecular biology grade Agarose powder (0.8% for >5 kb, 1.0–1.2% for 0.5–5 kb, 2.0% for 100–500 bp)',
      '1× TAE Running Buffer: 40 mM Tris-acetate, 1 mM EDTA (pH 8.3)',
      'GelRed / SYBR Safe nucleic acid stain (10,000× stock)',
      '6× DNA Gel Loading Dye (30% glycerol, 0.25% Bromophenol Blue, 0.25% Xylene Cyanol FF)',
      '100 bp or 1 kb DNA Molecular Weight Ladder',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Weigh 1.0 g agarose into 100 mL of 1× TAE buffer (1.0% w/v) in a 250 mL flask. Microwave in 30-second bursts with gentle swirling until completely transparent with zero undissolved speckles.',
          hinglish: '1.0 g agarose ko 100 mL 1× TAE buffer me microwave karke bilkul crystal clear melt karein.',
        },
      },
      {
        step: 2,
        instruction: {
          en: 'Cool molten agarose under running tap water or on bench to ~55°C (warm to touch without burning). Add 10 µL of 10,000× SYBR Safe/GelRed stain and swirl gently without creating bubbles.',
          hinglish: 'Gel ko 55°C tak cool hone dein, fir 10 µL nucleic acid dye add karke bubble-free swirl karein.',
        },
        criticalNote: 'Never add fluorescent dyes to boiling >80°C agarose; heat volatilizes the dye and reduces sensitivity.',
      },
      {
        step: 3,
        instruction: {
          en: 'Pour into sealed casting tray with comb in place. Allow 25–30 minutes at room temperature until uniformly opaque and firm.',
          hinglish: 'Comb lage tray me pour karein aur 30 minute solidify hone dein.',
        },
      },
      {
        step: 4,
        instruction: {
          en: 'Submerge gel in electrophoresis tank containing 1× TAE buffer (2–3 mm above gel). Pull comb straight upward smoothly.',
          hinglish: '1× TAE buffer tank me gel rakhein aur comb seedha upar khinch kar nikal lein.',
        },
      },
      {
        step: 5,
        instruction: {
          en: 'Load 5 µL DNA ladder in Lane 1 and DNA samples mixed with 1× final loading dye into remaining wells. Connect Black (−) at wells, Red (+) at bottom ("Run to Red"). Run at 100 V (5 V/cm between electrodes) for 35–45 minutes.',
          hinglish: 'Lane 1 me DNA ladder aur baki wells me samples load karein. Black (−) se Red (+) ki taraf 100 V par 40 min run karein.',
        },
      },
      {
        step: 6,
        instruction: {
          en: 'Turn off power once Bromophenol Blue migrates 75% down the gel. Image bands under Blue-LED (470 nm) or UV transilluminator.',
          hinglish: 'Dye front 75% aane par power off karein aur Gel Doc par bands photograph karein.',
        },
      },
    ],
    calculations: 'Recommended Voltage = 4–6 V × (distance between platinum electrodes in cm). In 1% agarose TAE, Bromophenol Blue co-migrates at ~300 bp and Xylene Cyanol at ~4,000 bp.',
    troubleshooting: [
      {
        problem: 'Faint or curved DNA bands near the bottom of gel',
        probableCause: 'Used water instead of 1× TAE/TBE buffer to cast gel, or exhausted old running buffer.',
        solution: 'Always dissolve agarose in fresh 1× TAE or 0.5× TBE from the exact same batch filling the tank.',
      },
      {
        problem: 'Bands run backward out of top of wells',
        probableCause: 'Reversed electrode leads (Red connected near wells).',
        solution: 'Always double-check DNA runs toward the positive RED anode.',
      },
    ],
    safetyPrecautions: [
      'Wear nitrile gloves and a UV-blocking polycarbonate face shield if imaging on a 302 nm UV transilluminator.',
      'De-energize power supply completely before opening lid or touching buffer.',
    ],
    references: [
      'Sambrook J. & Russell D.W. (2001). Gel Electrophoresis of DNA. Molecular Cloning: A Laboratory Manual.',
      'Lee P.Y. et al. (2012). Agarose Gel Electrophoresis for the Separation of DNA Fragments. J. Vis. Exp. (62):e3923.',
    ],
  },
  {
    slug: 'bradford-protein-quantification',
    title: {
      en: 'Bradford Coomassie G-250 Quantitative Protein Assay',
      hinglish: 'Bradford Method se Protein Concentration Estimation',
    },
    category: 'Biochemistry',
    duration: '30 min',
    biosafetyLevel: 'BSL-1',
    linkedInstruments: ['uv-vis-spectrophotometer', 'elisa-reader', 'micropipette'],
    objective: {
      en: 'Quantify total soluble protein concentration (100–1,500 µg/mL standard or 1–25 µg/mL micro-assay) by spectrophotometric absorbance at 595 nm.',
      hinglish: 'Unknown sample me total soluble protein concentration ko BSA standard curve aur 595 nm absorbance se measure karna.',
    },
    principle: {
      en: 'Under acidic conditions, Coomassie Brilliant Blue G-250 dye exists in a cationic red-brown form (λmax = 465 nm). Upon electrostatic and hydrophobic binding primarily to basic amino acid residues (Arginine, Lysine, Histidine), the dye stabilizes in its anionic blue form, shifting absorbance peak cleanly to 595 nm proportionally to protein concentration (Beer-Lambert Law).',
      hinglish: 'Acidic medium me Coomassie G-250 dye (red-brown, 465 nm) protein ke Arginine/Lysine residues se bind hokar stable blue color (595 nm) banati hai, jo protein amount ke directly proportional hota hai.',
    },
    materials: [
      'UV-Vis spectrophotometer or 96-well microplate reader set to 595 nm',
      '1.5 mL disposable polystyrene cuvettes or flat-bottom 96-well microplate',
      'Micropipettes (P20, P200, P1000) and vortex mixer',
    ],
    reagents: [
      '1× Bradford Reagent: 0.01% (w/v) Coomassie Brilliant Blue G-250, 4.7% (v/v) Ethanol, 8.5% (v/v) Phosphoric Acid (protected from light at 4°C)',
      'Bovine Serum Albumin (BSA) Stock Standard: 2.0 mg/mL in matching lysis/assay buffer',
      'Assay Blank Buffer (matching sample buffer without detergent >0.1% SDS)',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Equilibrate 1× Bradford reagent to room temperature (~22°C) and invert gently before use.',
          hinglish: 'Bradford reagent ko room temperature par aane dein aur gently mix karein.',
        },
      },
      {
        step: 2,
        instruction: {
          en: 'Prepare a 7-point BSA serial standard curve in matched buffer: 0 (Blank), 125, 250, 500, 750, 1,000, and 1,500 µg/mL in microcentrifuge tubes.',
          hinglish: 'Matched buffer me 0 se 1500 µg/mL tak BSA standard dilutions prepare karein.',
        },
      },
      {
        step: 3,
        instruction: {
          en: 'For standard cuvette assay: pipette 20 µL of each BSA standard, blank, or diluted unknown protein sample into labeled tubes. Add 1.0 mL of 1× Bradford reagent to each and vortex gently.',
          hinglish: 'Har tube me 20 µL standard/sample daal kar 1.0 mL Bradford reagent add karein aur mix karein.',
        },
        criticalNote: 'For 96-well microplate format: use 5 µL sample + 250 µL Bradford reagent per well in triplicate.',
      },
      {
        step: 4,
        instruction: {
          en: 'Incubate all tubes at room temperature for strictly 5–10 minutes (maximum 60 minutes before protein-dye complex precipitates).',
          hinglish: '5–10 minute room temperature par incubate karein (60 min se zyada na rakhein).',
        },
      },
      {
        step: 5,
        instruction: {
          en: 'Auto-zero spectrophotometer at 595 nm using the Buffer Blank. Measure absorbance (A595) of all standards and unknowns within 10 minutes.',
          hinglish: '595 nm par blank se zero set karein aur sabhi standards aur unknown samples ki A595 reading note karein.',
        },
      },
      {
        step: 6,
        instruction: {
          en: 'Plot Net A595 vs BSA Concentration (µg/mL), verify linear regression R² ≥ 0.990, and calculate unknown protein concentrations accounting for dilution factor.',
          hinglish: 'Standard curve plot karke R² ≥ 0.99 check karein aur slope se unknown protein concentration nikal lein.',
        },
      },
    ],
    calculations: 'Protein (µg/mL) = [(A595_sample − A595_blank − intercept) / slope] × Dilution Factor. NOTE: Do NOT reuse quartz cuvettes unless rinsed thoroughly with 0.1 M HCl/methanol, as Coomassie dye stains quartz.',
    troubleshooting: [
      {
        problem: 'High background blue absorbance even in Buffer Blank',
        probableCause: 'Detergents in sample lysis buffer (e.g. >0.1% SDS, >0.5% Triton X-100, or Tween-20) directly shift Coomassie dye to blue.',
        solution: 'Dilute lysate so final SDS < 0.05%, switch to BCA assay for detergent-rich lysates, and include exact detergent concentration in blank.',
      },
      {
        problem: 'Curved / non-linear response above 1,000 µg/mL',
        probableCause: 'Free Coomassie dye pool depleted at high protein mass.',
        solution: 'Dilute unknown protein 1:2 or 1:5 in buffer so reading falls cleanly within the 200–800 µg/mL linear window.',
      },
    ],
    safetyPrecautions: [
      'Bradford reagent contains 8.5% phosphoric acid and methanol; wear nitrile gloves and avoid eye contact.',
    ],
    references: [
      'Bradford M.M. (1976). A rapid and sensitive method for the quantitation of microgram quantities of protein utilizing the principle of protein-dye binding. Anal. Biochem. 72:248–254.',
    ],
  },
  {
    slug: 'cacl2-bacterial-transformation',
    title: {
      en: 'Chemically Competent E. coli Transformation (CaCl₂ Heat-Shock Method)',
      hinglish: 'CaCl₂ Heat-Shock Method se Bacterial Transformation',
    },
    category: 'Molecular Biology',
    duration: '90 min',
    biosafetyLevel: 'BSL-1',
    linkedInstruments: ['laminar-air-flow', 'incubator', 'centrifuge', 'micropipette'],
    objective: {
      en: 'Introduce exogenous recombinant plasmid DNA into chemically competent E. coli (DH5α or BL21) cells and select antibiotic-resistant transformants.',
      hinglish: 'Recombinant plasmid DNA ko E. coli cells ke andar insert (transform) karna aur antibiotic plate par colonies grow karna.',
    },
    principle: {
      en: 'Divalent Ca2+ cations shield negative charges on both the plasmid DNA phosphate backbone and outer lipopolysaccharide (LPS) membrane, allowing DNA attachment at 0°C. A brief 42°C heat pulse creates transient thermal membrane fluidity and depolarization pores, pulling plasmid inside during subsequent ice recovery.',
      hinglish: 'Cold CaCl2 membrane aur DNA ke beech repulsion khatam karta hai; 42°C heat shock se membrane me temporary pores bante hain jisse plasmid andar enter kar jata hai.',
    },
    materials: [
      'Laminar Air Flow or Bunsen aseptic zone',
      '42°C calibrated water bath or dry block + crushed ice bucket',
      '37°C orbital shaker incubator & stationary incubator',
      'Sterile LB agar plates containing selective antibiotic (e.g. 100 µg/mL Ampicillin or 50 µg/mL Kanamycin)',
    ],
    reagents: [
      'Chemically competent E. coli cells (50 µL aliquot stored at −80°C)',
      'Purified plasmid DNA (1–10 ng in ≤ 5 µL TE or ligation mix)',
      'SOC Recovery Medium (2% tryptone, 0.5% yeast extract, 10 mM NaCl, 2.5 mM KCl, 10 mM MgCl2, 20 mM glucose)',
      'Optional Blue-White screening: X-gal (40 µL of 20 mg/mL) & IPTG (40 µL of 100 mM) spread on plate',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Thaw one 50 µL tube of competent E. coli cells slowly on ice for 10–15 minutes. Keep pre-warmed LB-antibiotic agar plates ready at 37°C.',
          hinglish: '−80°C se competent cells ko ice par 10–15 min thaw karein; antibiotic plates ko 37°C par warm karein.',
        },
      },
      {
        step: 2,
        instruction: {
          en: 'Add 1–5 µL plasmid DNA (1–10 ng) directly into cells and flick gently 4 times. Do NOT pipette up and down vigorously or vortex. Incubate on ice for 30 minutes.',
          hinglish: 'Cells me 1–5 µL plasmid DNA daal kar gently flick karein (vortex na karein) aur 30 minute ice par rakhein.',
        },
        criticalNote: 'Competent cells are mechanically fragile; vortexing ruptures membranes and kills cells.',
      },
      {
        step: 3,
        instruction: {
          en: 'Heat-shock cells in an accurately calibrated 42°C water bath for strictly 45 seconds without shaking.',
          hinglish: 'Cells ko exactly 42°C water bath me bina hilaye 45 seconds ke liye heat shock dein.',
        },
        criticalNote: 'Timing and temperature are critical; >60 seconds or >44°C drops viable transformation efficiency by 10-fold.',
      },
      {
        step: 4,
        instruction: {
          en: 'Immediately place tube back onto ice for 2 full minutes.',
          hinglish: 'Turant wapas ice par 2 minute ke liye rakh dein.',
        },
      },
      {
        step: 5,
        instruction: {
          en: 'Aseptically add 950 µL room-temperature SOC (or LB) medium without antibiotic. Incubate at 37°C for 60 minutes with shaking at 225 RPM so antibiotic resistance genes express.',
          hinglish: '950 µL sterile SOC media add karke 37°C par 225 RPM shaker me 1 hour recover hone dein.',
        },
      },
      {
        step: 6,
        instruction: {
          en: 'Spread 50 µL and 150 µL of culture onto separate selective LB agar plates using a sterile L-spreader. Invert plates and incubate at 37°C for 14–16 hours.',
          hinglish: '50 µL aur 150 µL culture ko antibiotic plates par spread karein aur 37°C par overnight grow karein.',
        },
      },
    ],
    calculations: 'Transformation Efficiency (CFU/µg) = (Colonies on plate / ng DNA plated) × 1,000 ng/µg × (Total Recovery Volume / Volume Plated). Typical CaCl2 efficiency: 10^6 – 10^7 CFU/µg pUC19.',
    troubleshooting: [
      {
        problem: 'Zero colonies on selective plate (while positive control pUC19 failed too)',
        probableCause: 'Cells thawed past 0°C, 42°C water bath off-temperature, or wrong antibiotic concentration.',
        solution: 'Test positive control pUC19 (100 pg); verify water bath temperature with a NIST thermometer before heat shock.',
      },
      {
        problem: 'Satellite tiny colonies surrounding large Ampicillin-resistant colonies',
        probableCause: 'Beta-lactamase secreted by transformants locally degraded ampicillin in agar after >18 hours incubation.',
        solution: 'Pick only large central colonies; avoid incubating Ampicillin plates beyond 16 hours or substitute Carbenicillin.',
      },
    ],
    safetyPrecautions: [
      'Autoclave all spent pipette tips, spreaders, and bacterial plates at 121°C / 15 psi for 20 min before disposal.',
    ],
    references: [
      'Cohen S.N., Chang A.C.Y., Hsu L. (1972). Nonchromosomal antibiotic resistance in bacteria: genetic transformation of E. coli by R-factor DNA. PNAS 69:2110–2114.',
      'Inoue H., Nojima H., Okayama H. (1990). High efficiency transformation of Escherichia coli with plasmids. Gene 96:23–28.',
    ],
  },
  {
    slug: 'gram-differential-staining',
    title: {
      en: 'Gram Differential Staining & 100× Oil-Immersion Microscopy',
      hinglish: 'Gram Staining aur 100× Oil Microscopy SOP',
    },
    category: 'Microbiology',
    duration: '20 min',
    biosafetyLevel: 'BSL-1 / BSL-2 (for clinical isolates)',
    linkedInstruments: ['fluorescence-microscope', 'laminar-air-flow', 'autoclave'],
    objective: {
      en: 'Differentiate Gram-positive (purple) and Gram-negative (pink/red) bacteria and resolve cellular morphology (cocci vs. bacilli) using brightfield oil-immersion microscopy.',
      hinglish: 'Bacteria ko Gram-positive (purple) aur Gram-negative (pink) me classify karna aur unka shape microscope me check karna.',
    },
    principle: {
      en: 'Crystal Violet stains all bacterial cells purple and reacts with Gram\'s Iodine mordant to form a bulky insoluble Crystal Violet–Iodine (CV-I) complex. Ethanol/acetone decolorizer dissolves outer LPS lipids in thin-walled Gram-negative bacteria, washing out CV-I, whereas thick cross-linked peptidoglycan in Gram-positive cells dehydrates and traps CV-I. Safranin counterstains decolorized Gram-negative cells pink.',
      hinglish: 'Gram-positive bacteria ki thick peptidoglycan wall Crystal Violet–Iodine complex ko lock rakhti hai (purple), jabki Gram-negative ki thin wall decolorizer se wash hokar Safranin counterstain (pink) leti hai.',
    },
    materials: [
      'Pre-cleaned glass microscope slides, inoculation loop, and Bunsen burner',
      'Staining rack over wash sink and bibulous blotting paper',
      'Compound brightfield / research microscope with 100× oil-immersion objective (NA ≥ 1.25)',
    ],
    reagents: [
      'Primary Stain: Hucker\'s Crystal Violet (2% w/v)',
      'Mordant: Gram\'s Iodine Solution (1% I2, 2% KI in water)',
      'Decolorizer: 95% Ethanol or 1:1 Acetone–Ethanol',
      'Counterstain: 0.5% (w/v) aqueous Safranin O',
      'Synthetic Microscope Immersion Oil (refractive index n = 1.515)',
    ],
    procedure: [
      {
        step: 1,
        instruction: {
          en: 'Prepare a thin bacterial smear from an 18–24 hour pure colony in a tiny drop of sterile saline. Air-dry completely, then heat-fix by passing slide quickly 2–3 times through a gentle Bunsen flame.',
          hinglish: 'Clean slide par thin bacterial smear banayein, air-dry karein aur flame ke upar 2–3 baar pass karke heat-fix karein.',
        },
        criticalNote: 'Always use young log/early-stationary cultures (<24 h); old Gram-positive cultures lose cell wall integrity and falsely appear Gram-variable.',
      },
      {
        step: 2,
        instruction: {
          en: 'Flood cooled smear with Crystal Violet for 60 seconds, then tilt and rinse gently with a low stream of tap water for 5 seconds.',
          hinglish: 'Smear par Crystal Violet daal kar 60 second chodein, fir gentle water stream se wash karein.',
        },
      },
      {
        step: 3,
        instruction: {
          en: 'Flood smear with Gram\'s Iodine mordant for 60 seconds, then rinse gently with water.',
          hinglish: 'Gram\'s Iodine 60 second apply karein aur wash karein.',
        },
      },
      {
        step: 4,
        instruction: {
          en: 'Hold slide at a 45° angle and apply 95% ethanol decolorizer drop-by-drop ONLY until runoff runs pale/clear (typically 5–10 seconds). Immediately rinse with water to halt decolorization.',
          hinglish: 'Slide ko 45° angle par rakh kar 5–10 sec ke liye decolorizer daalein aur turant paani se wash karein.',
        },
        criticalNote: 'Over-decolorization (>15 s) washes Crystal Violet out of Gram-positive bacteria, causing false Gram-negative pink results.',
      },
      {
        step: 5,
        instruction: {
          en: 'Flood with Safranin counterstain for 45–60 seconds, rinse gently with water, and blot dry gently between clean bibulous paper without rubbing.',
          hinglish: 'Safranin 45–60 second apply karein, rinse karein aur blotting paper se gently dry karein.',
        },
      },
      {
        step: 6,
        instruction: {
          en: 'Focus smear at 10× and 40× first, swing 40× aside, place 1 drop immersion oil on the stained field, and rotate 100× oil objective into oil to inspect purple Gram(+) vs pink Gram(−) morphology.',
          hinglish: '10× aur 40× par focus karne ke baad 1 drop immersion oil lagayein aur 100× oil objective se bacteria examine karein.',
        },
      },
    ],
    calculations: 'Oil Immersion Numerical Aperture gain: NA = n · sin(α). Using oil (n = 1.515) instead of air (n = 1.00) raises NA from 0.95 to 1.40, resolving structures down to d = 0.61λ / NA ≈ 210 nm.',
    troubleshooting: [
      {
        problem: 'Known Gram-positive bacteria (e.g. S. aureus) stain pink',
        probableCause: 'Excessive decolorization time (>15 s) or culture older than 24 hours.',
        solution: 'Repeat with fresh 18-hour culture and strictly limit ethanol decolorizer to 5–8 seconds.',
      },
      {
        problem: 'Thick opaque clumps obscuring individual cells',
        probableCause: 'Too much bacterial colony mass transferred onto slide.',
        solution: 'Touch loop gently to edge of a single colony and emulsify until barely faintly turbid.',
      },
    ],
    safetyPrecautions: [
      'Always wipe immersion oil off the 100× objective using proper lens tissue immediately after observation.',
      'Handle ethanol/acetone decolorizer away from open Bunsen flames.',
    ],
    references: [
      'Gram H.C. (1884). Über die isolierte Färbung der Schizomyceten in Schnitt- und Trockenpräparaten. Fortschritte der Medizin 2:185–189.',
      'Bartholomew J.W. & Mittwer T. (1952). The Gram Stain. Bacteriological Reviews 16(1):1–29.',
    ],
  },
];
