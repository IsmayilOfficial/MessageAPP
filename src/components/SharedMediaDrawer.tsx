import { useMemo, useState } from 'react';
import { ChatMessage, Conversation, FileAttachment, PhotoAttachment } from '../types/messages';
import { formatFileSize, getFileBadgeLabel, isPreviewableFile, downloadFileAttachment } from '../utils/fileAttachments';
import { formatDurationLabel, getMessageSummary } from '../utils/messageFormatting';
import { extractLinksFromText } from '../utils/richText';
import { Icon } from './Icon';
import { PhotoImage } from './MediaImage';

export type SharedDrawerTab = 'photos' | 'files' | 'voice' | 'links' | 'pinned';

interface SharedMediaDrawerProps {
  conversation: Conversation;
  selfSenderId: string;
  contactDisplayName: string;
  playingVoiceId: string | null;
  onClose: () => void;
  onOpenPhoto: (photo: PhotoAttachment) => void;
  onOpenFile: (file: FileAttachment) => void;
  onPlayVoice: (messageId: string, durationSec: number, audioDataUrl?: string) => void;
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
  onOpenFile,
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

  const files = useMemo(
    () =>
      conversation.messages
        .filter((m): m is ChatMessage & { file: FileAttachment } => Boolean(m.file))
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
      const senderName = m.sender.senderId === selfSenderId
        ? 'You'
        : (conversation.isGroup ? m.sender.displayName : contactDisplayName);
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
  }, [conversation.messages, conversation.isGroup, selfSenderId, contactDisplayName]);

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
    { id: 'files', label: 'Files', count: files.length },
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
          <Icon name="close" size={18} />
        </button>
      </div>

      <div className="shared-drawer-tabs shared-drawer-tabs-5" role="tablist" aria-label="Shared content categories">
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

      <div className="shared-drawer-body">
        {tab === 'photos' && (
          photos.length > 0 ? (
            <div className="shared-photo-grid">
              {photos.map((m) => (
                <div key={m.messageId} className="shared-photo-card">
                  <button
                    type="button"
                    className="shared-photo-thumb-btn"
                    onClick={() => onOpenPhoto(m.photo)}
                    aria-label={`View photo: ${m.photo.alt}`}
                  >
                    <PhotoImage photo={m.photo} />
                  </button>
                  <button
                    type="button"
                    className="shared-jump-link"
                    onClick={() => onJumpToMessage(m.messageId)}
                  >
                    {formatShortDate(m.sentDate)}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="shared-empty">No photos shared in this chat yet.</div>
          )
        )}

        {tab === 'files' && (
          files.length > 0 ? (
            <div className="shared-list">
              {files.map((m) => {
                const canPreview = isPreviewableFile(m.file);
                return (
                  <div key={m.messageId} className="shared-list-item">
                    <span className="file-type-badge file-type-badge-sm" aria-hidden="true">
                      {getFileBadgeLabel(m.file.name, m.file.mimeType)}
                    </span>
                    <button
                      type="button"
                      className="shared-list-copy"
                      onClick={() => (canPreview ? onOpenFile(m.file) : onJumpToMessage(m.messageId))}
                    >
                      <strong className="shared-file-title">{m.file.name}</strong>
                      <span>{formatFileSize(m.file.size)} · {formatShortDate(m.sentDate)}</span>
                    </button>
                    <button
                      type="button"
                      className="icon-button chat-search-btn"
                      onClick={() => void downloadFileAttachment(m.file)}
                      aria-label={`Download ${m.file.name}`}
                      title="Download"
                    >
                      <Icon name="download" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="shared-empty">No files shared in this chat yet.</div>
          )
        )}

        {tab === 'voice' && (
          voiceNotes.length > 0 ? (
            <div className="shared-list">
              {voiceNotes.map((m) => {
                const playing = playingVoiceId === m.messageId;
                const senderLabel = m.sender.senderId === selfSenderId
                  ? 'You'
                  : (conversation.isGroup ? m.sender.displayName : contactDisplayName);
                return (
                  <div key={m.messageId} className="shared-list-item">
                    <button
                      type="button"
                      className="shared-voice-play"
                      onClick={() => onPlayVoice(m.messageId, m.voiceNote!.durationSec, m.voiceNote!.audioDataUrl)}
                      aria-label={playing ? 'Pause voice note' : 'Play voice note'}
                    >
                      <Icon name={playing ? 'pause' : 'play'} size={13} />
                    </button>
                    <button
                      type="button"
                      className="shared-list-copy"
                      onClick={() => onJumpToMessage(m.messageId)}
                    >
                      <strong>Voice note · {formatDurationLabel(m.voiceNote!.durationSec)}</strong>
                      <span>{senderLabel} · {formatShortDate(m.sentDate)}</span>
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
              {pinned.map((m) => (
                <button
                  key={m.messageId}
                  type="button"
                  className="shared-pinned-item"
                  onClick={() => onJumpToMessage(m.messageId)}
                >
                  <span className="shared-pinned-meta">
                    <strong>
                      {m.sender.senderId === selfSenderId
                        ? 'You'
                        : (conversation.isGroup ? m.sender.displayName : contactDisplayName)}
                    </strong>
                    <span>{formatShortDate(m.sentDate)}</span>
                  </span>
                  <span className="shared-pinned-text">{getMessageSummary(m)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="shared-empty">No pinned messages in this chat yet.</div>
          )
        )}
      </div>
    </aside>
  );
}
