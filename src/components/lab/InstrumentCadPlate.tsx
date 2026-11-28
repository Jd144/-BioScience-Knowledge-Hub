import React from 'react';

interface InstrumentCadPlateProps {
  slug: string;
  title: string;
  modelDesignation: string;
}

export const InstrumentCadPlate: React.FC<InstrumentCadPlateProps> = ({
  slug,
  title,
  modelDesignation,
}) => {
  return (
    <div className="w-full h-full bg-slate-50 flex flex-col items-center justify-center p-4 select-none">
      {slug === 'micropipette' && (
        <svg viewBox="0 0 600 420" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cad-grid-pip" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#cad-grid-pip)" />
          <text x="24" y="34" fill="#1e293b" fontSize="13" fontWeight="bold" fontFamily="monospace">
            CAD PLATE · ISO 8655-2 AIR-DISPLACEMENT MICROPIPETTE
          </text>

          {/* Horizontal Cutaway Assembly */}
          <g transform="translate(40, 145)">
            {/* Plunger Cap & Rod */}
            <rect x="0" y="25" width="44" height="50" rx="6" fill="#1d4ed8" stroke="#0f172a" strokeWidth="2" />
            <rect x="44" y="42" width="110" height="16" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
            {/* Ergonomic Handle & Finger Hook */}
            <path d="M 75 18 Q 55 18 55 0 L 95 0 L 110 22 L 290 22 L 305 32 L 305 68 L 290 78 L 110 78 L 75 78 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
            {/* Spring Chamber */}
            <path d="M 115 44 L 125 36 L 135 64 L 145 36 L 155 64 L 165 36 L 175 50" stroke="#475569" strokeWidth="2" />
            {/* Digital Volume Counter */}
            <rect x="190" y="34" width="76" height="32" rx="4" fill="#0f172a" />
            <text x="228" y="55" fill="#93c5fd" fontSize="15" fontWeight="bold" fontFamily="monospace" textAnchor="middle">100.0</text>
            <text x="228" y="96" fill="#475569" fontSize="10" fontFamily="monospace" textAnchor="middle">Micrometer (µL)</text>
            {/* Piston & Air Cushion Shaft */}
            <rect x="305" y="38" width="125" height="24" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
            <rect x="360" y="41" width="6" height="18" fill="#0f172a" />
            {/* Disposable Tip Cone & Liquid Column */}
            <polygon points="430,38 518,47 518,53 430,62" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.8" />
            <polygon points="478,43 518,47 518,53 478,57" fill="#0284c7" fillOpacity="0.65" />
          </g>

          {/* Callouts */}
          <line x1="62" y1="168" x2="62" y2="115" stroke="#1d4ed8" strokeWidth="1.2" />
          <text x="62" y="106" fill="#1e293b" fontSize="11" fontWeight="bold" textAnchor="middle">1. Two-Stop Plunger</text>

          <line x1="268" y1="167" x2="268" y2="115" stroke="#1d4ed8" strokeWidth="1.2" />
          <text x="268" y="106" fill="#1e293b" fontSize="11" fontWeight="bold" textAnchor="middle">2. Digital Drum</text>

          <line x1="403" y1="183" x2="403" y2="115" stroke="#1d4ed8" strokeWidth="1.2" />
          <text x="403" y="106" fill="#1e293b" fontSize="11" fontWeight="bold" textAnchor="middle">3. PTFE Seal Piston</text>

          <line x1="518" y1="208" x2="518" y2="290" stroke="#0284c7" strokeWidth="1.2" />
          <text x="518" y="306" fill="#0369a1" fontSize="11" fontWeight="bold" textAnchor="middle">4. Calibrated Air Cushion + Liquid</text>

          <text x="300" y="388" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
            First Stop = Exact Volume · Second Stop = Blowout Purge
          </text>
        </svg>
      )}

      {slug === 'laminar-air-flow' && (
        <svg viewBox="0 0 600 420" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cad-grid-laf" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#cad-grid-laf)" />
          <text x="24" y="34" fill="#1e293b" fontSize="13" fontWeight="bold" fontFamily="monospace">
            CAD PLATE · HORIZONTAL LAMINAR AIR FLOW (ISO CLASS 5)
          </text>

          {/* Stainless Bench Frame Cross-Section */}
          <rect x="65" y="70" width="470" height="275" rx="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
          {/* Rear Blower & Plenum */}
          <rect x="80" y="85" width="90" height="245" fill="#f1f5f9" stroke="#475569" strokeWidth="1.5" />
          <circle cx="125" cy="275" r="30" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />
          <text x="125" y="279" fill="#0f172a" fontSize="10" fontWeight="bold" textAnchor="middle">Blower</text>
          <rect x="85" y="315" width="80" height="10" fill="#94a3b8" />
          <text x="125" y="110" fill="#334155" fontSize="10" fontWeight="bold" textAnchor="middle">Pre-Filter</text>

          {/* Deep-Pleat H14 HEPA Filter */}
          <rect x="175" y="95" width="32" height="190" fill="#dbeafe" stroke="#1d4ed8" strokeWidth="2" />
          <path d="M 179 102 L 203 114 L 179 126 L 203 138 L 179 150 L 203 162 L 179 174 L 203 186 L 179 198 L 203 210 L 179 222 L 203 234 L 179 246 L 203 258 L 179 270" stroke="#1d4ed8" strokeWidth="1.5" />
          <text x="191" y="302" fill="#1d4ed8" fontSize="10" fontWeight="bold" textAnchor="middle">HEPA H14</text>

          {/* Parallel Laminar Streamlines */}
          {[125, 160, 195, 230, 265].map((y) => (
            <g key={y}>
              <line x1="215" y1={y} x2="505" y2={y} stroke="#0284c7" strokeWidth="2" />
              <polygon points={`505,${y - 4} 515,${y} 505,${y + 4}`} fill="#0284c7" />
            </g>
          ))}

          {/* Workbed & UV Lamp */}
          <rect x="210" y="285" width="310" height="14" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="275" y="82" width="170" height="8" rx="4" fill="#a855f7" />
          <text x="360" y="102" fill="#7e22ce" fontSize="10" fontWeight="bold" textAnchor="middle">254 nm UV-C Sterilization Lamp</text>
          <text x="360" y="318" fill="#334155" fontSize="11" fontWeight="bold" textAnchor="middle">0.45 m/s Unidirectional Sterile Air Zone</text>
          <text x="300" y="388" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
            Product Protection Only · 99.97% Arrestance at 0.3 µm
          </text>
        </svg>
      )}

      {slug === 'biosafety-cabinet' && (
        <svg viewBox="0 0 600 420" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cad-grid-bsc" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#cad-grid-bsc)" />
          <text x="24" y="34" fill="#1e293b" fontSize="13" fontWeight="bold" fontFamily="monospace">
            CAD PLATE · CLASS II TYPE A2 BIOSAFETY CABINET (NSF/ANSI 49)
          </text>

          {/* Outer Containment Shell */}
          <rect x="90" y="60" width="420" height="295" rx="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />

          {/* Exhaust HEPA Top */}
          <rect x="295" y="65" width="135" height="28" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
          <text x="362" y="83" fill="#92400e" fontSize="10" fontWeight="bold" textAnchor="middle">30% Exhaust HEPA</text>
          <path d="M 362 60 L 362 42" stroke="#d97706" strokeWidth="2.5" />
          <polygon points="357,46 362,36 367,46" fill="#d97706" />

          {/* Supply Downflow HEPA */}
          <rect x="130" y="130" width="270" height="26" fill="#dbeafe" stroke="#1d4ed8" strokeWidth="2" />
          <text x="265" y="147" fill="#1e3a8a" fontSize="10" fontWeight="bold" textAnchor="middle">Supply HEPA Filter (70% Recirculated)</text>

          {/* Vertical Downflow Arrows */}
          {[165, 215, 265, 315, 365].map((x) => (
            <g key={x}>
              <line x1={x} y1="164" x2={x} y2="265" stroke="#0284c7" strokeWidth="1.8" />
              <polygon points={`${x - 4},262 ${x},270 ${x + 4},262`} fill="#0284c7" />
            </g>
          ))}

          {/* Sash & Front Inward Air Curtain */}
          <rect x="442" y="95" width="8" height="150" fill="#38bdf8" fillOpacity="0.4" stroke="#0f172a" strokeWidth="1.5" />
          <text x="476" y="180" fill="#0f172a" fontSize="10" fontWeight="bold" textAnchor="middle">Sash 8"</text>
          {/* Inward Air Barrier */}
          <line x1="535" y1="278" x2="425" y2="278" stroke="#059669" strokeWidth="2.5" />
          <polygon points="430,273 420,278 430,283" fill="#059669" />
          <text x="530" y="264" fill="#047857" fontSize="10" fontWeight="bold" textAnchor="end">Inflow ≥ 0.51 m/s</text>

          {/* Work Grille + Rear Negative Plenum */}
          <rect x="130" y="280" width="280" height="12" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="102" y="95" width="20" height="235" fill="#fee2e2" stroke="#dc2626" strokeWidth="1.2" />
          <text x="112" y="220" fill="#991b1b" fontSize="9" fontWeight="bold" textAnchor="middle" transform="rotate(-90 112 220)">
            Negative Plenum
          </text>

          <text x="300" y="388" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
            Triple Protection: Personnel · Product · Environment
          </text>
        </svg>
      )}

      {slug === 'rheometer' && (
        <svg viewBox="0 0 600 420" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cad-grid-rheo" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#cad-grid-rheo)" />
          <text x="24" y="34" fill="#1e293b" fontSize="13" fontWeight="bold" fontFamily="monospace">
            CAD PLATE · AIR-BEARING ROTATIONAL / OSCILLATORY RHEOMETER
          </text>

          {/* Stand Frame */}
          <rect x="95" y="70" width="60" height="275" rx="6" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2" />
          <rect x="75" y="325" width="440" height="26" rx="4" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />
          <rect x="155" y="75" width="250" height="44" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />

          {/* Drag-Cup Motor & Air Bearing */}
          <rect x="285" y="119" width="76" height="65" fill="#dbeafe" stroke="#1d4ed8" strokeWidth="2" />
          <text x="323" y="148" fill="#1e3a8a" fontSize="10" fontWeight="bold" textAnchor="middle">Air Bearing</text>
          <text x="323" y="164" fill="#1e3a8a" fontSize="9" fontFamily="monospace" textAnchor="middle">&lt; 1 nN·m Friction</text>

          {/* Measuring Shaft + Cone Geometry */}
          <rect x="317" y="184" width="12" height="58" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />
          <polygon points="245,248 401,248 323,259" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />
          <text x="425" y="250" fill="#0f172a" fontSize="10" fontWeight="bold">40 mm Titanium 1° Cone</text>

          {/* Sample Gap Layer */}
          <polygon points="245,260 401,260 401,266 245,266" fill="#0284c7" fillOpacity="0.65" />
          <text x="425" y="268" fill="#0369a1" fontSize="10" fontWeight="bold">Hydrogel / Fluid (52 µL)</text>

          {/* Peltier Lower Thermal Plate */}
          <rect x="235" y="266" width="176" height="24" rx="3" fill="#0f172a" />
          <text x="323" y="282" fill="#fcd34d" fontSize="10" fontFamily="monospace" textAnchor="middle">Peltier Stage (−40°C to 200°C)</text>
          <rect x="275" y="290" width="96" height="35" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.5" />

          <text x="300" y="388" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
            Outputs: Viscosity (η) · Storage Modulus (G&apos;) · Loss Modulus (G&apos;&apos;)
          </text>
        </svg>
      )}

      {slug === '3d-bioprinter' && (
        <svg viewBox="0 0 600 420" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cad-grid-bio" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#cad-grid-bio)" />
          <text x="24" y="34" fill="#1e293b" fontSize="13" fontWeight="bold" fontFamily="monospace">
            CAD PLATE · 3-AXIS EXTRUSION & PHOTOPOLYMERIZATION BIOPRINTER
          </text>

          {/* Enclosure Frame */}
          <rect x="85" y="65" width="430" height="285" rx="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
          {/* X-Axis Gantry Beam */}
          <rect x="105" y="95" width="390" height="16" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
          <text x="125" y="88" fill="#475569" fontSize="10" fontFamily="monospace">Cartesian XYZ Stepper Gantry (5 µm)</text>

          {/* Pneumatic Syringe Printhead */}
          <rect x="265" y="88" width="70" height="110" rx="4" fill="#f1f5f9" stroke="#0f172a" strokeWidth="2" />
          <rect x="283" y="108" width="34" height="72" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
          <line x1="300" y1="62" x2="300" y2="108" stroke="#1d4ed8" strokeWidth="3" />
          <text x="365" y="76" fill="#1d4ed8" fontSize="10" fontWeight="bold">Pneumatic Air (15–35 kPa)</text>
          {/* Conical Nozzle */}
          <polygon points="292,180 308,180 302,216 298,216" fill="#475569" />

          {/* 405nm Photocrosslinking Beams */}
          <polygon points="274,200 284,200 295,250 285,250" fill="#6366f1" fillOpacity="0.3" />
          <polygon points="316,200 326,200 315,250 305,250" fill="#6366f1" fillOpacity="0.3" />
          <text x="415" y="215" fill="#4338ca" fontSize="10" fontWeight="bold">405 nm LED Crosslink</text>

          {/* Printed Lattice Construct on Petri Stage */}
          <rect x="180" y="252" width="240" height="14" rx="2" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={235 + i * 28} y="232" width="18" height="18" rx="3" fill="#0ea5e9" fillOpacity="0.4" stroke="#0369a1" strokeWidth="1.5" />
          ))}
          <rect x="145" y="266" width="310" height="22" fill="#0f172a" />
          <text x="300" y="281" fill="#93c5fd" fontSize="10" fontFamily="monospace" textAnchor="middle">Temperature-Controlled Print Bed</text>

          <text x="300" y="388" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
            Cell-Laden GelMA / Alginate Bio-Ink · Pore Diameter 150–300 µm
          </text>
        </svg>
      )}

      {slug === 'cd-spectrometer' && (
        <svg viewBox="0 0 600 420" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="cad-grid-cd" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="420" fill="url(#cad-grid-cd)" />
          <text x="24" y="34" fill="#1e293b" fontSize="13" fontWeight="bold" fontFamily="monospace">
            CAD PLATE · CIRCULAR DICHROISM (CD) CHIROPTICAL BENCH
          </text>

          {/* Optical Bench Rail */}
          <rect x="35" y="245" width="530" height="16" fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />

          {/* 1. N2 Purged Xenon Source */}
          <rect x="48" y="135" width="90" height="110" rx="6" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
          <circle cx="93" cy="185" r="22" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
          <text x="93" y="189" fill="#92400e" fontSize="10" fontWeight="bold" textAnchor="middle">150W Xe</text>
          <text x="93" y="122" fill="#0369a1" fontSize="10" fontWeight="bold" textAnchor="middle">N₂ Purge ≥ 5 L/m</text>

          {/* 2. Double-Prism Monochromator */}
          <polygon points="175,220 225,220 200,150" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
          <text x="200" y="138" fill="#1e293b" fontSize="10" fontWeight="bold" textAnchor="middle">Prism Mono</text>

          {/* 3. Photoelastic Modulator (50 kHz) */}
          <rect x="265" y="145" width="52" height="100" rx="4" fill="#dbeafe" stroke="#1d4ed8" strokeWidth="2" />
          <text x="291" y="192" fill="#1e3a8a" fontSize="11" fontWeight="bold" textAnchor="middle">PEM</text>
          <text x="291" y="208" fill="#1e3a8a" fontSize="9" fontFamily="monospace" textAnchor="middle">50 kHz</text>

          {/* Light Ray Path */}
          <line x1="115" y1="185" x2="188" y2="185" stroke="#d97706" strokeWidth="2.5" />
          <line x1="212" y1="185" x2="265" y2="185" stroke="#2563eb" strokeWidth="2.5" />
          <line x1="317" y1="185" x2="395" y2="185" stroke="#7c3aed" strokeWidth="2.5" strokeDasharray="5 3" />

          {/* 4. 0.1 mm Far-UV Quartz Cuvette */}
          <rect x="395" y="150" width="28" height="95" rx="2" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
          <rect x="401" y="160" width="16" height="75" fill="#ede9fe" />
          <text x="409" y="138" fill="#1e293b" fontSize="10" fontWeight="bold" textAnchor="middle">0.1 mm Cell</text>

          {/* 5. PMT + Lock-in Amplifier */}
          <rect x="465" y="145" width="85" height="100" rx="6" fill="#0f172a" />
          <text x="507" y="185" fill="#93c5fd" fontSize="11" fontWeight="bold" fontFamily="monospace" textAnchor="middle">PMT +</text>
          <text x="507" y="202" fill="#93c5fd" fontSize="10" fontFamily="monospace" textAnchor="middle">Lock-In</text>
          <line x1="423" y1="185" x2="465" y2="185" stroke="#7c3aed" strokeWidth="2.5" />

          {/* Secondary Structure Signature Note */}
          <text x="300" y="310" fill="#1e293b" fontSize="11" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
            α-Helix: (−) 208 nm, 222 nm · β-Sheet: (−) 218 nm
          </text>
          <text x="300" y="388" fill="#64748b" fontSize="11" fontFamily="monospace" textAnchor="middle">
            Measures Differential Circular Absorbance: ΔA = A_L − A_R
          </text>
        </svg>
      )}

      <span className="sr-only">
        {title} — {modelDesignation}
      </span>
    </div>
  );
};
