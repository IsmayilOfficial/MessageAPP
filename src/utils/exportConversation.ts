import { AccentColor, isValidAccentColor, MessageDensity } from '../data/accents';
import { ChatWallpaperId, isValidWallpaperId } from '../data/wallpapers';
import {
  ChatFolder,
  Conversation,
  MessageReminder,
  MessageTemplate,
  ScheduledMessage,
  UserProfile,
} from '../types/messages';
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildConversationMarkdownExport(
  conversation: Conversation,
  selfSenderId: string,
  selfDisplayName: string,
): string {
  const profile = getContactProfile(conversation);
  const exportedAt = new Date().toISOString();
  const headerLines = [
    `# ${profile.displayName}${profile.hasNickname ? ` (${profile.originalName})` : ''}`,
    '',
    `- **Handle:** ${profile.handle}`,
    `- **Exported:** ${formatExportTimestamp(exportedAt)}`,
    `- **Messages:** ${conversation.messages.length}`,
    ...(conversation.privateNotes?.trim() ? [`- **Private notes:** ${conversation.privateNotes.trim()}`] : []),
    '',
    '---',
    '',
  ];

  if (conversation.messages.length === 0) {
    return [...headerLines, '_No messages in this conversation yet._'].join('\n');
  }

  const blocks = conversation.messages.map((message) => {
    const isOutgoing = message.sender.senderId === selfSenderId;
    const senderLabel = isOutgoing
      ? `${selfDisplayName} (You)`
      : (conversation.isGroup ? message.sender.displayName : profile.displayName);
    const timestamp = formatExportTimestamp(message.sentDate);
    const tags = [
      message.pinned ? 'Pinned' : null,
      message.starred ? 'Starred' : null,
      message.forwarded ? 'Forwarded' : null,
      message.editedAt ? 'Edited' : null,
      isOutgoing && message.status ? message.status : null,
    ].filter(Boolean);
    const tagStr = tags.length > 0 ? ` · _${tags.join(', ')}_` : '';
    const lines: string[] = [`### ${senderLabel} — ${timestamp}${tagStr}`, ''];

    if (message.replyTo) {
      lines.push(`> **Replying to ${message.replyTo.senderName}:** ${getReplySummary(message.replyTo)}`, '');
    }
    if (message.text) {
      lines.push(message.text, '');
    }
    if (message.photo) {
      lines.push(`- 📷 Photo: ${message.photo.alt}`, '');
    }
    if (message.file) {
      lines.push(`- 📎 File: \`${message.file.name}\` (${message.file.mimeType})`, '');
    }
    if (message.voiceNote) {
      lines.push(`- 🎤 Voice note (${formatDurationLabel(message.voiceNote.durationSec)})`, '');
    }
    if (message.poll) {
      lines.push(`**Poll:** ${message.poll.question}`);
      message.poll.options.forEach((opt) => {
        lines.push(`- ${opt.label} (${opt.voterIds.length} ${opt.voterIds.length === 1 ? 'vote' : 'votes'})`);
      });
      lines.push('');
    }
    const reactionEntries = Object.entries(message.reactions ?? {}).filter(([, users]) => users.length > 0);
    if (reactionEntries.length > 0) {
      lines.push(`_Reactions:_ ${reactionEntries.map(([emoji, users]) => `${emoji} ${users.length}`).join(' · ')}`, '');
    }
    return lines.join('\n').trimEnd();
  });

  return [...headerLines, blocks.join('\n\n')].join('\n');
}

