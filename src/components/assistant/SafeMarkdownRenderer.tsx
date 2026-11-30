import React from 'react';

interface SafeMarkdownRendererProps {
  content: string;
  className?: string;
}

const MATH_SYMBOLS: [RegExp, string][] = [
  [/\\Delta/g, 'Δ'],
  [/\\delta/g, 'δ'],
  [/\\alpha/g, 'α'],
  [/\\beta/g, 'β'],
  [/\\gamma/g, 'γ'],
  [/\\mu/g, 'μ'],
  [/\\lambda/g, 'λ'],
  [/\\theta/g, 'θ'],
  [/\\pi/g, 'π'],
  [/\\sigma/g, 'σ'],
  [/\\omega/g, 'ω'],
  [/\\Omega/g, 'Ω'],
  [/\\rightleftharpoons/g, '⇌'],
  [/\\rightarrow|\\to/g, '→'],
  [/\\leftarrow/g, '←'],
  [/\\times/g, '×'],
  [/\\cdot/g, '·'],
  [/\\pm/g, '±'],
  [/\\leq/g, '≤'],
  [/\\geq/g, '≥'],
  [/\\neq/g, '≠'],
  [/\\approx/g, '≈'],
  [/\\infty/g, '∞'],
  [/\\degree/g, '°'],
];

function formatMathTokens(expr: string): string {
  let out = expr.trim();
  for (const [pattern, replacement] of MATH_SYMBOLS) {
    out = out.replace(pattern, replacement);
  }
  out = out.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)');
  out = out.replace(/\\sqrt\{([^}]+)\}/g, '√($1)');
  out = out.replace(/\\text\{([^}]+)\}/g, '$1');
  return out;
}

function isSafeUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Tokenize links, inline code, math ($...$), bold (**...**), italic (*...*), superscripts ^{...}, subscripts _{...}
  const tokenRegex =
    /(\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\$([^$]+)\$|\*\*([^*]+)\*\*|\*([^*\n]+)\*|\^\{([^}]+)\}|_\{([^}]+)\}|\^([0-9+-]+))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const k = `${keyPrefix}-${idx++}`;
    if (match[2] !== undefined && match[3] !== undefined) {
      // Link
      const label = match[2];
      const href = match[3].trim();
      if (isSafeUrl(href)) {
        const external = href.startsWith('http');
        nodes.push(
          <a
            key={k}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="text-teal-700 dark:text-cyan-400 underline underline-offset-2 hover:text-teal-800 dark:hover:text-cyan-300 font-medium break-all"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (match[4] !== undefined) {
      // Inline code
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-teal-800 dark:text-cyan-300 font-mono text-[0.85em] border border-slate-200/70 dark:border-slate-700"
        >
          {match[4]}
        </code>
      );
    } else if (match[5] !== undefined) {
      // Inline math
      nodes.push(
        <span
          key={k}
          className="font-mono text-[0.92em] px-1 py-0.5 rounded bg-teal-50/70 dark:bg-teal-950/40 text-slate-900 dark:text-teal-200"
        >
          {formatMathTokens(match[5])}
        </span>
      );
    } else if (match[6] !== undefined) {
      // Bold
      nodes.push(
        <strong key={k} className="font-semibold text-slate-900 dark:text-white">
          {renderInline(match[6], `${k}-b`)}
        </strong>
      );
    } else if (match[7] !== undefined) {
      // Italic
      nodes.push(
        <em key={k} className="italic">
          {renderInline(match[7], `${k}-i`)}
        </em>
      );
    } else if (match[8] !== undefined || match[10] !== undefined) {
      // Superscript
      nodes.push(
        <sup key={k} className="text-[0.72em] leading-none">
          {match[8] ?? match[10]}
        </sup>
      );
    } else if (match[9] !== undefined) {
      // Subscript
      nodes.push(
        <sub key={k} className="text-[0.72em] leading-none">
          {match[9]}
        </sub>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const SafeMarkdownRenderer: React.FC<SafeMarkdownRendererProps> = ({ content, className = '' }) => {
  if (!content) return null;

  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push(
        <div key={`code-${blocks.length}`} className="my-2 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 text-slate-100">
          {lang && (
            <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-cyan-300 bg-slate-950/60 border-b border-slate-800">
              {lang}
            </div>
          )}
          <pre className="p-2.5 text-xs font-mono overflow-x-auto leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Block equation $$ ... $$
    if (trimmed.startsWith('$$')) {
      const eqLines: string[] = [];
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        eqLines.push(trimmed.slice(2, -2));
        i++;
      } else {
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          eqLines.push(lines[i]);
          i++;
        }
        i++;
      }
      blocks.push(
        <div
          key={`eq-${blocks.length}`}
          className="my-2 px-3 py-2 rounded-lg bg-teal-50/70 dark:bg-slate-800/90 border border-teal-200/70 dark:border-teal-800/60 font-mono text-xs text-slate-900 dark:text-cyan-200 overflow-x-auto text-center"
        >
          {formatMathTokens(eqLines.join(' '))}
        </div>
      );
      continue;
    }

    // Markdown Table (| ... |)
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|/.test(lines[i + 1])) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(line);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div key={`tbl-${blocks.length}`} className="my-2.5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-1.5 font-semibold border-b border-slate-200 dark:border-slate-700">
                    {renderInline(h, `th-${blocks.length}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="bg-white/60 dark:bg-slate-900/50">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 align-top text-slate-700 dark:text-slate-200">
                      {renderInline(r[cIdx] || '', `td-${blocks.length}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const sizeClass =
        level === 1
          ? 'text-sm font-bold mt-2 mb-1'
          : level === 2
          ? 'text-[13px] font-bold mt-2 mb-1'
          : 'text-xs font-bold mt-1.5 mb-0.5';
      blocks.push(
        <div key={`h-${blocks.length}`} className={`${sizeClass} text-slate-900 dark:text-white`}>
          {renderInline(text, `h-${blocks.length}`)}
        </div>
      );
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${blocks.length}`}
          className="my-1.5 pl-3 border-l-2 border-teal-500 text-slate-600 dark:text-slate-300 italic text-xs"
        >
          {renderInline(quoteLines.join(' '), `bq-${blocks.length}`)}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="my-1.5 pl-4 space-y-1 list-disc marker:text-teal-600 dark:marker:text-cyan-400">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ul-${blocks.length}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${blocks.length}`} className="my-1.5 pl-4 space-y-1 list-decimal marker:font-semibold marker:text-teal-700 dark:marker:text-cyan-400">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, `ol-${blocks.length}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('$$') &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('|')
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    blocks.push(
      <p key={`p-${blocks.length}`} className="my-1 leading-relaxed">
        {renderInline(paraLines.join(' '), `p-${blocks.length}`)}
      </p>
    );
  }

  return <div className={`space-y-1 text-[13px] break-words ${className}`}>{blocks}</div>;
};
