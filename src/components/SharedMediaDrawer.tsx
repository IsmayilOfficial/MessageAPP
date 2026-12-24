import { useMemo, useState } from 'react';
import { ChatMessage, Conversation, PhotoAttachment } from '../types/messages';
import { formatDurationLabel, getMessageSummary } from '../utils/messageFormatting';
import { extractLinksFromText } from '../utils/richText';

export type SharedDrawerTab = 'photos' | 'voice' | 'links' | 'pinned';

interface SharedMediaDrawerProps {
  conversation: Conversation;
  selfSenderId: string;
  contactDisplayName: string;
  playingVoiceId: string | null;
  onClose: () => void;
  onOpenPhoto: (photo: PhotoAttachment) => void;
  onPlayVoice: (messageId: string, durationSec: number) => void;
  onJumpToMessage: (messageId: string) => void;
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parsed);
}

export function SharedMediaDrawer({
  conversation,
  selfSenderId,
  contactDisplayName,
  playingVoiceId,
  onClose,
  onOpenPhoto,
  onPlayVoice,
  onJumpToMessage,
}: SharedMediaDrawerProps) {
  const [tab, setTab] = useState<SharedDrawerTab>('photos');

  const photos = useMemo(
    () =>
      conversation.messages
        .filter((m): m is ChatMessage & { photo: PhotoAttachment } => Boolean(m.photo))
        .slice()
        .reverse(),
    [conversation.messages],
  );

  const voiceNotes = useMemo(
    () =>
      conversation.messages
        .filter((m) => Boolean(m.voiceNote))
        .slice()
        .reverse(),
    [conversation.messages],
  );

  const links = useMemo(() => {
    const items: Array<{ messageId: string; sentDate: string; senderName: string; url: string; label: string }> = [];
    for (let i = conversation.messages.length - 1; i >= 0; i -= 1) {
      const m = conversation.messages[i];
      if (!m.text) continue;
      const extracted = extractLinksFromText(m.text);
      const senderName = m.sender.senderId === selfSenderId ? 'You' : contactDisplayName;
      for (const link of extracted) {
        items.push({
          messageId: m.messageId,
          sentDate: m.sentDate,
          senderName,
          url: link.url,
          label: link.label,
        });
      }
    }
    return items;
  }, [conversation.messages, selfSenderId, contactDisplayName]);

  const pinned = useMemo(
    () =>
      conversation.messages
        .filter((m) => m.pinned)
        .slice()
        .reverse(),
    [conversation.messages],
  );

  const tabs: Array<{ id: SharedDrawerTab; label: string; count: number }> = [
    { id: 'photos', label: 'Photos', count: photos.length },
    { id: 'voice', label: 'Voice', count: voiceNotes.length },
    { id: 'links', label: 'Links', count: links.length },
    { id: 'pinned', label: 'Pinned', count: pinned.length },
  ];

  return (
    <aside className="shared-drawer" aria-label="Shared media and details">
      <div className="shared-drawer-header">
        <div>
          <h2>Shared</h2>
          <p>{contactDisplayName}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close shared panel"
          title="Close"
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="shared-drawer-tabs" role="tablist" aria-label="Shared content categories">
        {tabs.map((item) => {
          const active = item.id === tab;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`shared-drawer-tab ${active ? 'shared-drawer-tab-active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <span>{item.label}</span>
              <span className="shared-drawer-count">{item.count}</span>
            </button>
          );
        })}
      </div>

      <div className="shared-drawer-body" role="tabpanel">
        {tab === 'photos' && (
          photos.length > 0 ? (
            <div className="shared-photo-grid">
              {photos.map((message) => (
                <div key={message.messageId} className="shared-photo-card">
                  <button
                    type="button"
                    className="shared-photo-thumb-btn"
                    onClick={() => onOpenPhoto(message.photo)}
                    aria-label={`View photo: ${message.photo.alt}`}
                  >
                    <img src={message.photo.url} alt={message.photo.alt} loading="lazy" />
                  </button>
                  <button
                    type="button"
                    className="shared-jump-link"
                    onClick={() => onJumpToMessage(message.messageId)}
                  >
                    {formatShortDate(message.sentDate)}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="shared-empty">No photos shared in this chat yet.</div>
          )
        )}

        {tab === 'voice' && (
          voiceNotes.length > 0 ? (
            <div className="shared-list">
              {voiceNotes.map((message) => {
                const isPlaying = playingVoiceId === message.messageId;
                const senderName = message.sender.senderId === selfSenderId ? 'You' : contactDisplayName;
                return (
                  <div key={message.messageId} className="shared-list-item">
                    <button
                      type="button"
                      className="shared-voice-play"
                      onClick={() => onPlayVoice(message.messageId, message.voiceNote!.durationSec)}
                      aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
                    >
                      {isPlaying ? (
                        <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <rect x="6" y="5" width="4" height="14" rx="1" />
                          <rect x="14" y="5" width="4" height="14" rx="1" />
                        </svg>
                      ) : (
                        <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                        </svg>
                      )}
                    </button>
                    <button
                      type="button"
                      className="shared-list-copy"
                      onClick={() => onJumpToMessage(message.messageId)}
                    >
                      <strong>{senderName} · {formatDurationLabel(message.voiceNote!.durationSec)}</strong>
                      <span>{formatShortDate(message.sentDate)}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="shared-empty">No voice notes in this chat yet.</div>
          )
        )}

        {tab === 'links' && (
          links.length > 0 ? (
            <div className="shared-list">
              {links.map((item, idx) => (
                <div key={`${item.messageId}-${idx}`} className="shared-list-item shared-link-item">
                  <div className="shared-link-copy">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shared-link-anchor"
                    >
                      {item.label}
                    </a>
                    <span className="shared-link-meta">{item.senderName} · {formatShortDate(item.sentDate)}</span>
                  </div>
                  <button
                    type="button"
                    className="shared-jump-btn"
                    onClick={() => onJumpToMessage(item.messageId)}
                  >
                    Jump
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="shared-empty">No links shared in this chat yet.</div>
          )
        )}

        {tab === 'pinned' && (
          pinned.length > 0 ? (
            <div className="shared-list">
              {pinned.map((message) => {
                const senderName = message.sender.senderId === selfSenderId ? 'You' : contactDisplayName;
                return (
                  <button
                    key={message.messageId}
                    type="button"
                    className="shared-pinned-item"
                    onClick={() => onJumpToMessage(message.messageId)}
                  >
                    <span className="shared-pinned-meta">
                      <strong>{senderName}</strong>
                      <span>{formatShortDate(message.sentDate)}</span>
                    </span>
                    <span className="shared-pinned-text">{getMessageSummary(message)}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="shared-empty">No pinned messages yet.</div>
          )
        )}
      </div>
    </aside>
  );
}