export function buildConversationHtmlExport(
  conversation: Conversation,
  selfSenderId: string,
  selfDisplayName: string,
): string {
  const profile = getContactProfile(conversation);
  const exportedAt = formatExportTimestamp(new Date().toISOString());
  const title = `mellow. — ${profile.displayName}`;

  const messageHtml = conversation.messages.length === 0
    ? '<p class="empty">No messages in this conversation yet.</p>'
    : conversation.messages
        .map((message) => {
          const isOutgoing = message.sender.senderId === selfSenderId;
          const senderLabel = isOutgoing
            ? `${selfDisplayName} (You)`
            : (conversation.isGroup ? message.sender.displayName : profile.displayName);
          const timestamp = formatExportTimestamp(message.sentDate);
          const badges = [
            message.pinned ? 'Pinned' : null,
            message.starred ? 'Starred' : null,
            message.forwarded ? 'Forwarded' : null,
            message.editedAt ? 'Edited' : null,
          ]
            .filter(Boolean)
            .map((b) => `<span class="badge">${escapeHtml(String(b))}</span>`)
            .join('');
          const replyHtml = message.replyTo
            ? `<div class="reply"><strong>${escapeHtml(message.replyTo.senderName)}:</strong> ${escapeHtml(getReplySummary(message.replyTo))}</div>`
            : '';
          const textHtml = message.text
            ? `<div class="text">${escapeHtml(message.text).replace(/\n/g, '<br />')}</div>`
            : '';
          const photoHtml = message.photo
            ? `<div class="attachment">Photo: ${escapeHtml(message.photo.alt)}</div>`
            : '';
          const fileHtml = message.file
            ? `<div class="attachment">File: ${escapeHtml(message.file.name)} (${escapeHtml(message.file.mimeType)})</div>`
            : '';
          const voiceHtml = message.voiceNote
            ? `<div class="attachment">Voice note (${escapeHtml(formatDurationLabel(message.voiceNote.durationSec))})</div>`
            : '';
          const pollHtml = message.poll
            ? `<div class="poll"><strong>Poll: ${escapeHtml(message.poll.question)}</strong><ul>${message.poll.options
                .map((opt) => `<li>${escapeHtml(opt.label)} — ${opt.voterIds.length} ${opt.voterIds.length === 1 ? 'vote' : 'votes'}</li>`)
                .join('')}</ul></div>`
            : '';
          const reactionEntries = Object.entries(message.reactions ?? {}).filter(([, users]) => users.length > 0);
          const reactionsHtml = reactionEntries.length > 0
            ? `<div class="reactions">${reactionEntries
                .map(([emoji, users]) => `<span>${escapeHtml(emoji)} ${users.length}</span>`)
                .join('')}</div>`
            : '';

          return `<article class="msg ${isOutgoing ? 'out' : 'in'}">
            <div class="meta">
              <strong>${escapeHtml(senderLabel)}</strong>
              <span class="time">${escapeHtml(timestamp)}</span>
              ${badges}
            </div>
            ${replyHtml}
            ${textHtml}
            ${photoHtml}
            ${fileHtml}
            ${voiceHtml}
            ${pollHtml}
            ${reactionsHtml}
          </article>`;
        })
        .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1d222b;
      background: #f6f7fb;
      line-height: 1.5;
    }
    .sheet {
      max-width: 760px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e3e7f0;
      border-radius: 16px;
      padding: 28px 32px;
    }
    header {
      border-bottom: 1px solid #e6eaf2;
      padding-bottom: 16px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    h1 { margin: 0 0 4px; font-size: 22px; letter-spacing: -0.02em; }
    .sub { margin: 0; color: #647084; font-size: 13px; }
    .print-btn {
      padding: 8px 14px;
      border-radius: 10px;
      border: 1px solid #d5dceb;
      background: #f4f6fc;
      color: #2f384a;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .thread { display: flex; flex-direction: column; gap: 12px; }
    .msg {
      padding: 12px 14px;
      border-radius: 12px;
      border: 1px solid #e8ecf4;
      background: #fafbfe;
      break-inside: avoid;
    }
    .msg.out {
      background: #f1efff;
      border-color: #dcd7ff;
      margin-left: 36px;
    }
    .msg.in { margin-right: 36px; }
    .meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 12px;
      margin-bottom: 4px;
    }
    .time { color: #6d788b; }
    .badge {
      padding: 1px 6px;
      border-radius: 6px;
      background: rgba(113, 101, 232, 0.12);
      color: #5548c9;
      font-size: 11px;
      font-weight: 600;
    }
    .reply {
      border-left: 3px solid #7165e8;
      padding: 4px 10px;
      margin: 6px 0;
      background: rgba(113, 101, 232, 0.06);
      font-size: 12px;
      color: #4c5566;
      border-radius: 0 6px 6px 0;
    }
    .text { font-size: 14px; word-break: break-word; }
    .attachment, .poll {
      margin-top: 6px;
      padding: 8px 10px;
      border-radius: 8px;
      background: rgba(29, 34, 43, 0.04);
      font-size: 13px;
    }
    .poll ul { margin: 6px 0 0; padding-left: 18px; }
    .reactions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; font-size: 12px; color: #4f596b; }
    .empty { color: #6d788b; font-style: italic; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; border-radius: 0; padding: 0; max-width: none; }
      .print-btn { display: none; }
      .msg.out { margin-left: 24px; }
      .msg.in { margin-right: 24px; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header>
      <div>
        <h1>${escapeHtml(profile.displayName)}</h1>
        <p class="sub">${escapeHtml(profile.handle)} · ${conversation.messages.length} messages · Exported ${escapeHtml(exportedAt)}</p>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </header>
    <section class="thread">
      ${messageHtml}
    </section>
  </main>
</body>
</html>`;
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
  format: 'txt' | 'json' | 'md' | 'html',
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
      : format === 'md'
        ? buildConversationMarkdownExport(conversation, selfSenderId, selfDisplayName)
        : format === 'html'
          ? buildConversationHtmlExport(conversation, selfSenderId, selfDisplayName)
          : buildConversationTextExport(conversation, selfSenderId, selfDisplayName);

  const mimeType =
    format === 'json'
      ? 'application/json;charset=utf-8'
      : format === 'md'
        ? 'text/markdown;charset=utf-8'
        : format === 'html'
          ? 'text/html;charset=utf-8'
          : 'text/plain;charset=utf-8';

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
    customWallpaperUrl?: string;
    readReceiptsEnabled: boolean;
    accent?: AccentColor;
    density?: MessageDensity;
    soundEnabled?: boolean;
    hidePreviews?: boolean;
  };
  conversations: Conversation[];
  scheduledMessages: ScheduledMessage[];
  drafts: Record<string, string>;
  folders?: ChatFolder[];
  templates?: MessageTemplate[];
  reminders?: MessageReminder[];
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
    avatarUrl: typeof rawProfile.avatarUrl === 'string' && rawProfile.avatarUrl.trim()
      ? rawProfile.avatarUrl.trim()
      : undefined,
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
  const accent: AccentColor | undefined =
    typeof rawSettings.accent === 'string' && isValidAccentColor(rawSettings.accent)
      ? rawSettings.accent
      : undefined;
  const density: MessageDensity | undefined =
    rawSettings.density === 'compact' || rawSettings.density === 'comfortable'
      ? rawSettings.density
      : undefined;
  const soundEnabled: boolean | undefined =
    typeof rawSettings.soundEnabled === 'boolean' ? rawSettings.soundEnabled : undefined;
  const customWallpaperUrl: string | undefined =
    typeof rawSettings.customWallpaperUrl === 'string' && rawSettings.customWallpaperUrl.trim()
      ? rawSettings.customWallpaperUrl.trim()
      : undefined;
  const hidePreviews: boolean | undefined =
    typeof rawSettings.hidePreviews === 'boolean' ? rawSettings.hidePreviews : undefined;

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

  const folders: ChatFolder[] | undefined = Array.isArray(record.folders)
    ? record.folders.filter(
        (item): item is ChatFolder =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as ChatFolder).id === 'string' &&
              typeof (item as ChatFolder).name === 'string' &&
              typeof (item as ChatFolder).color === 'string',
          ),
      )
    : undefined;

  const templates: MessageTemplate[] | undefined = Array.isArray(record.templates)
    ? record.templates.filter(
        (item): item is MessageTemplate =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as MessageTemplate).id === 'string' &&
              typeof (item as MessageTemplate).title === 'string' &&
              typeof (item as MessageTemplate).body === 'string',
          ),
      )
    : undefined;

  const reminders: MessageReminder[] | undefined = Array.isArray(record.reminders)
    ? record.reminders.filter(
        (item): item is MessageReminder =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as MessageReminder).id === 'string' &&
              typeof (item as MessageReminder).conversationId === 'string' &&
              typeof (item as MessageReminder).messageId === 'string' &&
              typeof (item as MessageReminder).remindAt === 'string',
          ),
      )
    : undefined;

  return {
    ok: true,
    data: {
      app: 'mellow',
      version: 1,
      exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : new Date().toISOString(),
      profile,
      settings: {
        theme,
        wallpaper,
        ...(customWallpaperUrl ? { customWallpaperUrl } : {}),
        readReceiptsEnabled,
        ...(accent ? { accent } : {}),
        ...(density ? { density } : {}),
        ...(typeof soundEnabled === 'boolean' ? { soundEnabled } : {}),
        ...(typeof hidePreviews === 'boolean' ? { hidePreviews } : {}),
      },
      conversations: validConversations,
      scheduledMessages,
      drafts,
      ...(folders ? { folders } : {}),
      ...(templates ? { templates } : {}),
      ...(reminders ? { reminders } : {}),
    },
  };
}
