import { Fragment, ReactNode } from 'react';
import { splitTextBySearch } from './messageFormatting';

export interface ExtractedLink {
  url: string;
  label: string;
}

const URL_PATTERN = /(https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/gi;
const INLINE_TOKEN_PATTERN =
  /(`[^`\n]+`|\*\*[^*\n]+?\*\*|(?<!\*)\*[^*\n]+?\*(?!\*)|https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/gi;

function splitTrailingPunctuation(raw: string): { core: string; trailing: string } {
  let core = raw;
  let trailing = '';
  while (core.length > 0 && /[.,!?;:)\]]$/.test(core)) {
    const lastChar = core[core.length - 1];
    // Preserve balanced closing parenthesis for URLs like Wikipedia links.
    if (lastChar === ')') {
      const opens = (core.match(/\(/g) ?? []).length;
      const closes = (core.match(/\)/g) ?? []).length;
      if (closes <= opens) break;
    }
    trailing = lastChar + trailing;
    core = core.slice(0, -1);
  }
  return { core, trailing };
}

export function normalizeSafeUrl(rawUrl: string): string | null {
  const candidate = rawUrl.startsWith('www.') ? `https://${rawUrl}` : rawUrl;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function extractLinksFromText(text: string): ExtractedLink[] {
  if (!text) return [];
  const links: ExtractedLink[] = [];
  const seen = new Set<string>();
  URL_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    const { core } = splitTrailingPunctuation(match[0]);
    const safeUrl = normalizeSafeUrl(core);
    if (safeUrl && !seen.has(safeUrl)) {
      seen.add(safeUrl);
      links.push({ url: safeUrl, label: core });
    }
  }
  return links;
}

function renderWithSearch(
  text: string,
  searchQuery: string,
  isActiveSearchMatch: boolean,
  keyPrefix: string,
): ReactNode {
  if (!searchQuery.trim()) return text;
  const parts = splitTextBySearch(text, searchQuery);
  return parts.map((part, idx) =>
    part.match ? (
      <mark
        key={`${keyPrefix}-m-${idx}`}
        className={`search-highlight ${isActiveSearchMatch ? 'search-highlight-active' : ''}`}
      >
        {part.text}
      </mark>
    ) : (
      <Fragment key={`${keyPrefix}-t-${idx}`}>{part.text}</Fragment>
    ),
  );
}

export function renderRichMessageText(
  text: string,
  searchQuery: string,
  isActiveSearchMatch: boolean,
): ReactNode {
  if (!text) return null;

  const nodes: ReactNode[] = [];
  INLINE_TOKEN_PATTERN.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = INLINE_TOKEN_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index);
      nodes.push(
        <Fragment key={`plain-${tokenIdx}`}>
          {renderWithSearch(plain, searchQuery, isActiveSearchMatch, `plain-${tokenIdx}`)}
        </Fragment>,
      );
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      const content = token.slice(1, -1);
      nodes.push(
        <code key={`code-${tokenIdx}`} className="message-inline-code">
          {renderWithSearch(content, searchQuery, isActiveSearchMatch, `code-${tokenIdx}`)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const content = token.slice(2, -2);
      nodes.push(
        <strong key={`bold-${tokenIdx}`} className="message-inline-bold">
          {renderWithSearch(content, searchQuery, isActiveSearchMatch, `bold-${tokenIdx}`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const content = token.slice(1, -1);
      nodes.push(
        <em key={`em-${tokenIdx}`} className="message-inline-italic">
          {renderWithSearch(content, searchQuery, isActiveSearchMatch, `em-${tokenIdx}`)}
        </em>,
      );
    } else {
      const { core, trailing } = splitTrailingPunctuation(token);
      const safeUrl = normalizeSafeUrl(core);
      if (safeUrl) {
        nodes.push(
          <Fragment key={`link-wrap-${tokenIdx}`}>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="message-inline-link"
              onClick={(event) => event.stopPropagation()}
            >
              {renderWithSearch(core, searchQuery, isActiveSearchMatch, `link-${tokenIdx}`)}
            </a>
            {trailing && renderWithSearch(trailing, searchQuery, isActiveSearchMatch, `trail-${tokenIdx}`)}
          </Fragment>,
        );
      } else {
        nodes.push(
          <Fragment key={`raw-${tokenIdx}`}>
            {renderWithSearch(token, searchQuery, isActiveSearchMatch, `raw-${tokenIdx}`)}
          </Fragment>,
        );
      }
    }

    lastIndex = match.index + token.length;
    tokenIdx += 1;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex);
    nodes.push(
      <Fragment key="tail">
        {renderWithSearch(tail, searchQuery, isActiveSearchMatch, 'tail')}
      </Fragment>,
    );
  }

  return nodes;
}
