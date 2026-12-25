import { ChatMessage, ReplyReference } from '../types/messages';

export function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function compactCodeFences(value: string): string {
  return value.replace(/```[\w-]*\n?[\s\S]*?```/g, '[code]').replace(/\s+/g, ' ').trim();
}

export function getMessageSummary(message: Pick<ChatMessage, 'text' | 'photo' | 'file' | 'voiceNote' | 'poll'>): string {
  const trimmed = compactCodeFences(message.text);
  if (trimmed) return trimmed;
  if (message.poll) return `Poll: ${message.poll.question}`;
  if (message.file) return `File: ${message.file.name}`;
  if (message.voiceNote) return `Voice note (${formatDurationLabel(message.voiceNote.durationSec)})`;
  if (message.photo) return `Photo: ${message.photo.alt}`;
  return 'Message';
}

export function getReplySummary(reply: ReplyReference): string {
  const trimmed = compactCodeFences(reply.text);
  if (trimmed) return trimmed;
  if (reply.hasPoll) return 'Poll';
  if (reply.hasFile) return 'File attachment';
  if (reply.hasVoiceNote) return 'Voice note';
  if (reply.hasPhoto) return 'Photo';
  return 'Message';
}

export function getCalendarDayKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatDateDivider(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(undefined, {
    weekday: sameYear ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  }).format(date);
}

export function splitTextBySearch(
  text: string,
  query: string,
): Array<{ text: string; match: boolean }> {
  const needle = query.trim();
  if (!needle) return [{ text, match: false }];
  const lowerText = text.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const segments: Array<{ text: string; match: boolean }> = [];
  let cursor = 0;

  while (cursor < text.length) {
    const matchIndex = lowerText.indexOf(lowerNeedle, cursor);
    if (matchIndex === -1) {
      segments.push({ text: text.slice(cursor), match: false });
      break;
    }
    if (matchIndex > cursor) {
      segments.push({ text: text.slice(cursor, matchIndex), match: false });
    }
    segments.push({ text: text.slice(matchIndex, matchIndex + needle.length), match: true });
    cursor = matchIndex + needle.length;
  }

  return segments;
}
