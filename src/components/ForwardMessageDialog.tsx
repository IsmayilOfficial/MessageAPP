import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ChatMessage, Conversation } from '../types/messages';
import { getContactProfile, getInitials } from '../utils/contacts';
import { getMessageSummary } from '../utils/messageFormatting';

interface ForwardMessageDialogProps {
  message: ChatMessage | null;
  bulkCount?: number;
  sourceConversationId: string | null;
  conversations: Conversation[];
  onClose: () => void;
  onForward: (targetConversationId: string, note: string) => void;
}

export function ForwardMessageDialog({
  message,
  bulkCount = 1,
  sourceConversationId,
  conversations,
  onClose,
  onForward,
}: ForwardMessageDialogProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((conversation) => {
      if (conversation.id === sourceConversationId) return false;
      if (conversation.blocked) return false;
      if (!q) return true;
      const profile = getContactProfile(conversation);
      return (
        profile.displayName.toLowerCase().includes(q) ||
        profile.originalName.toLowerCase().includes(q) ||
        profile.handle.toLowerCase().includes(q)
      );
    });
  }, [conversations, sourceConversationId, search]);

  useEffect(() => {
    if (!message) return;
    setSearch('');
    setNote('');
    const first = conversations.find((c) => c.id !== sourceConversationId && !c.blocked);
    setSelectedId(first?.id ?? null);
    const frame = window.requestAnimationFrame(() => {
      searchRef.current?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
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
  }, [message, sourceConversationId, conversations, onClose]);

  if (!message) return null;

  const selectedValid = selectedId && candidates.some((c) => c.id === selectedId)
    ? selectedId
    : candidates[0]?.id ?? null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedValid) return;
    onForward(selectedValid, note.trim());
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forward-dialog-title"
      onClick={onClose}
    >
      <form className="modal-card" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="forward-dialog-title">
            {bulkCount > 1 ? `Forward ${bulkCount} messages` : 'Forward message'}
          </h2>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close forward message dialog"
            title="Close"
          >
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="forward-preview">
          <span className="forward-preview-label">{bulkCount > 1 ? `${bulkCount} selected messages` : 'Message'}</span>
          <p className="forward-preview-text">{getMessageSummary(message)}</p>
        </div>

        <label className="search-box modal-search-box">
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations to forward to"
          />
          {search && (
            <button type="button" className="clear-search" onClick={() => setSearch('')} aria-label="Clear search">
              ×
            </button>
          )}
        </label>

        <div className="forward-recipient-list" role="listbox" aria-label="Select recipient">
          {candidates.length > 0 ? (
            candidates.map((conversation) => {
              const profile = getContactProfile(conversation);
              const selected = selectedValid === conversation.id;
              return (
                <button
                  key={conversation.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`contact-row ${selected ? 'contact-row-active' : ''}`}
                  onClick={() => setSelectedId(conversation.id)}
                >
                  <span className="avatar" aria-hidden="true">{getInitials(profile.displayName) || '?'}</span>
                  <span className="contact-row-copy">
                    <span className="contact-row-top">
                      <strong>{profile.displayName}</strong>
                      {conversation.archived && <span className="contact-row-count">Archived</span>}
                    </span>
                    <span className="contact-row-meta">
                      <span>{profile.handle}</span>
                    </span>
                  </span>
                </button>
              );
            })
          ) : (
            <div className="forward-empty">
              {conversations.length <= 1
                ? 'Create another conversation to forward messages.'
                : 'No matching active conversations found.'}
            </div>
          )}
        </div>

        <label className="modal-field">
          <span>Add a note (optional)</span>
          <input
            type="text"
            maxLength={240}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional comment sent above the forwarded message"
            className="contact-nickname-input"
          />
        </label>

        <div className="modal-actions">
          <button type="button" className="contact-secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="contact-primary-button" disabled={!selectedValid}>
            Forward
          </button>
        </div>
      </form>
    </div>
  );
}
