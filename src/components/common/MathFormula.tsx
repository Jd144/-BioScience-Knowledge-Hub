import React, { useMemo } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  formula: string;
  displayMode?: boolean;
  className?: string;
}

const KNOWN_FORMULA_MAP: Record<string, string> = {
  'E = (RT / zF) * ln([Ion]_out / [Ion]_in)':
    String.raw`E = \frac{RT}{zF}\ln\left(\frac{[\mathrm{Ion}]_{\mathrm{out}}}{[\mathrm{Ion}]_{\mathrm{in}}}\right)`,
  'v0 = (Vmax * [S]) / (Km + [S])':
    String.raw`v_0 = \frac{V_{\max}[S]}{K_m + [S]}`,
  'pH = pKa + log([A-] / [HA])':
    String.raw`\mathrm{pH} = \mathrm{p}K_a + \log_{10}\left(\frac{[\mathrm{A}^-]}{[\mathrm{HA}]}\right)`,
  'pH = pKa + log₁₀([Conjugate Base A⁻] / [Weak Acid HA])':
    String.raw`\mathrm{pH} = \mathrm{p}K_a + \log_{10}\left(\frac{[\mathrm{A}^-]}{[\mathrm{HA}]}\right)`,
  'p^2 + 2pq + q^2 = 1 ; p + q = 1':
    String.raw`p^2 + 2pq + q^2 = 1,\quad p + q = 1`,
  'RF (%) = (Number of Recombinants / Total Progeny) * 100':
    String.raw`\mathrm{RF}\;(\%) = \frac{\text{Recombinants}}{\text{Total Progeny}} \times 100`,
  'Lk = Tw + Wr':
    String.raw`Lk = Tw + Wr`,
  'ln(X_t / X_0) = mu * t ; td = ln(2) / mu = 0.693 / mu':
    String.raw`\ln\left(\frac{X_t}{X_0}\right) = \mu t,\quad t_d = \frac{\ln 2}{\mu} = \frac{0.693}{\mu}`,
  'r / [L] = n * Ka - r * Ka':
    String.raw`\frac{r}{[L]} = n K_a - r K_a`,
  'Tm = 2 * (A + T) + 4 * (G + C)  (for oligonucleotides < 20 bp)':
    String.raw`T_m = 2(A + T) + 4(G + C)\quad (\text{oligonucleotides} < 20\text{ bp})`,
  'Tm (°C) = 2(A + T) + 4(G + C)  |  MW (g/mol) = Σ(Nucleotide Weights)':
    String.raw`T_m\;({}^\circ\mathrm{C}) = 2(A+T) + 4(G+C) \;\mid\; MW = \sum \text{Nucleotide Weights}`,
  'mu = (mu_max * S) / (Ks + S)':
    String.raw`\mu = \frac{\mu_{\max}\,S}{K_s + S}`,
  'OTR = kLa * (C* - CL)':
    String.raw`\mathrm{OTR} = k_L a\,(C^* - C_L)`,
  'E = K * m * n * e^(-lambda * S)':
    String.raw`E = K\,m\,n\,e^{-\lambda S}`,
  'Viability (%) = (Total Viable Cells (Unstained) / Total Cells) * 100':
    String.raw`\mathrm{Viability}\;(\%) = \frac{\text{Viable Cells (Unstained)}}{\text{Total Cells}} \times 100`,
  'Risk = Severity of Hazard * Likelihood of Exposure':
    String.raw`\mathrm{Risk} = \text{Severity of Hazard} \times \text{Likelihood of Exposure}`,
  'Vm = (RT / F) * ln( (P_K[K+]o + P_Na[Na+]o + P_Cl[Cl-]i) / (P_K[K+]i + P_Na[Na+]i + P_Cl[Cl-]o) )':
    String.raw`V_m = \frac{RT}{F}\ln\left(\frac{P_K[\mathrm{K}^+]_o + P_{Na}[\mathrm{Na}^+]_o + P_{Cl}[\mathrm{Cl}^-]_i}{P_K[\mathrm{K}^+]_i + P_{Na}[\mathrm{Na}^+]_i + P_{Cl}[\mathrm{Cl}^-]_o}\right)`,
  '1 / v0 = (Km / Vmax) * (1 / [S]) + (1 / Vmax)':
    String.raw`\frac{1}{v_0} = \left(\frac{K_m}{V_{\max}}\right)\frac{1}{[S]} + \frac{1}{V_{\max}}`,
  '[S] / v0 = (1 / Vmax) * [S] + (Km / Vmax)':
    String.raw`\frac{[S]}{v_0} = \frac{1}{V_{\max}}[S] + \frac{K_m}{V_{\max}}`,
  'w = -0.5 * ln(1 - 2 * RF)':
    String.raw`w = -0.5\,\ln(1 - 2\,\mathrm{RF})`,
  'w = 0.25 * ln((1 + 2 * RF) / (1 - 2 * RF))':
    String.raw`w = 0.25\,\ln\left(\frac{1 + 2\,\mathrm{RF}}{1 - 2\,\mathrm{RF}}\right)`,
  'Mass (g) = Molarity (mol/L) × Volume (L) × Molecular Weight (g/mol)':
    String.raw`\mathrm{Mass}\;(\mathrm{g}) = M\;(\mathrm{mol/L}) \times V\;(\mathrm{L}) \times MW\;(\mathrm{g/mol})`,
  'Normality (N) = Molarity (M) × Valence Factor (n)':
    String.raw`\mathrm{Normality}\;(N) = \mathrm{Molarity}\;(M) \times n`,
  'C1 × V1 = C2 × V2  ⟹  V1 = (C2 × V2) / C1':
    String.raw`C_1 V_1 = C_2 V_2 \implies V_1 = \frac{C_2 V_2}{C_1}`,
  '% (w/v) = [Mass (g) / Volume (mL)] × 100':
    String.raw`\%\;(w/v) = \frac{\mathrm{Mass}\;(\mathrm{g})}{\mathrm{Volume}\;(\mathrm{mL})} \times 100`,
  'RCF (g) = 1.118 × 10⁻⁵ × r (cm) × (RPM)²':
    String.raw`\mathrm{RCF}\;(g) = 1.118 \times 10^{-5} \times r\;(\mathrm{cm}) \times (\mathrm{RPM})^2`,
  'Concentration (μg/mL) = A260 × Extinction Factor (50 for dsDNA, 40 for RNA) × Dilution Factor':
    String.raw`C\;(\mu\mathrm{g/mL}) = A_{260} \times \text{Extinction Factor}\;(50_{\mathrm{dsDNA}},\,40_{\mathrm{RNA}}) \times \text{Dilution Factor}`,
  'c = A / (ε × l)  [A = Absorbance, ε = Molar Extinction Coeff, l = 1 cm pathlength]':
    String.raw`c = \frac{A}{\varepsilon \cdot l} \quad (l = 1\;\mathrm{cm})`,
  'f_CDK1 = (k_act * Cdc25) / (k_act * Cdc25 + k_inh * Wee1)':
    String.raw`f_{\mathrm{CDK1}} = \frac{k_{\mathrm{act}}\,[\mathrm{Cdc25}]}{k_{\mathrm{act}}\,[\mathrm{Cdc25}] + k_{\mathrm{inh}}\,[\mathrm{Wee1}]}`,
  'd[CycB]/dt = k_syn - k_deg * [APC/C^Cdc20] * [CycB]':
    String.raw`\frac{\mathrm{d}[\mathrm{CycB}]}{\mathrm{d}t} = k_{\mathrm{syn}} - k_{\mathrm{deg}}\,[\mathrm{APC/C}^{\mathrm{Cdc20}}]\,[\mathrm{CycB}]`,
  'J = -P * ([C]_in - [C]_out)':
    String.raw`J = -P\left([\mathrm{C}]_{\mathrm{in}} - [\mathrm{C}]_{\mathrm{out}}\right)`,
  'ΔG_app = ΔG_lip + ΔG_sec':
    String.raw`\Delta G_{\mathrm{app}} = \Delta G_{\mathrm{lip}} + \Delta G_{\mathrm{sec}}`,
  'θ = [L] / (Kd + [L])':
    String.raw`\theta = \frac{[L]}{K_d + [L]}`,
};

