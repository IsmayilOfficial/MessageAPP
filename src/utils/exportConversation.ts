import { ChatWallpaperId, isValidWallpaperId } from '../data/wallpapers';
import { Conversation, ScheduledMessage, UserProfile } from '../types/messages';
import { getContactProfile } from './contacts';
import { getReplySummary } from './messageFormatting';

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
    conversation.muted ? 'Muted' : null,
    conversation.blocked ? 'Blocked' : null,
    conversation.readReceipts === false ? 'Read receipts off' : null,
  ].filter(Boolean);

  const headerLines = [
    `Conversation: ${profile.displayName}${profile.hasNickname ? ` (${profile.originalName})` : ''}`,
    `Handle: ${profile.handle}`,
    `Exported: ${formatExportTimestamp(exportedAt)}`,
    `Messages: ${conversation.messages.length}`,
    ...(conversation.wallpaper ? [`Wallpaper: ${conversation.wallpaper}`] : []),
    ...(flags.length > 0 ? [`Status: ${flags.join(', ')}`] : []),
    ...(conversation.privateNotes?.trim() ? [`Private notes: ${conversation.privateNotes.trim()}`] : []),
    '----------------------------------------',
  ];

  if (conversation.messages.length === 0) {
    return [...headerLines, 'No messages in this conversation yet.'].join('\n');
  }

  const messageBlocks = conversation.messages.map((message) => {
    const isOutgoing = message.sender.senderId === selfSenderId;
    const senderLabel = isOutgoing
      ? `${selfDisplayName} (You)`
      : (conversation.isGroup ? message.sender.displayName : profile.displayName);
    const timestamp = formatExportTimestamp(message.sentDate);
    const statusSuffix = isOutgoing && message.status ? ` [${message.status}]` : '';
    const pinnedSuffix = message.pinned ? ' [Pinned]' : '';
    const starredSuffix = message.starred ? ' [Starred]' : '';
    const forwardedSuffix = message.forwarded ? ' [Forwarded]' : '';
    const editedSuffix = message.editedAt ? ' [Edited]' : '';
    const lines: string[] = [
      `[${timestamp}] ${senderLabel}${statusSuffix}${pinnedSuffix}${starredSuffix}${forwardedSuffix}${editedSuffix}:`,
    ];

    if (message.replyTo) {
      lines.push(`  > Replying to ${message.replyTo.senderName}: ${getReplySummary(message.replyTo)}`);
    }
    if (message.text) {
      lines.push(`  ${message.text}`);
    }
    if (message.photo) {
      lines.push(`  [Photo attachment: ${message.photo.alt}]`);
    }
    if (message.file) {
      lines.push(`  [File attachment: ${message.file.name} (${message.file.mimeType})]`);
    }
    if (message.voiceNote) {
      lines.push(`  [Voice note: ${formatDurationLabel(message.voiceNote.durationSec)}]`);
    }
    if (message.poll) {
      lines.push(`  [Poll: ${message.poll.question}]`);
      message.poll.options.forEach((opt) => {
        lines.push(`    - ${opt.label} (${opt.voterIds.length} votes)`);
      });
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
      privateNotes: conversation.privateNotes ?? null,
      pinned: Boolean(conversation.pinned),
      archived: Boolean(conversation.archived),
      muted: Boolean(conversation.muted),
      blocked: Boolean(conversation.blocked),
      readReceipts: conversation.readReceipts ?? null,
      wallpaper: conversation.wallpaper ?? null,
      unreadCount: conversation.unreadCount ?? 0,
      isGroup: Boolean(conversation.isGroup),
      members: conversation.members ?? undefined,
    },
    messageCount: conversation.messages.length,
    messages: conversation.messages.map((message) => {
      const isOutgoing = message.sender.senderId === selfSenderId;
      return {
        messageId: message.messageId,
        sentDate: message.sentDate,
        direction: isOutgoing ? 'outgoing' : 'incoming',
        senderId: message.sender.senderId,
        senderName: isOutgoing
          ? selfDisplayName
          : (conversation.isGroup ? message.sender.displayName : profile.displayName),
        text: message.text,
        status: isOutgoing ? (message.status ?? 'read') : undefined,
        pinned: Boolean(message.pinned),
        starred: Boolean(message.starred),
        forwarded: Boolean(message.forwarded),
        editedAt: message.editedAt ?? undefined,
        replyTo: message.replyTo ?? undefined,
        photo: message.photo ?? undefined,
        file: message.file ?? undefined,
        voiceNote: message.voiceNote ?? undefined,
        poll: message.poll ?? undefined,
        reactions: message.reactions ?? undefined,
      };
    }),
  };

  return JSON.stringify(payload, null, 2);
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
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

  triggerDownload(content, filename, mimeType);
}

