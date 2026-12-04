import React from 'react';
import { sanitizeHttpsUrl, sanitizeRichHtml } from '../utils/htmlSanitizer';

interface ArticleMarkdownRendererProps {
  content: string;
  onNavigate?: (path: string) => void;
}

/**
 * Safely renders inline Markdown tokens:
 * - **bold** -> <strong>
 * - *italic* -> <em>
 * - [label](url) -> crawlable <a href="..."> (SPA-navigated for internal paths, safe external rel for https URLs)
 * Strips any stray unmatched ** markers so raw Markdown never leaks to readers.
 */
export function renderInlineMarkdown(
  text: string,
  onNavigate?: (path: string) => void,
  keyPrefix = 'inl'
): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\[[^\]\n]+?\]\([^)\n]+?\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const inner = part.slice(2, -2);
      return (
        <strong key={key} className="font-bold text-[#123047]">
          {renderInlineMarkdown(inner, onNavigate, `${key}-b`)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**') && part.length > 2) {
      const inner = part.slice(1, -1);
      return (
        <em key={key} className="italic text-[#475569]">
          {renderInlineMarkdown(inner, onNavigate, `${key}-i`)}
        </em>
      );
    }

    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const match = part.match(/^\[([^\]\n]+?)\]\(([^)\n]+?)\)$/);
      if (match) {
        const [, label, rawUrl] = match;
        const cleanUrl = rawUrl.trim();
        const isInternal = cleanUrl.startsWith('/') && !cleanUrl.startsWith('//');
        const safeHref = isInternal ? cleanUrl : sanitizeHttpsUrl(cleanUrl);
        if (!safeHref) {
          return <span key={key}>{label}</span>;
        }
        return (
          <a
            key={key}
            href={safeHref}
            target={isInternal ? undefined : '_blank'}
            rel={isInternal ? undefined : 'noopener noreferrer'}
            onClick={(e) => {
              if (!isInternal) return;
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              if (onNavigate) {
                e.preventDefault();
                onNavigate(safeHref);
              }
            }}
            className="text-[#0D9488] font-semibold hover:text-[#0F766E] underline decoration-[#0D9488]/40 hover:decoration-[#0D9488] transition-colors"
          >
            {label}
          </a>
        );
      }
    }

    // Remove stray unmatched ** markers so raw syntax never appears in public articles
    return <React.Fragment key={key}>{part.replace(/\*\*/g, '')}</React.Fragment>;
  });
}

type MarkdownBlock =
  | { type: 'hr' }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'h4'; text: string }
  | { type: 'image'; alt: string; url: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'p'; text: string };

/**
 * Line-oriented Markdown parser.
 * Guarantees that headings (##, ###, ####) are NEVER merged with the line below them
 * even when an author uses a single newline between an FAQ question heading and its answer paragraph.
 */