function convertFormulaToLatex(raw: string): string {
  const trimmed = raw.trim();
  if (KNOWN_FORMULA_MAP[trimmed]) {
    return KNOWN_FORMULA_MAP[trimmed];
  }

  return trimmed
    .replace(/×/g, String.raw`\times `)
    .replace(/\*/g, String.raw`\cdot `)
    .replace(/⟹|=>/g, String.raw`\implies `)
    .replace(/ΔG‡/g, String.raw`\Delta G^{\ddagger}`)
    .replace(/ΔG/g, String.raw`\Delta G`)
    .replace(/ΔH/g, String.raw`\Delta H`)
    .replace(/ΔS/g, String.raw`\Delta S`)
    .replace(/ΔΨ/g, String.raw`\Delta \Psi`)
    .replace(/θ/g, String.raw`\theta `)
    .replace(/λ|lambda/g, String.raw`\lambda`)
    .replace(/μ|mu/g, String.raw`\mu`)
    .replace(/ε/g, String.raw`\varepsilon`)
    .replace(/Σ/g, String.raw`\sum`)
    .replace(/₁₀/g, '_{10}')
    .replace(/⁻⁵/g, '^{-5}')
    .replace(/⁻/g, '^{-}')
    .replace(/²/g, '^{2}')
    .replace(/°C/g, String.raw`^\circ\mathrm{C}`)
    .replace(/\bv0\b/g, 'v_0')
    .replace(/\bVmax\b/g, 'V_{\\max}')
    .replace(/\bKm\b/g, 'K_m')
    .replace(/\bKd\b/g, 'K_d')
    .replace(/\bpKa\b/g, '\\mathrm{p}K_a')
    .replace(/\bpH\b/g, '\\mathrm{pH}')
    .replace(/\bC1\b/g, 'C_1')
    .replace(/\bC2\b/g, 'C_2')
    .replace(/\bV1\b/g, 'V_1')
    .replace(/\bV2\b/g, 'V_2')
    .replace(/\bA260\b/g, 'A_{260}')
    .replace(/\bA280\b/g, 'A_{280}')
    .replace(/\bkLa\b/g, 'k_L a');
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  formula,
  displayMode = false,
  className = '',
}) => {
  const html = useMemo(() => {
    const latex = convertFormulaToLatex(formula);
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      output: 'html',
    });
  }, [formula, displayMode]);

  return (
    <span
      className={`katex-formula inline-block max-w-full align-middle leading-normal py-1 ${className}`}
      aria-label={formula}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
