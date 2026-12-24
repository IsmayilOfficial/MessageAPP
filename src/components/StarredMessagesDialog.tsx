import { useEffect, useMemo, useState } from 'react';
import { Conversation } from '../types/messages';
import { getContactDisplayName } from '../utils/contacts';
import { formatDateDivider, getMessageSummary } from '../utils/messageFormatting';

interface StarredMessagesDialogProps {
  isOpen: boolean;
  conversations: Conversation[];
  selfSenderId: string;
  onClose: () => void;
  onJump: (conversationId: string, messageId: string) => void;
  onUnstar: (conversationId: string, messageId: string) => void;
}

export function StarredMessagesDialog({
  isOpen,
  conversations,
  selfSenderId,
  onClose,
  onJump,
  onUnstar,
}: StarredMessagesDialogProps) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  const starredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{
      conversationId: string;
      conversationName: string;
      messageId: string;
      senderLabel: string;
      sentDate: string;
      summary: string;
    }> = [];

    for (const conv of conversations) {
      const convName = getContactDisplayName(conv);
      for (const msg of conv.messages) {
        if (!msg.starred) continue;
        const summary = getMessageSummary(msg);
        const senderLabel = msg.sender.senderId === selfSenderId ? 'You' : msg.sender.displayName;
        if (q && !summary.toLowerCase().includes(q) && !convName.toLowerCase().includes(q) && !senderLabel.toLowerCase().includes(q)) {
          continue;
        }
        list.push({
          conversationId: conv.id,
          conversationName: convName,
          messageId: msg.messageId,
          senderLabel,
          sentDate: msg.sentDate,
          summary,
        });
      }
    }

    return list.sort((a, b) => new Date(b.sentDate).getTime() - new Date(a.sentDate).getTime());
  }, [conversations, selfSenderId, search]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="starred-dialog-title"
      onClick={onClose}
    >
      <div className="modal-card starred-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="starred-dialog-title">Starred messages</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close starred messages">
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <label className="search-box modal-search-box">
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter starred messages..."
            aria-label="Filter starred messages"
          />
          {search && (
            <button type="button" className="clear-search" onClick={() => setSearch('')} aria-label="Clear filter">
              ×
            </button>
          )}
        </label>

        <div className="starred-list">
          {starredItems.length > 0 ? (
            starredItems.map((item) => (
              <div key={`${item.conversationId}-${item.messageId}`} className="starred-item">
                <button
                  type="button"
                  className="starred-item-jump"
                  onClick={() => {
                    onJump(item.conversationId, item.messageId);
                    onClose();
                  }}
                >
                  <span className="starred-item-meta">
                    <strong>{item.conversationName}</strong>
                    <span>{item.senderLabel} · {formatDateDivider(item.sentDate)}</span>
                  </span>
                  <span className="starred-item-text">{item.summary}</span>
                </button>
                <button
                  type="button"
                  className="icon-button starred-remove-btn"
                  title="Remove star"
                  aria-label="Remove star"
                  onClick={() => onUnstar(item.conversationId, item.messageId)}
                >
                  <svg width={15} height={15} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                </button>
              </div>
            ))
          ) : (
            <div className="shared-empty">
              {search.trim()
                ? 'No starred messages match your filter.'
                : 'Star important messages from any chat to bookmark them here.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
