/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Verified local laboratory instrument photography and metrological specification registry.
 */

import labHeroFacility from '../assets/images/lab_hero_facility_1795875108088.jpg';
import labSpectrophotometer from '../assets/images/lab_spectrophotometer_1795875107950.jpg';
import labCentrifugeRotor from '../assets/images/lab_centrifuge_rotor_1795875109295.jpg';
import labPcrCycler from '../assets/images/lab_pcr_cycler_1795875109790.jpg';
import labFluorescenceMicroscope from '../assets/images/lab_fluorescence_microscope_1795875109383.jpg';
import labBioreactorSuite from '../assets/images/lab_bioreactor_suite_1795875110410.jpg';
import labGelElectrophoresis from '../assets/images/lab_gel_electrophoresis_1795875656788.jpg';
import labAutoclave from '../assets/images/lab_autoclave_sterilizer_1795875657707.jpg';
import labElisaReader from '../assets/images/lab_elisa_reader_1795875658711.jpg';
import labCo2Incubator from '../assets/images/lab_co2_incubator_1795875660311.jpg';
import labElectronMicroscope from '../assets/images/lab_electron_microscope_1795875660000.jpg';
import labPhMeter from '../assets/images/lab_ph_meter_1795875661377.jpg';

export const LAB_MEDIA = {
  heroFacility: labHeroFacility,
  spectrophotometer: labSpectrophotometer,
  centrifugeRotor: labCentrifugeRotor,
  pcrCycler: labPcrCycler,
  fluorescenceMicroscope: labFluorescenceMicroscope,
  bioreactorSuite: labBioreactorSuite,
  gelElectrophoresis: labGelElectrophoresis,
  autoclave: labAutoclave,
  elisaReader: labElisaReader,
  co2Incubator: labCo2Incubator,
  electronMicroscope: labElectronMicroscope,
  phMeter: labPhMeter,
} as const;

export interface InstrumentMetrology {
  visualMode: 'photo' | 'cad-blueprint';
  photoCaption: string;
  operatingRange: string;
  precisionSpec: string;
  sampleFormat: string;
  calibrationInterval: string;
  complianceStandard: string;
  references: string[];
}