export function parseMarkdownBlocks(rawText: string): MarkdownBlock[] {
  const lines = (rawText || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  const isTableSeparator = (line: string) =>
    /^\|?[\s:]*-{3,}[\s:]*(\|[\s:]*-{3,}[\s:]*)+\|?$/.test(line.trim());

  const splitTableRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgMatch) {
      blocks.push({ type: 'image', alt: imgMatch[1].trim(), url: imgMatch[2].trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      blocks.push({ type: 'h4', text: trimmed.replace(/^####\s+/, '') });
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.replace(/^###\s+/, '') });
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.replace(/^##\s+/, '') });
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Standard paragraph (stop before next heading, list, table, quote, hr, image, or blank line)
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        /^-{3,}$/.test(next) ||
        /^#{2,4}\s+/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        next.startsWith('> ') ||
        /^!\[.*?\]\(.*?\)$/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    blocks.push({ type: 'p', text: paraLines.join(' ') });
  }

  return blocks;
}

export const ArticleMarkdownRenderer: React.FC<ArticleMarkdownRendererProps> = ({
  content,
  onNavigate
}) => {
  const normalized = (content || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return null;

  const looksLikeHtml = /<(?:p|h[1-6]|ul|ol|li|div|blockquote|table|figure|br|strong|em|a)\b[^>]*>/i.test(normalized);
  if (looksLikeHtml) {
    const safeHtml = sanitizeRichHtml(normalized);
    return (
      <div
        className="space-y-4 text-sm sm:text-base text-[#172B3A] leading-relaxed [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-extrabold [&_h2]:text-[#123047] [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#123047] [&_h3]:mt-5 [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#0D9488] [&_blockquote]:pl-4 [&_blockquote]:italic [&_a]:text-[#0D9488] [&_a]:underline [&_a]:font-semibold [&_strong]:text-[#123047]"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  const blocks = parseMarkdownBlocks(normalized);

  return (
    <div className="space-y-4">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'hr':
            return <hr key={idx} className="border-t border-[#E2E8F0] my-6" />;

          case 'image': {
            const safeImgUrl = sanitizeHttpsUrl(block.url);
            if (!safeImgUrl) return null;
            return (
              <figure
                key={idx}
                className="my-6 rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-xs bg-[#F5FAFC]"
              >
                <img
                  src={safeImgUrl}
                  alt={block.alt || 'Water tank care illustration'}
                  loading="lazy"
                  className="w-full h-auto object-cover max-h-[460px]"
                />
                {block.alt && (
                  <figcaption className="p-3 bg-slate-50 text-xs text-[#64748B] text-center font-medium border-t border-[#E2E8F0]">
                    {block.alt}
                  </figcaption>
                )}
              </figure>
            );
          }

          case 'h2':
            return (
              <h2
                key={idx}
                className="text-xl sm:text-2xl font-extrabold text-[#123047] pt-4 pb-1 tracking-tight flex items-start gap-2.5"
              >
                <span className="w-1.5 h-6 bg-[#0D9488] rounded-full shrink-0 mt-1" aria-hidden="true" />
                <span>{renderInlineMarkdown(block.text, onNavigate, `h2-${idx}`)}</span>
              </h2>
            );

          case 'h3':
            return (
              <h3
                key={idx}
                className="text-base sm:text-lg font-bold text-[#123047] pt-3 pb-0.5 tracking-tight flex items-start gap-2"
              >
                <span className="w-1.5 h-4 bg-[#38BDF8] rounded-full shrink-0 mt-1.5" aria-hidden="true" />
                <span>{renderInlineMarkdown(block.text, onNavigate, `h3-${idx}`)}</span>
              </h3>
            );

          case 'h4':
            return (
              <h4 key={idx} className="text-sm sm:text-base font-bold text-[#123047] pt-2">
                {renderInlineMarkdown(block.text, onNavigate, `h4-${idx}`)}
              </h4>
            );

          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="my-4 p-4 rounded-xl bg-[#F8FAFC] border-l-4 border-[#0D9488] text-xs sm:text-sm text-[#334155] leading-relaxed space-y-1.5"
              >
                {block.lines.map((line, lIdx) => (
                  <p key={lIdx}>{renderInlineMarkdown(line, onNavigate, `bq-${idx}-${lIdx}`)}</p>
                ))}
              </blockquote>
            );

          case 'table':
            return (
              <div key={idx} className="my-6 overflow-x-auto rounded-xl border border-[#E2E8F0] shadow-2xs">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead className="bg-[#123047] text-white">
                    <tr>
                      {block.headers.map((cell, cIdx) => (
                        <th key={cIdx} className="p-3 sm:p-3.5 font-bold border-b border-slate-700">
                          {renderInlineMarkdown(cell, onNavigate, `th-${idx}-${cIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="p-3 sm:p-3.5 text-[#172B3A] align-top">
                            {renderInlineMarkdown(cell, onNavigate, `td-${idx}-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'ul':
            return (
              <ul key={idx} className="space-y-2.5 my-3 pl-4 border-l-2 border-[#0D9488]/30">
                {block.items.map((item, itemIdx) => (
                  <li
                    key={itemIdx}
                    className="text-sm sm:text-base text-[#172B3A] leading-relaxed flex items-start gap-2"
                  >
                    <span className="text-[#0D9488] font-bold shrink-0 leading-tight" aria-hidden="true">
                      •
                    </span>
                    <span>{renderInlineMarkdown(item, onNavigate, `ul-${idx}-${itemIdx}`)}</span>
                  </li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol key={idx} className="space-y-2.5 my-3">
                {block.items.map((item, itemIdx) => (
                  <li
                    key={itemIdx}
                    className="text-sm sm:text-base text-[#172B3A] leading-relaxed flex items-start gap-3 bg-[#F5FAFC] p-3.5 rounded-xl border border-[#E2E8F0]"
                  >
                    <span className="w-6 h-6 rounded-lg bg-[#E8F5F3] text-[#0D9488] font-bold text-xs flex items-center justify-center shrink-0 border border-[#0D9488]/30">
                      {itemIdx + 1}
                    </span>
                    <span>{renderInlineMarkdown(item, onNavigate, `ol-${idx}-${itemIdx}`)}</span>
                  </li>
                ))}
              </ol>
            );

          case 'p':
          default:
            return (
              <p key={idx} className="text-sm sm:text-base text-[#172B3A] leading-relaxed font-normal">
                {renderInlineMarkdown(block.text, onNavigate, `p-${idx}`)}
              </p>
            );
        }
      })}
    </div>
  );
};

export default ArticleMarkdownRenderer;