export interface FullBackupPayload {
  app: 'mellow';
  version: 1;
  exportedAt: string;
  profile: UserProfile;
  settings: {
    theme: 'light' | 'dark';
    wallpaper: ChatWallpaperId;
    readReceiptsEnabled: boolean;
  };
  conversations: Conversation[];
  scheduledMessages: ScheduledMessage[];
  drafts: Record<string, string>;
}

export function downloadFullBackup(data: Omit<FullBackupPayload, 'app' | 'version' | 'exportedAt'>): void {
  const payload: FullBackupPayload = {
    app: 'mellow',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  const dateStamp = payload.exportedAt.slice(0, 10);
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `mellow-backup-${dateStamp}.json`,
    'application/json;charset=utf-8',
  );
}

export function parseFullBackupJson(rawText: string): { ok: true; data: FullBackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup file format is unrecognized.' };
  }

  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.conversations)) {
    return { ok: false, error: 'Backup is missing a valid conversations list.' };
  }

  const validConversations = record.conversations.filter(
    (item): item is Conversation =>
      Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as Conversation).id === 'string' &&
          typeof (item as Conversation).contactName === 'string' &&
          Array.isArray((item as Conversation).messages),
      ),
  );

  if (validConversations.length === 0 && record.conversations.length > 0) {
    return { ok: false, error: 'No valid conversations were found in this backup.' };
  }

  const rawProfile = (record.profile && typeof record.profile === 'object'
    ? record.profile
    : {}) as Record<string, unknown>;
  const profile: UserProfile = {
    displayName: typeof rawProfile.displayName === 'string' && rawProfile.displayName.trim()
      ? rawProfile.displayName.trim()
      : 'Alex Morgan',
    handle: typeof rawProfile.handle === 'string' ? rawProfile.handle.trim() : '@alexmorgan',
    statusText: typeof rawProfile.statusText === 'string' ? rawProfile.statusText.trim() : 'Available',
  };

  const rawSettings = (record.settings && typeof record.settings === 'object'
    ? record.settings
    : {}) as Record<string, unknown>;
  const theme: 'light' | 'dark' = rawSettings.theme === 'dark' ? 'dark' : 'light';
  const wallpaper: ChatWallpaperId =
    typeof rawSettings.wallpaper === 'string' && isValidWallpaperId(rawSettings.wallpaper)
      ? rawSettings.wallpaper
      : 'default';
  const readReceiptsEnabled =
    typeof rawSettings.readReceiptsEnabled === 'boolean' ? rawSettings.readReceiptsEnabled : true;

  const scheduledMessages: ScheduledMessage[] = Array.isArray(record.scheduledMessages)
    ? record.scheduledMessages.filter(
        (item): item is ScheduledMessage =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as ScheduledMessage).id === 'string' &&
              typeof (item as ScheduledMessage).conversationId === 'string' &&
              typeof (item as ScheduledMessage).scheduledFor === 'string',
          ),
      )
    : [];

  const drafts: Record<string, string> = {};
  if (record.drafts && typeof record.drafts === 'object' && !Array.isArray(record.drafts)) {
    for (const [key, value] of Object.entries(record.drafts as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) {
        drafts[key] = value;
      }
    }
  }

  return {
    ok: true,
    data: {
      app: 'mellow',
      version: 1,
      exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : new Date().toISOString(),
      profile,
      settings: { theme, wallpaper, readReceiptsEnabled },
      conversations: validConversations,
      scheduledMessages,
      drafts,
    },
  };
}
