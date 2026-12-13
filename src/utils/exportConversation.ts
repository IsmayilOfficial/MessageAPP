import { Conversation } from '../types/messages';
import { getContactProfile } from './contacts';

function sanitizeFilenameSegment(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'conversation';
}

function formatExportTimestamp(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function buildConversationTextExport(
  conversation: Conversation,
  selfSenderId: string,
  selfDisplayName: string,
): string {
  const profile = getContactProfile(conversation);
  const exportedAt = new Date().toISOString();
  const flags = [
    conversation.pinned ? 'Pinned' : null,
    conversation.archived ? 'Archived' : null,
    conversation.blocked ? 'Blocked' : null,
  ].filter(Boolean);

  const headerLines = [
    `Conversation: ${profile.displayName}${profile.hasNickname ? ` (${profile.originalName})` : ''}`,
    `Handle: ${profile.handle}`,
    `Exported: ${formatExportTimestamp(exportedAt)}`,
    `Messages: ${conversation.messages.length}`,
    ...(flags.length > 0 ? [`Status: ${flags.join(', ')}`] : []),
    '----------------------------------------',
  ];

  if (conversation.messages.length === 0) {
    return [...headerLines, 'No messages in this conversation yet.'].join('\n');
  }

  const messageBlocks = conversation.messages.map((message) => {
    const isOutgoing = message.sender.senderId === selfSenderId;
    const senderLabel = isOutgoing ? `${selfDisplayName} (You)` : profile.displayName;
    const timestamp = formatExportTimestamp(message.sentDate);
    const statusSuffix = isOutgoing && message.status ? ` [${message.status}]` : '';
    const pinnedSuffix = message.pinned ? ' [Pinned]' : '';
    const lines: string[] = [`[${timestamp}] ${senderLabel}${statusSuffix}${pinnedSuffix}:`];

    if (message.text) {
      lines.push(`  ${message.text}`);
    }
    if (message.photo) {
      lines.push(`  [Photo attachment: ${message.photo.alt}]`);
    }
    if (message.voiceNote) {
      lines.push(`  [Voice note: ${formatDurationLabel(message.voiceNote.durationSec)}]`);
    }
    const reactionEntries = Object.entries(message.reactions ?? {}).filter(
      ([, users]) => users.length > 0,
    );
    if (reactionEntries.length > 0) {
      const formattedReactions = reactionEntries
        .map(([emoji, users]) => `${emoji} ${users.length}`)
        .join(', ');
      lines.push(`  Reactions: ${formattedReactions}`);
    }

    return lines.join('\n');
  });

  return [...headerLines, ...messageBlocks].join('\n\n');
}

export function buildConversationJsonExport(
  conversation: Conversation,
  selfSenderId: string,
  selfDisplayName: string,
): string {
  const profile = getContactProfile(conversation);
  const payload = {
    exportedAt: new Date().toISOString(),
    conversation: {
      id: conversation.id,
      displayName: profile.displayName,
      contactName: profile.originalName,
      nickname: conversation.nickname ?? null,
      handle: profile.handle,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      pinned: Boolean(conversation.pinned),
      archived: Boolean(conversation.archived),
      blocked: Boolean(conversation.blocked),
      unreadCount: conversation.unreadCount ?? 0,
    },
    messageCount: conversation.messages.length,
    messages: conversation.messages.map((message) => {
      const isOutgoing = message.sender.senderId === selfSenderId;
      return {
        messageId: message.messageId,
        sentDate: message.sentDate,
        direction: isOutgoing ? 'outgoing' : 'incoming',
        senderId: message.sender.senderId,
        senderName: isOutgoing ? selfDisplayName : profile.displayName,
        text: message.text,
        status: isOutgoing ? (message.status ?? 'read') : undefined,
        pinned: Boolean(message.pinned),
        photo: message.photo ?? undefined,
        voiceNote: message.voiceNote ?? undefined,
        reactions: message.reactions ?? undefined,
      };
    }),
  };

  return JSON.stringify(payload, null, 2);
}

export function downloadConversationExport(
  conversation: Conversation,
  format: 'txt' | 'json',
  selfSenderId: string,
  selfDisplayName: string,
): void {
  const profile = getContactProfile(conversation);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const slug = sanitizeFilenameSegment(profile.displayName);
  const filename = `mellow-${slug}-${dateStamp}.${format}`;

  const content =
    format === 'json'
      ? buildConversationJsonExport(conversation, selfSenderId, selfDisplayName)
      : buildConversationTextExport(conversation, selfSenderId, selfDisplayName);

  const mimeType =
    format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
