import { Fragment, ReactNode } from 'react';
import { CodeBlock } from '../components/CodeBlock';
import { splitTextBySearch } from './messageFormatting';

export interface ExtractedLink {
  url: string;
  label: string;
}

const URL_PATTERN = /(https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/gi;
const INLINE_TOKEN_PATTERN =
  /(`[^`\n]+`|\*\*[^*\n]+?\*\*|(?<!\*)\*[^*\n]+?\*(?!\*)|https?:\/\/[^\s<>()]+|www\.[^\s<>()]+)/gi;
const FENCED_CODE_PATTERN = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;

function splitTrailingPunctuation(raw: string): { core: string; trailing: string } {
  let core = raw;
  let trailing = '';
  while (core.length > 0 && /[.,!?;:)\]]$/.test(core)) {
    const lastChar = core[core.length - 1];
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

function renderInlineSegment(
  text: string,
  searchQuery: string,
  isActiveSearchMatch: boolean,
  keyPrefix: string,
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
        <Fragment key={`${keyPrefix}-plain-${tokenIdx}`}>
          {renderWithSearch(plain, searchQuery, isActiveSearchMatch, `${keyPrefix}-plain-${tokenIdx}`)}
        </Fragment>,
      );
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      const content = token.slice(1, -1);
      nodes.push(
        <code key={`${keyPrefix}-code-${tokenIdx}`} className="message-inline-code">
          {renderWithSearch(content, searchQuery, isActiveSearchMatch, `${keyPrefix}-code-${tokenIdx}`)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const content = token.slice(2, -2);
      nodes.push(
        <strong key={`${keyPrefix}-bold-${tokenIdx}`} className="message-inline-bold">
          {renderWithSearch(content, searchQuery, isActiveSearchMatch, `${keyPrefix}-bold-${tokenIdx}`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const content = token.slice(1, -1);
      nodes.push(
        <em key={`${keyPrefix}-em-${tokenIdx}`} className="message-inline-italic">
          {renderWithSearch(content, searchQuery, isActiveSearchMatch, `${keyPrefix}-em-${tokenIdx}`)}
        </em>,
      );
    } else {
      const { core, trailing } = splitTrailingPunctuation(token);
      const safeUrl = normalizeSafeUrl(core);
      if (safeUrl) {
        nodes.push(
          <Fragment key={`${keyPrefix}-link-wrap-${tokenIdx}`}>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="message-inline-link"
              onClick={(event) => event.stopPropagation()}
            >
              {renderWithSearch(core, searchQuery, isActiveSearchMatch, `${keyPrefix}-link-${tokenIdx}`)}
            </a>
            {trailing && renderWithSearch(trailing, searchQuery, isActiveSearchMatch, `${keyPrefix}-trail-${tokenIdx}`)}
          </Fragment>,
        );
      } else {
        nodes.push(
          <Fragment key={`${keyPrefix}-raw-${tokenIdx}`}>
            {renderWithSearch(token, searchQuery, isActiveSearchMatch, `${keyPrefix}-raw-${tokenIdx}`)}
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
      <Fragment key={`${keyPrefix}-tail`}>
        {renderWithSearch(tail, searchQuery, isActiveSearchMatch, `${keyPrefix}-tail`)}
      </Fragment>,
    );
  }

  return nodes;
}

export function renderRichMessageText(
  text: string,
  searchQuery: string,
  isActiveSearchMatch: boolean,
): ReactNode {
  if (!text) return null;

  const parts: ReactNode[] = [];
  FENCED_CODE_PATTERN.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let blockIdx = 0;

  while ((match = FENCED_CODE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const before = text.slice(lastIndex, match.index).replace(/\n$/, '');
      if (before) {
        parts.push(
          <Fragment key={`seg-${blockIdx}`}>
            {renderInlineSegment(before, searchQuery, isActiveSearchMatch, `seg-${blockIdx}`)}
          </Fragment>,
        );
      }
    }
    const language = match[1] || undefined;
    const code = match[2].replace(/\n$/, '');
    parts.push(<CodeBlock key={`fence-${blockIdx}`} language={language} code={code} />);
    lastIndex = match.index + match[0].length;
    blockIdx += 1;
  }

  if (blockIdx === 0) {
    return renderInlineSegment(text, searchQuery, isActiveSearchMatch, 'inline');
  }

  if (lastIndex < text.length) {
    const after = text.slice(lastIndex).replace(/^\n/, '');
    if (after) {
      parts.push(
        <Fragment key={`seg-after`}>
          {renderInlineSegment(after, searchQuery, isActiveSearchMatch, 'seg-after')}
        </Fragment>,
      );
    }
  }

  return <div className="message-rich-stack">{parts}</div>;
}
