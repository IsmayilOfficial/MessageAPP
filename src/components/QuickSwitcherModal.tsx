import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Conversation } from '../types/messages';
import { getContactProfile, getInitials } from '../utils/contacts';
import { getMessageSummary } from '../utils/messageFormatting';
import { Avatar } from './Icon';

interface SwitcherItem {
  key: string;
  kind: 'conversation' | 'message';
  conversationId: string;
  messageId?: string;
  title: string;
  subtitle: string;
  meta: string;
  initials: string;
  avatarUrl?: string;
}

interface QuickSwitcherModalProps {
  isOpen: boolean;
  conversations: Conversation[];
  activeConversationId: string | null;
  drafts: Record<string, string>;
  onClose: () => void;
  onSelectConversation: (conversationId: string, messageId?: string) => void;
  onOpenGlobalSearch: () => void;
}

export function QuickSwitcherModal({
  isOpen,
  conversations,
  activeConversationId,
  drafts,
  onClose,
  onSelectConversation,
  onOpenGlobalSearch,
}: QuickSwitcherModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<SwitcherItem[]>(() => {
    const q = query.trim().toLowerCase();
    const convItems: SwitcherItem[] = [];
    const msgItems: SwitcherItem[] = [];

    for (const conversation of conversations) {
      const profile = getContactProfile(conversation);
      const lastMessage = conversation.messages[conversation.messages.length - 1];
      const draftText = drafts[conversation.id]?.trim();
      const matchesConversation =
        !q ||
        profile.displayName.toLowerCase().includes(q) ||
        profile.originalName.toLowerCase().includes(q) ||
        profile.handle.toLowerCase().includes(q) ||
        Boolean(draftText && draftText.toLowerCase().includes(q));

      if (matchesConversation) {
        const metaParts = [
          conversation.id === activeConversationId ? 'Current' : null,
          conversation.pinned ? 'Pinned' : null,
          conversation.muted ? 'Muted' : null,
          conversation.archived ? 'Archived' : null,
        ].filter(Boolean);

        convItems.push({
          key: `c-${conversation.id}`,
          kind: 'conversation',
          conversationId: conversation.id,
          title: profile.displayName,
          subtitle: draftText
            ? `Draft: ${draftText}`
            : lastMessage
              ? getMessageSummary(lastMessage)
              : 'No messages yet',
          meta: metaParts.join(' · ') || profile.handle,
          initials: getInitials(profile.displayName) || '?',
          avatarUrl: conversation.avatarUrl,
        });
      }

      if (q.length >= 2) {
        let count = 0;
        for (let i = conversation.messages.length - 1; i >= 0 && count < 3; i -= 1) {
          const message = conversation.messages[i];
          if (message.text && message.text.toLowerCase().includes(q)) {
            msgItems.push({
              key: `m-${conversation.id}-${message.messageId}`,
              kind: 'message',
              conversationId: conversation.id,
              messageId: message.messageId,
              title: profile.displayName,
              subtitle: message.text,
              meta: 'Message match',
              initials: getInitials(profile.displayName) || '?',
              avatarUrl: conversation.avatarUrl,
            });
            count += 1;
          }
        }
      }
    }

    return [...convItems.slice(0, 12), ...msgItems.slice(0, 10)];
  }, [conversations, activeConversationId, drafts, query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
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

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const safeIndex = items.length > 0 ? Math.min(selectedIndex, items.length - 1) : 0;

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
        onSelectConversation(target.conversationId, target.messageId);
        onClose();
      }
    }
  };

  return (
    <div
      className="modal-backdrop switcher-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick switcher"
      onClick={onClose}
    >
      <div className="switcher-card" onClick={(event) => event.stopPropagation()}>
        <div className="switcher-search-row">
          <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to a conversation or message..."
            aria-label="Jump to a conversation or message"
          />
          <kbd className="switcher-kbd">Esc</kbd>
        </div>

        <div className="switcher-list" role="listbox" aria-label="Quick switcher results">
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
                  onClick={() => {
                    onSelectConversation(item.conversationId, item.messageId);
                    onClose();
                  }}
                >
                  <Avatar name={item.title} avatarUrl={item.avatarUrl} className="switcher-avatar" />
                  <span className="switcher-item-copy">
                    <span className="switcher-item-top">
                      <strong>{item.title}</strong>
                      <span className="switcher-item-meta">{item.meta}</span>
                    </span>
                    <span className={`switcher-item-sub ${item.kind === 'message' ? 'switcher-item-msg' : ''}`}>
                      {item.subtitle}
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <div className="switcher-empty">No conversations or messages match &ldquo;{query}&rdquo;.</div>
          )}
        </div>

        <div className="switcher-footer">
          <span><kbd className="switcher-kbd">↑↓</kbd> navigate</span>
          <span><kbd className="switcher-kbd">↵</kbd> open</span>
          <button
            type="button"
            className="switcher-global-btn"
            onClick={() => {
              onClose();
              onOpenGlobalSearch();
            }}
          >
            Search files &amp; links →
          </button>
        </div>
      </div>
    </div>
  );
}
