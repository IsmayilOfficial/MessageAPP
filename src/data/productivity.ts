import {
  ChatFolder,
  Conversation,
  DisappearingDurationSec,
  MessageTemplate,
  ScheduledMessage,
  UserProfile,
} from '../types/messages';
import { isIdbRef } from '../utils/mediaStore';

export const FOLDER_COLORS = [
  '#7165e8',
  '#0f82b8',
  '#2c8a66',
  '#d44d72',
  '#d97706',
  '#64748b',
] as const;

export const DEFAULT_FOLDERS: ChatFolder[] = [
  { id: 'work', name: 'Work', color: '#0f82b8' },
  { id: 'friends', name: 'Friends', color: '#2c8a66' },
  { id: 'projects', name: 'Projects', color: '#7165e8' },
];

export const DEFAULT_TEMPLATES: MessageTemplate[] = [
  {
    id: 'tpl-ack',
    title: 'Quick ack',
    body: 'Got it, thanks for the update! I will take a look shortly.',
  },
  {
    id: 'tpl-followup',
    title: 'Follow up',
    body: 'Just checking in on this — let me know if you need anything from my side.',
  },
  {
    id: 'tpl-sync',
    title: 'Meet later',
    body: 'Want to do a quick 15-minute sync later today?',
  },
  {
    id: 'tpl-wrap',
    title: 'Wrap up',
    body: 'Sounds like a plan. Thanks everyone — talk soon!',
  },
];

export const DISAPPEARING_OPTIONS: Array<{ value: DisappearingDurationSec; label: string; shortLabel: string }> = [
  { value: 0, label: 'Off', shortLabel: 'Off' },
  { value: 60, label: '1 minute', shortLabel: '1m' },
  { value: 300, label: '5 minutes', shortLabel: '5m' },
  { value: 3600, label: '1 hour', shortLabel: '1h' },
  { value: 86400, label: '24 hours', shortLabel: '24h' },
  { value: 604800, label: '7 days', shortLabel: '7d' },
];

export function formatDisappearingShort(seconds?: number): string {
  if (!seconds) return '';
  const match = DISAPPEARING_OPTIONS.find((item) => item.value === seconds);
  if (match) return match.shortLabel;
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))}m`;
  if (seconds < 86400) return `${Math.max(1, Math.round(seconds / 3600))}h`;
  return `${Math.max(1, Math.round(seconds / 86400))}d`;
}

export function formatRemainingTime(expiresAt: string, nowMs = Date.now()): string {
  const targetMs = new Date(expiresAt).getTime();
  if (Number.isNaN(targetMs)) return '';
  const diffSec = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  if (diffSec === 0) return 'Expiring';
  if (diffSec < 60) return `${diffSec}s`;
  if (diffSec < 3600) return `${Math.ceil(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.ceil(diffSec / 3600)}h`;
  return `${Math.ceil(diffSec / 86400)}d`;
}

export function isValidDisappearingDuration(value: unknown): value is DisappearingDurationSec {
  return typeof value === 'number' && DISAPPEARING_OPTIONS.some((item) => item.value === value);
}

export function collectReferencedMediaRefs(
  conversations: Conversation[],
  scheduledMessages: ScheduledMessage[],
  userProfile?: UserProfile | null,
  customWallpaperUrl?: string | null,
): Set<string> {
  const refs = new Set<string>();
  const add = (value?: string | null) => {
    if (isIdbRef(value)) refs.add(value);
  };

  add(userProfile?.avatarUrl);
  add(customWallpaperUrl);

  for (const conv of conversations) {
    add(conv.avatarUrl);
    add(conv.customWallpaperUrl);
    for (const msg of conv.messages) {
      add(msg.photo?.url);
      add(msg.file?.url);
      add(msg.voiceNote?.audioDataUrl);
    }
  }

  for (const item of scheduledMessages) {
    add(item.photo?.url);
    add(item.file?.url);
    add(item.voiceNote?.audioDataUrl);
  }

  return refs;
}

export interface LocalLinkPreview {
  url: string;
  hostname: string;
  title: string;
  subtitle: string;
  monogram: string;
}

export function buildLocalLinkPreview(rawUrl: string): LocalLinkPreview | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const hostname = parsed.hostname.replace(/^www\./i, '');
    const rawPath = parsed.pathname.replace(/\/+$/, '');
    const segments = rawPath.split('/').filter(Boolean);
    const lastSegment = segments[segments.length - 1] ?? '';
    const humanSegment = lastSegment
      ? decodeURIComponent(lastSegment)
          .replace(/[-_]+/g, ' ')
          .replace(/\.\w+$/, '')
          .trim()
      : '';
    const title = humanSegment
      ? humanSegment.charAt(0).toUpperCase() + humanSegment.slice(1)
      : hostname;
    const subtitle = rawPath && rawPath !== '/' ? `${hostname}${rawPath}` : `${parsed.protocol.replace(':', '').toUpperCase()} link · ${hostname}`;
    const monogram = hostname.slice(0, 2).toUpperCase() || '↗';
    return {
      url: parsed.href,
      hostname,
      title: title.slice(0, 64),
      subtitle: subtitle.slice(0, 72),
      monogram,
    };
  } catch {
    return null;
  }
}

export function getActiveMentionQuery(text: string, caretPos: number): { start: number; query: string } | null {
  const before = text.slice(0, caretPos);
  const match = /(?:^|\s)@([A-Za-z0-9._-]{0,24})$/.exec(before);
  if (!match) return null;
  const query = match[1] ?? '';
  const start = before.length - query.length - 1;
  return { start, query };
}
