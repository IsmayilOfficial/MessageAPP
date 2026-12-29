import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Conversation, FileAttachment } from '../types/messages';
import { getContactProfile } from '../utils/contacts';
import { formatListTime } from '../utils/dateFormatting';
import { formatFileSize } from '../utils/fileAttachments';
import { getMessageSummary } from '../utils/messageFormatting';
import { extractLinksFromText } from '../utils/richText';
import { Avatar, Icon } from './Icon';

type SearchTab = 'all' | 'messages' | 'files' | 'links' | 'contacts';

interface SearchResultItem {
  key: string;
  kind: 'message' | 'file' | 'link' | 'contact';
  conversationId: string;
  messageId?: string;
  title: string;
  subtitle: string;
  meta: string;
  avatarUrl?: string;
  file?: FileAttachment;
  url?: string;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  conversations: Conversation[];
  onClose: () => void;
  onJumpToMessage: (conversationId: string, messageId?: string) => void;
  onOpenFile: (file: FileAttachment) => void;
}

const SEARCH_TABS: Array<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'messages', label: 'Messages' },
  { id: 'files', label: 'Files' },
  { id: 'links', label: 'Links' },
  { id: 'contacts', label: 'Contacts' },
];

export function GlobalSearchModal({
  isOpen,
  conversations,
  onClose,
  onJumpToMessage,
  onOpenFile,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setTab('all');
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  const allResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const contacts: SearchResultItem[] = [];
    const messages: SearchResultItem[] = [];
    const files: SearchResultItem[] = [];
    const links: SearchResultItem[] = [];

    for (const conversation of conversations) {
      const profile = getContactProfile(conversation);
      const contactMatch =
        !q ||
        profile.displayName.toLowerCase().includes(q) ||
        profile.originalName.toLowerCase().includes(q) ||
        profile.handle.toLowerCase().includes(q) ||
        profile.bio.toLowerCase().includes(q);

      if (contactMatch) {
        const lastMsg = conversation.messages[conversation.messages.length - 1];
        contacts.push({
          key: `contact-${conversation.id}`,
          kind: 'contact',
          conversationId: conversation.id,
          title: profile.displayName,
          subtitle: lastMsg ? getMessageSummary(lastMsg) : profile.handle,
          meta: conversation.isGroup ? 'Group' : profile.handle,
          avatarUrl: conversation.avatarUrl,
        });
      }

      for (let i = conversation.messages.length - 1; i >= 0; i -= 1) {
        const msg = conversation.messages[i];
        const timeLabel = formatListTime(msg.sentDate);

        if (msg.file) {
          const matchesFile =
            !q ||
            msg.file.name.toLowerCase().includes(q) ||
            msg.file.mimeType.toLowerCase().includes(q) ||
            msg.text.toLowerCase().includes(q);
          if (matchesFile) {
            files.push({
              key: `file-${conversation.id}-${msg.messageId}`,
              kind: 'file',
              conversationId: conversation.id,
              messageId: msg.messageId,
              title: msg.file.name,
              subtitle: `${profile.displayName} · ${formatFileSize(msg.file.size)}`,
              meta: timeLabel,
              file: msg.file,
            });
          }
        }

        if (msg.text) {
          const extracted = extractLinksFromText(msg.text);
          for (const link of extracted) {
            const matchesLink =
              !q ||
              link.url.toLowerCase().includes(q) ||
              link.label.toLowerCase().includes(q) ||
              profile.displayName.toLowerCase().includes(q);
            if (matchesLink) {
              links.push({
                key: `link-${conversation.id}-${msg.messageId}-${link.url}`,
                kind: 'link',
                conversationId: conversation.id,
                messageId: msg.messageId,
                title: link.label,
                subtitle: `${profile.displayName} · ${link.url}`,
                meta: timeLabel,
                url: link.url,
              });
            }
          }

          if (q && msg.text.toLowerCase().includes(q)) {
            messages.push({
              key: `msg-${conversation.id}-${msg.messageId}`,
              kind: 'message',
              conversationId: conversation.id,
              messageId: msg.messageId,
              title: profile.displayName,
              subtitle: msg.text,
              meta: timeLabel,
              avatarUrl: conversation.avatarUrl,
            });
          }
        }
      }
    }

    return { contacts, messages, files, links };
  }, [conversations, query]);

  const counts = {
    all:
      allResults.messages.length +
      allResults.files.length +
      allResults.links.length +
      allResults.contacts.length,
    messages: allResults.messages.length,
    files: allResults.files.length,
    links: allResults.links.length,
    contacts: allResults.contacts.length,
  };

  const items = useMemo<SearchResultItem[]>(() => {
    if (tab === 'messages') return allResults.messages.slice(0, 40);
    if (tab === 'files') return allResults.files.slice(0, 40);
    if (tab === 'links') return allResults.links.slice(0, 40);
    if (tab === 'contacts') return allResults.contacts.slice(0, 40);
    return [
      ...allResults.messages.slice(0, 12),
      ...allResults.files.slice(0, 10),
      ...allResults.links.slice(0, 10),
      ...allResults.contacts.slice(0, 10),
    ];
  }, [tab, allResults]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, tab]);

  if (!isOpen) return null;

  const safeIndex = items.length > 0 ? Math.min(selectedIndex, items.length - 1) : 0;

  const activateItem = (item: SearchResultItem) => {
    if (item.kind === 'file' && item.file) {
      onClose();
      onJumpToMessage(item.conversationId, item.messageId);
      onOpenFile(item.file);
      return;
    }
    onClose();
    onJumpToMessage(item.conversationId, item.messageId);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (items.length > 0) setSelectedIndex((prev) => (prev + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length > 0) setSelectedIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      const target = items[safeIndex];
      if (target) {
        event.preventDefault();
        activateItem(target);
      }
    }
  };

  return (
    <div
      className="modal-backdrop switcher-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={onClose}
    >
      <div className="switcher-card global-search-modal" onClick={(event) => event.stopPropagation()}>
        <div className="switcher-search-row">
          <Icon name="search" size={17} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search messages, files, links, and contacts..."
            aria-label="Search messages, files, links, and contacts"
          />
          {query && (
            <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search">
              ×
            </button>
          )}
          <kbd className="switcher-kbd">Esc</kbd>
        </div>

        <div className="global-search-tabs" role="tablist" aria-label="Search result categories">
          {SEARCH_TABS.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`conversation-filter-tab ${active ? 'conversation-filter-tab-active' : ''}`}
                onClick={() => setTab(entry.id)}
              >
                <span>{entry.label}</span>
                <span className="tab-count tabular-nums">{counts[entry.id]}</span>
              </button>
            );
          })}
        </div>

        <div className="switcher-list global-search-list" role="listbox" aria-label="Global search results">
          {items.length > 0 ? (
            items.map((item, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`switcher-item ${active ? 'switcher-item-active' : ''}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => activateItem(item)}
                >
                  {item.kind === 'file' ? (
                    <span className="global-search-kind-icon" aria-hidden="true">
                      <Icon name="fileText" size={16} />
                    </span>
                  ) : item.kind === 'link' ? (
                    <span className="global-search-kind-icon" aria-hidden="true">
                      <Icon name="link" size={16} />
                    </span>
                  ) : (
                    <Avatar name={item.title} avatarUrl={item.avatarUrl} className="switcher-avatar" />
                  )}
                  <span className="switcher-item-copy">
                    <span className="switcher-item-top">
                      <strong>{item.title}</strong>
                      <span className="switcher-item-meta">{item.meta}</span>
                    </span>
                    <span className="switcher-item-sub">{item.subtitle}</span>
                  </span>
                  {item.kind === 'link' && item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="global-search-ext-link"
                      onClick={(event) => event.stopPropagation()}
                      aria-label={`Open ${item.url} in new tab`}
                      title="Open link"
                    >
                      Open
                    </a>
                  )}
                </button>
              );
            })
          ) : (
            <div className="switcher-empty">
              {tab === 'messages' && !query.trim()
                ? 'Type a keyword to search message text across all chats.'
                : `No ${tab === 'all' ? 'results' : tab} match${query.trim() ? ` "${query.trim()}"` : ''}.`}
            </div>
          )}
        </div>

        <div className="switcher-footer">
          <span><kbd className="switcher-kbd">↑↓</kbd> navigate</span>
          <span><kbd className="switcher-kbd">↵</kbd> open</span>
          <span><kbd className="switcher-kbd">⌘/Ctrl+Shift+F</kbd> global search</span>
        </div>
      </div>
    </div>
  );
}