export const INSTRUMENT_METROLOGY: Record<string, InstrumentMetrology> = {
  'uv-vis-spectrophotometer': {
    visualMode: 'photo',
    photoCaption: 'Dual-beam UV-Visible spectrophotometer with matched quartz sample and reference cuvettes at 260.0 nm.',
    operatingRange: '190 – 1,100 nm · 0.001 – 3.500 AU',
    precisionSpec: '± 0.5 nm wavelength accuracy · ≤ 1.0 nm spectral bandwidth',
    sampleFormat: '10 mm pathlength UV quartz or optical glass cuvette (50 µL – 3.0 mL)',
    calibrationInterval: 'Every 6 months (Holmium oxide & K₂Cr₂O₇ absorbance check)',
    complianceStandard: 'USP <857> · Ph. Eur. 2.2.25',
    references: [
      'Skoog D.A., Holler F.J., Crouch S.R. Principles of Instrumental Analysis. 7th Ed., Cengage Learning.',
      'Wilson K. & Walker J. Principles and Techniques of Biochemistry and Molecular Biology. Cambridge University Press.',
    ],
  },
  'centrifuge': {
    visualMode: 'photo',
    photoCaption: 'Refrigerated benchtop microcentrifuge displaying 24-place fixed-angle rotor with balanced 1.5 mL tubes.',
    operatingRange: '100 – 15,000 RPM (max 21,130 × g) · −10°C to +40°C',
    precisionSpec: '± 10 RPM speed stability · ± 1.0°C bowl thermal control',
    sampleFormat: '24 × 1.5 / 2.0 mL polypropylene tubes or 50 mL conicals (swinging bucket)',
    calibrationInterval: 'Annual optical tachometer RPM & imbalance sensor verification',
    complianceStandard: 'IEC 61010-2-020 · ISO 13485',
    references: [
      'Rickwood D. Centrifugation: A Practical Approach. IRL Press / Oxford University Press.',
      'Sambrook J. & Russell D.W. Molecular Cloning: A Laboratory Manual. 4th Ed., CSHL Press.',
    ],
  },
  'micropipette': {
    visualMode: 'cad-blueprint',
    photoCaption: 'Cross-sectional CAD schematic of two-stop air-displacement piston, micrometer cylinder, and aerosol barrier tip.',
    operatingRange: '0.1 – 10 µL (P10) · 2 – 20 µL (P20) · 20 – 200 µL (P200) · 100 – 1,000 µL (P1000)',
    precisionSpec: 'Systematic error ≤ ± 0.8% · Random CV ≤ 0.3% (at nominal volume)',
    sampleFormat: 'Low-retention sterile polypropylene aerosol-barrier tips',
    calibrationInterval: 'Every 6 months (10-replicate gravimetric analytical balance check at 20°C)',
    complianceStandard: 'ISO 8655-2 : 2022',
    references: [
      'ISO 8655-2: Piston-operated volumetric apparatus — Part 2: Piston pipettes.',
      'Eppendorf Liquid Handling Application Note No. 152: Gravimetric Calibration Protocols.',
    ],
  },
  'ph-meter': {
    visualMode: 'photo',
    photoCaption: 'Digital benchtop pH meter with articulated glass combination electrode, magnetic stirrer, and NIST 4.01 / 7.00 / 10.01 buffers.',
    operatingRange: '−2.000 to 20.000 pH · ± 2,000.0 mV · 0 – 100°C ATC',
    precisionSpec: '± 0.002 pH accuracy · Nernst slope 95% – 102% (59.16 mV/pH at 25°C)',
    sampleFormat: 'Aqueous buffer / fermentation broth ≥ 5 mL covering ceramic liquid junction',
    calibrationInterval: 'Daily 3-point NIST buffer calibration (pH 4.01, 7.00, 10.01)',
    complianceStandard: 'USP <791> · NIST Traceable Buffers',
    references: [
      'Bates R.G. Determination of pH: Theory and Practice. 2nd Ed., John Wiley & Sons.',
      'USP General Chapter <791> pH Measurement Guidelines.',
    ],
  },
  'pcr-machine': {
    visualMode: 'photo',
    photoCaption: '96-well gradient Peltier thermal cycler with motorized heated lid and optical microplate on molecular bench.',
    operatingRange: '4.0°C – 99.9°C block · 105°C heated lid · 1 – 30°C thermal gradient',
    precisionSpec: '± 0.2°C well-to-well uniformity · up to 5.0°C/s Peltier ramp rate',
    sampleFormat: '96 × 0.2 mL thin-walled PCR tubes, 8-tube strips, or skirted 96-well plates',
    calibrationInterval: 'Annual 16-probe NIST thermistor thermal uniformity verification',
    complianceStandard: 'ISO 17025 Thermal Validation',
    references: [
      'Mullis K.B. & Faloona F.A. Specific synthesis of DNA in vitro via a polymerase-catalyzed chain reaction. Methods Enzymol. 155:335–350.',
      'Sambrook J. & Russell D.W. Molecular Cloning: A Laboratory Manual. Chapter 8 (PCR).',
    ],
  },
  'real-time-pcr': {
    visualMode: 'photo',
    photoCaption: '96-well real-time qPCR thermal cycler displaying live exponential amplification curves and optical plate.',
    operatingRange: '5-channel excitation/emission (450 – 680 nm) · 9-log linear dynamic range',
    precisionSpec: '± 0.1°C block uniformity · resolves 1.5-fold template copy differences',
    sampleFormat: '10 – 25 µL reactions in white-walled optical 96-well qPCR microplates',
    calibrationInterval: 'Annual optical ROI / pure-dye spectral calibration (FAM, HEX, ROX, Cy5)',
    complianceStandard: 'MIQE Guidelines · ISO 20395',
    references: [
      'Bustin S.A. et al. The MIQE Guidelines: Minimum Information for Publication of Quantitative Real-Time PCR Experiments. Clin. Chem. 55:611–622.',
      'Livak K.J. & Schmittgen T.D. Analysis of relative gene expression data using 2^(-ΔΔCT). Methods 25:402–408.',
    ],
  },
  'gel-electrophoresis-system': {
    visualMode: 'photo',
    photoCaption: 'Submarine electrophoresis tank with resolved Bromophenol Blue tracking bands and programmable 100 V DC power supply.',
    operatingRange: '10 – 300 V DC constant voltage · 100 bp – 20 kb (agarose) · 10 – 250 kDa (PAGE)',
    precisionSpec: '5 V/cm field gradient · ± 1 V regulated output stability',
    sampleFormat: '5 – 25 µL DNA/protein sample mixed with 6× glycerol or Laemmli buffer',
    calibrationInterval: 'Annual DC power supply load check & platinum electrode integrity check',
    complianceStandard: 'IEC 61010-1 Electrical Safety',
    references: [
      'Sambrook J. & Russell D.W. Gel Electrophoresis of DNA and Pulsed-Field Agarose Gel Electrophoresis.',
      'Laemmli U.K. Cleavage of structural proteins during assembly of the head of bacteriophage T4. Nature 227:680–685.',
    ],
  },
  'laminar-air-flow': {
    visualMode: 'cad-blueprint',
    photoCaption: 'Horizontal laminar airflow clean bench engineering schematic showing pre-filter, blower plenum, and ISO Class 5 H14 HEPA diffuser.',
    operatingRange: '0.45 m/s (± 20%) laminar face velocity · 254 nm UV-C surface decontamination',
    precisionSpec: '99.97% particle arrestance at 0.3 µm MPPS (H14 HEPA filtration)',
    sampleFormat: 'Non-pathogenic microbial agar plates, plant explants, sterile media vessels',
    calibrationInterval: 'Annual DOP/PAO HEPA integrity leak scan & hot-wire anemometer test',
    complianceStandard: 'ISO 14644-1 Class 5 (Class 100)',
    references: [
      'CDC / NIH. Biosafety in Microbiological and Biomedical Laboratories (BMBL). 6th Ed.',
      'ISO 14644-1: Cleanrooms and associated controlled environments.',
    ],
  },
  'autoclave': {
    visualMode: 'photo',
    photoCaption: 'Vertical stainless-steel laboratory steam autoclave at 121.0°C / 15 psi with radial locking clamps and taped borosilicate flasks.',
    operatingRange: '105°C – 134°C · 0 – 30 psi (15 psi / 103 kPa standard at 121°C)',
    precisionSpec: '± 0.5°C chamber thermal uniformity · validated F0 ≥ 15 min',
    sampleFormat: 'Autoclavable borosilicate bottles (caps ½-turn open) & PP biohazard bags',
    calibrationInterval: 'Monthly Geobacillus stearothermophilus spore strip & annual pressure gauge test',
    complianceStandard: 'ASME BPVC Sec. VIII · EN 285',
    references: [
      'Russell A.D., Hugo W.B., Ayliffe G.A.J. Principles and Practice of Disinfection, Preservation and Sterilization. Blackwell.',
      'USP <1229.1> Steam Sterilization by Direct Contact.',
    ],
  },
  'biosafety-cabinet': {
    visualMode: 'cad-blueprint',
    photoCaption: 'Class II Type A2 biological safety cabinet airflow CAD schematic showing 70% HEPA recirculation, 30% exhaust, and 0.51 m/s front barrier.',
    operatingRange: 'Inflow velocity ≥ 0.51 m/s (100 fpm) · Downflow 0.30 m/s · 70/30 recirculation',
    precisionSpec: 'H14 HEPA 99.995% efficiency at MPPS · negative pressure outer plenum wrap',
    sampleFormat: 'BSL-2 / BSL-3 mammalian cell lines, viral vectors, infectious clinical specimens',
    calibrationInterval: 'Annual NSF/ANSI 49 field certification (PAO leak, inflow/downflow, smoke test)',
    complianceStandard: 'NSF/ANSI 49 · EN 12469 Class II',
    references: [
      'NSF/ANSI Standard 49: Biosafety Cabinetry: Design, Construction, Performance, and Field Certification.',
      'WHO Laboratory Biosafety Manual. 4th Ed., World Health Organization.',
    ],
  },
  'elisa-reader': {
    visualMode: 'photo',
    photoCaption: '96-well microplate absorbance ELISA reader with motorized tray displaying yellow/blue TMB substrate plate and 450 nm OD matrix.',
    operatingRange: '340 – 850 nm filter/monochromator · 0.000 – 4.000 OD across 96 wells',
    precisionSpec: '± 1.0% + 0.010 OD linearity · 6-second full-plate read speed',
    sampleFormat: 'Flat-bottom optically clear 96-well polystyrene immunoplates (100 – 300 µL/well)',
    calibrationInterval: 'Annual NIST-traceable neutral-density optical verification plate test',
    complianceStandard: 'FDA 21 CFR Part 11 · ISO 13485',
    references: [
      'Wild D. (Ed.) The Immunoassay Handbook: Theory and Applications of Ligand Binding, ELISA and Related Techniques. 4th Ed., Elsevier.',
      'Engvall E. & Perlmann P. Enzyme-linked immunosorbent assay (ELISA). Immunochemistry 8:871–874.',
    ],
  },
  'fluorescence-microscope': {
    visualMode: 'photo',
    photoCaption: 'Inverted epifluorescence research microscope with Plan-Apochromat turret and side-port sCMOS camera on optical table.',
    operatingRange: '405 nm (DAPI), 488 nm (GFP/FITC), 561 nm (mCherry), 640 nm (Cy5) · 10× – 100× Oil',
    precisionSpec: 'Abbe lateral resolution ~210 nm (NA 1.45 oil immersion at 520 nm)',
    sampleFormat: 'No. 1.5 borosilicate glass coverslips (0.17 mm thickness) or glass-bottom dishes',
    calibrationInterval: 'Semi-annual TetraSpeck fluorescent bead PSF & laser power meter check',
    complianceStandard: 'ISO 19012 Optical Microscopy',
    references: [
      'Lichtman J.W. & Conchello J.A. Fluorescence microscopy. Nature Methods 2:910–919.',
      'Pawley J.B. Handbook of Biological Confocal Microscopy. 3rd Ed., Springer.',
    ],
  },
  'electron-microscope': {
    visualMode: 'photo',
    photoCaption: 'High-voltage Transmission Electron Microscope (TEM) electromagnetic vacuum column and dual-monitor cryo-imaging workstation.',
    operatingRange: '80 – 300 kV accelerating potential · 10^-7 Pa column vacuum · 50× – 1,000,000×',
    precisionSpec: 'Sub-nanometer point resolution (~0.14 nm TEM · λ = 0.00251 nm at 200 kV)',
    sampleFormat: '60 – 80 nm ultrathin resin sections or cryo-vitrified sample on 3 mm copper grids',
    calibrationInterval: 'Quarterly gold-lattice magnification standard & stigmator Thon-ring alignment',
    complianceStandard: 'ISO 29301 Microbeam Analysis',
    references: [
      'Williams D.B. & Carter C.B. Transmission Electron Microscopy: A Textbook for Materials Science. 2nd Ed., Springer.',
      'Reimer L. & Kohl H. Transmission Electron Microscopy: Physics of Image Formation. Springer.',
    ],
  },
  'bioreactor': {
    visualMode: 'photo',
    photoCaption: '3-liter borosilicate stirred-tank bioreactor with stainless headplate, DO/pH probes, and peristaltic acid-base pumps.',
    operatingRange: '1.0 – 10.0 L working volume · 50 – 1,200 RPM · 0.5 – 2.0 vvm sparging',
    precisionSpec: '± 0.1°C PID thermal control · ± 0.05 pH · ± 1% DO cascade control',
    sampleFormat: 'Sterile microbial broth (LB, Terrific Broth) or serum-free CHO mammalian media',
    calibrationInterval: 'Pre-run pH 2-point & polarized DO (0% N₂ / 100% air) calibration per batch',
    complianceStandard: 'ASME BPE · FDA cGMP Ready',
    references: [
      'Doran P.M. Bioprocess Engineering Principles. 2nd Ed., Academic Press.',
      'Shuler M.L. & Kargi F. Bioprocess Engineering: Basic Concepts. 3rd Ed., Prentice Hall.',
    ],
  },
  'incubator': {
    visualMode: 'photo',
    photoCaption: 'Cell culture CO₂ incubator at 37.0°C and 5.0% CO₂ showing heated inner glass door, humidity pan, and DMEM T-75 flasks.',
    operatingRange: 'Ambient + 4°C to 50.0°C · 0.1 – 20.0% CO₂ · ≥ 95% relative humidity',
    precisionSpec: '± 0.1°C thermal stability · ± 0.1% IR CO₂ gas accuracy',
    sampleFormat: 'Vented T-25 / T-75 / T-175 tissue culture flasks and multiwell cell plates',
    calibrationInterval: 'Monthly independent handheld IR CO₂ analyzer & NIST thermometer check',
    complianceStandard: 'ISO 13485 · GMP Grade A/B Support',
    references: [
      'Freshney R.I. Culture of Animal Cells: A Manual of Basic Technique and Specialized Applications. 7th Ed., Wiley-Blackwell.',
    ],
  },
  'rheometer': {
    visualMode: 'cad-blueprint',
    photoCaption: 'Mechanical CAD cross-section of air-bearing drag-cup rheometer, optical angular encoder, and 1° cone-and-plate Peltier stage.',
    operatingRange: '0.5 nN·m – 200 mN·m torque · 0.001 – 100 Hz oscillation · −40°C to +200°C',
    precisionSpec: 'Sub-nanoradian optical encoder · ± 0.01°C Peltier plate stability',
    sampleFormat: '50 – 500 µL hydrogel, bio-ink, or protein formulation in cone-and-plate geometry',
    calibrationInterval: 'Semi-annual NIST traceable silicone viscosity oil standard check (6.0 bar air)',
    complianceStandard: 'ISO 3219 · ASTM D7175',
    references: [
      'Macosko C.W. Rheology: Principles, Measurements, and Applications. Wiley-VCH.',
      'Mezger T.G. The Rheology Handbook. 5th Ed., Vincentz Network.',
    ],
  },
  '3d-bioprinter': {
    visualMode: 'cad-blueprint',
    photoCaption: 'Engineering CAD schematic of 3-axis Cartesian bioprinter gantry, pneumatic temperature-controlled extruder, and 405 nm curing ring.',
    operatingRange: '5 µm XY precision · 0 – 700 kPa pneumatic extrusion · 365 / 405 nm LED curing',
    precisionSpec: '2.5 µm Z-axis step resolution · 4°C – 65°C temperature-controlled nozzle',
    sampleFormat: 'Cell-laden hydrogels (GelMA, Alginate, Collagen) in sterile 3 mL luer syringes',
    calibrationInterval: 'Pre-print 3-point bed probe leveling & laser/LED radiometer irradiance check',
    complianceStandard: 'ASTM F2792 Additive Tissue Biofabrication',
    references: [
      'Murphy S.V. & Atala A. 3D bioprinting of tissues and organs. Nature Biotechnology 32:773–785.',
      'Groll J. et al. Biofabrication: reappraising the definition of an evolving field. Biofabrication 8:013001.',
    ],
  },
  'cd-spectrometer': {
    visualMode: 'cad-blueprint',
    photoCaption: 'Chiroptical ray-path CAD schematic showing N₂-purged 150 W Xenon lamp, double prism, 50 kHz PEM crystal, and L/R circular polarization.',
    operatingRange: '163 – 900 nm (Far-UV peptide 190 – 250 nm) · ± 2,000 mdeg ellipticity',
    precisionSpec: '± 0.1 nm wavelength precision · 50 kHz photoelastic modulator lock-in',
    sampleFormat: '0.1 – 1.0 mg/mL protein in 10 mM chloride-free phosphate buffer (0.1 – 1 mm cell)',
    calibrationInterval: 'Monthly (+)-10-camphorsulfonic acid (CSA) 290.5 nm ellipticity standard',
    complianceStandard: 'ISO 17025 Chiroptical Validation',
    references: [
      'Kelly S.M., Jess T.J., Price N.C. How to study proteins by circular dichroism. Biochim. Biophys. Acta 1751:119–139.',
      'Greenfield N.J. Using circular dichroism spectra to estimate protein secondary structure. Nature Protocols 1:2876–2890.',
    ],
  },
};
