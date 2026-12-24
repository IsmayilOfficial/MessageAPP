import { ChangeEvent, ClipboardEvent, DragEvent, FormEvent, KeyboardEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ContactManagerDialog } from './components/ContactManagerDialog';
import { EmojiPickerPopover } from './components/EmojiPickerPopover';
import { ForwardMessageDialog } from './components/ForwardMessageDialog';
import { GroupChatDialog } from './components/GroupChatDialog';
import { NewContactDialog, NewContactInput } from './components/NewContactDialog';
import { PollCard } from './components/PollCard';
import { PollCreatorModal } from './components/PollCreatorModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallBanner';
import { QuickSwitcherModal } from './components/QuickSwitcherModal';
import { SettingsDialog } from './components/SettingsDialog';
import { SharedMediaDrawer } from './components/SharedMediaDrawer';
import { StarredMessagesDialog } from './components/StarredMessagesDialog';
import { AccentColor, isValidAccentColor, MessageDensity } from './data/accents';
import { currentUser, initialConversations } from './data/initialMessages';
import { samplePhotos } from './data/samplePhotos';
import { CHAT_WALLPAPERS, ChatWallpaperId, isValidWallpaperId } from './data/wallpapers';
import { ChatMessage, Conversation, ConversationFilter, GroupMember, MessageStatus, PhotoAttachment, PollAttachment, ReplyReference, ScheduledMessage, UserProfile, VoiceNoteAttachment } from './types/messages';
import { getContactDisplayName, getContactProfile, getInitials } from './utils/contacts';
import { downloadConversationExport, downloadFullBackup, FullBackupPayload } from './utils/exportConversation';
import { formatDateDivider, getCalendarDayKey, getMessageSummary, getReplySummary } from './utils/messageFormatting';
import { renderRichMessageText } from './utils/richText';
import { playMessageChime } from './utils/sound';

const STORAGE_KEY = 'mymessages.conversations.v1';
const SCHEDULED_STORAGE_KEY = 'mymessages.scheduled.v1';
const THEME_KEY = 'mymessages.theme.v1';
const ACCENT_KEY = 'mymessages.accent.v1';
const DENSITY_KEY = 'mymessages.density.v1';
const SOUND_KEY = 'mymessages.sound.v1';
const WALLPAPER_KEY = 'mymessages.wallpaper.v1';
const READ_RECEIPTS_KEY = 'mymessages.readReceipts.v1';
const PLAYBACK_SPEED_KEY = 'mymessages.playbackSpeed.v1';
const PROFILE_STORAGE_KEY = 'mymessages.profile.v1';
const DRAFTS_STORAGE_KEY = 'mymessages.drafts.v1';
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🎉'] as const;
const PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
const DEFAULT_PROFILE: UserProfile = {
  displayName: currentUser.displayName,
  handle: '@alexmorgan',
  statusText: 'Personal workspace',
};

function readConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialConversations;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as Conversation[];
  } catch {
    // Invalid or unavailable browser storage falls back to the bundled demo data.
  }
  return initialConversations;
}

function readScheduledMessages(): ScheduledMessage[] {
  try {
    const raw = localStorage.getItem(SCHEDULED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as ScheduledMessage[];
  } catch {
    // Invalid storage falls back to an empty schedule queue.
  }
  return [];
}

function readTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readWallpaper(): ChatWallpaperId {
  try {
    const saved = localStorage.getItem(WALLPAPER_KEY);
    return isValidWallpaperId(saved) ? saved : 'default';
  } catch {
    return 'default';
  }
}

function readReadReceipts(): boolean {
  try {
    return localStorage.getItem(READ_RECEIPTS_KEY) !== 'false';
  } catch {
    return true;
  }
}

function readPlaybackSpeed(): PlaybackSpeed {
  try {
    const raw = Number(localStorage.getItem(PLAYBACK_SPEED_KEY));
    if (raw === 1.5 || raw === 2) return raw;
  } catch {
    // Fallback to normal speed.
  }
  return 1;
}

function readProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (parsed && typeof parsed.displayName === 'string' && parsed.displayName.trim()) {
      return {
        displayName: parsed.displayName.trim(),
        handle: typeof parsed.handle === 'string' && parsed.handle.trim() ? parsed.handle.trim() : DEFAULT_PROFILE.handle,
        statusText: typeof parsed.statusText === 'string' && parsed.statusText.trim() ? parsed.statusText.trim() : DEFAULT_PROFILE.statusText,
      };
    }
  } catch {
    // Fallback to default demo profile.
  }
  return DEFAULT_PROFILE;
}

function readDrafts(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof value === 'string' && value.trim()) {
          cleaned[key] = value;
        }
      }
      return cleaned;
    }
  } catch {
    // Fallback to empty drafts map.
  }
  return {};
}

function readAccent(): AccentColor {
  try {
    const saved = localStorage.getItem(ACCENT_KEY);
    return isValidAccentColor(saved) ? saved : 'lavender';
  } catch {
    return 'lavender';
  }
}

function readDensity(): MessageDensity {
  try {
    return localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

function readSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'false';
  } catch {
    return true;
  }
}

const initials = getInitials;

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

function formatListTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? formatTime(value)
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function formatDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseLocalDateTimeInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day, hours, minutes] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes), 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatScheduledTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const timeText = formatTime(iso);
  if (date.toDateString() === now.toDateString()) {
    return `Today at ${timeText}`;
  }
  if (date.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow at ${timeText}`;
  }
  const dayText = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
  return `${dayText} at ${timeText}`;
}

function Icon({ name, size = 18 }: { name: 'search' | 'plus' | 'moon' | 'sun' | 'send' | 'smile' | 'paperclip' | 'more' | 'back' | 'message' | 'chevron' | 'chevronUp' | 'chevronDown' | 'check' | 'checkDouble' | 'image' | 'close' | 'mic' | 'stop' | 'play' | 'pause' | 'trash' | 'pin' | 'archive' | 'mail' | 'rotateCcw' | 'users' | 'ban' | 'download' | 'fileText' | 'palette' | 'clock' | 'reply' | 'forward' | 'edit' | 'bell' | 'bellOff' | 'copy' | 'settings' | 'layoutPanel' | 'star' | 'barChart' | 'checkSquare' | 'arrowDown'; size?: number }) {
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    smile: <><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></>,
    paperclip: <path d="m21.4 11.1-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5" />,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    back: <path d="m15 18-6-6 6-6" />,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    chevronUp: <path d="m18 15-6-6-6 6" />,
    chevronDown: <path d="m6 9 6 6 6-6" />,
    check: <path d="M5 12.5 9.5 17 19 7.5" />,
    checkDouble: <><path d="M2.5 12.5 7 17l9.5-9.5" /><path d="M9.5 16.5 11 18l10.5-10.5" /></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 16-5-5-6 6-2-2-5 5" /></>,
    close: <path d="M18 6 6 18M6 6l12 12" />,
    mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" /></>,
    stop: <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none" />,
    play: <path d="M7.5 5.5 18.5 12l-11 6.5V5.5Z" fill="currentColor" stroke="none" />,
    pause: <><rect x="6.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none" /><rect x="14" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none" /></>,
    trash: <><path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M18.5 6l-.8 13.1a2 2 0 0 1-2 1.9H8.3a2 2 0 0 1-2-1.9L5.5 6" /></>,
    pin: <path d="m14 4 6 6-2 2-2.5-.5-4 4 .5 3.5-1.5 1.5-4-4-4 4 4-4-4-4L5 11l3.5.5 4-4L12 5l2-1Z" />,
    archive: <><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    rotateCcw: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    ban: <><circle cx="12" cy="12" r="9" /><path d="m6.2 6.2 11.6 11.6" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>,
    fileText: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" /><path d="M16 13H8M16 17H8M10 9H8" /></>,
    palette: <><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6Z" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    reply: <><polyline points="9 17 4 12 9 7" /><path d="M20 18v-2a4 4 0 0 0-4-4H4" /></>,
    forward: <><polyline points="15 17 20 12 15 7" /><path d="M4 18v-2a4 4 0 0 1 4-4h12" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>,
    bellOff: <><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" /><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /><path d="m2 2 20 20" /></>,
    copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></>,
    layoutPanel: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M15 3v18" /></>,
    star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
    barChart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    checkSquare: <><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></>,
    arrowDown: <><path d="M12 5v14M19 12l-7 7-7-7" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  return <div className={large ? 'avatar avatar-large' : 'avatar'} aria-label={name}>{initials(name) || '?'}</div>;
}

function VoiceNotePlayer({
  voiceNote,
  isPlaying,
  progress,
  onToggle,
  playbackSpeed = 1,
  onCycleSpeed,
  variant = 'incoming',
}: {
  voiceNote: VoiceNoteAttachment;
  isPlaying: boolean;
  progress: number;
  onToggle: () => void;
  playbackSpeed?: PlaybackSpeed;
  onCycleSpeed?: () => void;
  variant?: 'incoming' | 'outgoing' | 'staged';
}) {
  const displayTime = isPlaying
    ? formatDuration(Math.round(voiceNote.durationSec * progress))
    : formatDuration(voiceNote.durationSec);

  return (
    <div className={`voice-note voice-note-${variant}`}>
      <button
        type="button"
        className="voice-play-button"
        onClick={onToggle}
        aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} size={14} />
      </button>
      <div className="voice-waveform" aria-hidden="true">
        {voiceNote.waveform.map((height, idx) => {
          const barThreshold = (idx + 0.5) / voiceNote.waveform.length;
          const active = progress >= barThreshold;
          return (
            <span
              key={idx}
              className={`voice-bar ${active ? 'voice-bar-active' : ''}`}
              style={{ height: `${Math.round(height * 100)}%` }}
            />
          );
        })}
      </div>
      <span className="voice-duration">{displayTime}</span>
      {onCycleSpeed && (
        <button
          type="button"
          className={`voice-speed-button ${playbackSpeed !== 1 ? 'voice-speed-button-active' : ''}`}
          onClick={onCycleSpeed}
          aria-label={`Playback speed ${playbackSpeed}x, switch speed`}
          title={`Playback speed: ${playbackSpeed}x`}
        >
          {playbackSpeed}x
        </button>
      )}
    </div>
  );
}

function PhotoImage({ photo, className }: { photo: PhotoAttachment; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={`photo-fallback ${className ?? ''}`} role="img" aria-label={photo.alt}>
        <Icon name="image" size={20} />
        <span>{photo.alt}</span>
      </div>
    );
  }
  return (
    <img
      src={photo.url}
      alt={photo.alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function createContactReply(userText: string, hasPhoto: boolean, hasVoiceNote: boolean): string {
  const lower = userText.trim().toLowerCase();
  if (hasVoiceNote && !lower) {
    const voiceReplies = [
      'Got your voice note — loud and clear!',
      'Just listened to your voice message, thanks!',
      'Heard you! Totally makes sense.',
    ];
    return voiceReplies[Math.floor(Date.now() / 1000) % voiceReplies.length];
  }
  if (hasVoiceNote) {
    return 'Thanks for the voice note and message!';
  }
  if (hasPhoto && !lower) {
    const photoReplies = [
      'Great shot! Looks awesome.',
      'Love that photo — thanks for sharing!',
      'Whoa, really nice view!',
    ];
    return photoReplies[Math.floor(Date.now() / 1000) % photoReplies.length];
  }
  if (hasPhoto) {
    return 'Nice photo! Thanks for sending that over.';
  }
  if (/\b(hi|hello|hey|yo|hiya)\b/.test(lower)) {
    return 'Hey! Good to hear from you — how are things going?';
  }
  if (/\b(bye|see ya|later|goodnight|gn)\b/.test(lower)) {
    return 'Talk soon! Take care.';
  }
  if (/\b(thanks|thank you|thx)\b/.test(lower)) {
    return 'Anytime! Let me know if you need anything else.';
  }
  if (lower.includes('?')) {
    return 'Good question — let me check on that and get right back to you.';
  }
  const replies = [
    'Got it, makes total sense!',
    'Sounds good to me 👍',
    'Nice — thanks for the update!',
    'Totally agree with that.',
  ];
  return replies[userText.length % replies.length];
}

const DEFAULT_WAVEFORM = [
  0.34, 0.56, 0.78, 0.45, 0.92, 0.64, 0.42, 0.74, 0.88, 0.51, 0.39, 0.81,
  0.96, 0.63, 0.48, 0.72, 0.55, 0.84, 0.67, 0.44, 0.69, 0.53, 0.38, 0.46,
];

const FILTER_OPTIONS: { id: ConversationFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'archived', label: 'Archived' },
];

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>(readConversations);
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>(readScheduledMessages);
  const [activeId, setActiveId] = useState<string | null>(
    () => conversations.find((item) => !item.archived)?.id ?? conversations[0]?.id ?? null,
  );
  const [query, setQuery] = useState('');
  const [conversationFilter, setConversationFilter] = useState<ConversationFilter>('all');
  const [drafts, setDrafts] = useState<Record<string, string>>(readDrafts);
  const [draft, setDraft] = useState(() => {
    const initialDrafts = readDrafts();
    const initialActiveId = conversations.find((item) => !item.archived)?.id ?? conversations[0]?.id ?? null;
    return initialActiveId ? (initialDrafts[initialActiveId] ?? '') : '';
  });
  const [userProfile, setUserProfile] = useState<UserProfile>(readProfile);
  const [theme, setTheme] = useState<'light' | 'dark'>(readTheme);
  const [accent, setAccent] = useState<AccentColor>(readAccent);
  const [density, setDensity] = useState<MessageDensity>(readDensity);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(readSoundEnabled);
  const [wallpaper, setWallpaper] = useState<ChatWallpaperId>(readWallpaper);
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState<boolean>(readReadReceipts);
  const [wallpaperMenuOpen, setWallpaperMenuOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [sharedDrawerOpen, setSharedDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [groupDialogMode, setGroupDialogMode] = useState<'create' | 'manage' | null>(null);
  const [starredOpen, setStarredOpen] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [bulkForwardingMessages, setBulkForwardingMessages] = useState<ChatMessage[]>([]);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [unreadWhileScrolled, setUnreadWhileScrolled] = useState(0);
  const [recordingIsReal, setRecordingIsReal] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dragCounterRef = useRef(0);
  const messageScrollRef = useRef<HTMLElement>(null);
  const isNearBottomRef = useRef(true);
  const realAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false);
  const [contactsDialogOpen, setContactsDialogOpen] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [typingByConversation, setTypingByConversation] = useState<Record<string, boolean>>({});
  const [photoTrayOpen, setPhotoTrayOpen] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<PhotoAttachment | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoAttachment | null>(null);
  const [schedulePopoverOpen, setSchedulePopoverOpen] = useState(false);
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [scheduleInputValue, setScheduleInputValue] = useState<string>(() => {
    const defaultDate = new Date(Date.now() + 15 * 60 * 1000);
    defaultDate.setSeconds(0, 0);
    return toLocalDateTimeInputValue(defaultDate);
  });
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [recordingBars, setRecordingBars] = useState<number[]>(DEFAULT_WAVEFORM);
  const [pendingVoiceNote, setPendingVoiceNote] = useState<VoiceNoteAttachment | null>(null);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(readPlaybackSpeed);
  const [pinnedDrawerOpen, setPinnedDrawerOpen] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [openMessageMenuId, setOpenMessageMenuId] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<{ conversationId: string; ref: ReplyReference } | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ messageId: string; text: string } | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);
  const [newContactDialogOpen, setNewContactDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'clear-all' | 'delete-chat' | 'reset-demo' | 'clear-chat-messages';
    conversationId?: string;
    contactName?: string;
  } | null>(null);
  const [unreadMarker, setUnreadMarker] = useState<{ conversationId: string; firstUnreadMessageId: string } | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);
  const chatSearchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const replyTimersRef = useRef<Record<string, number[]>>({});
  const recordingIntervalRef = useRef<number | null>(null);
  const recordingStartRef = useRef<number>(0);
  const playbackIntervalRef = useRef<number | null>(null);
  const voicePlaybackRef = useRef<{ durationSec: number; progress: number; lastTickAt: number } | null>(null);
  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;
  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;
  const readReceiptsRef = useRef(readReceiptsEnabled);
  readReceiptsRef.current = readReceiptsEnabled;
  const playbackSpeedRef = useRef<PlaybackSpeed>(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      Object.values(replyTimersRef.current).forEach((ids) =>
        ids.forEach((timerId) => window.clearTimeout(timerId)),
      );
      if (recordingIntervalRef.current !== null) window.clearInterval(recordingIntervalRef.current);
      if (playbackIntervalRef.current !== null) window.clearInterval(playbackIntervalRef.current);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); } catch { /* Storage is optional. */ }
  }, [conversations]);

  useEffect(() => {
    try { localStorage.setItem(SCHEDULED_STORAGE_KEY, JSON.stringify(scheduledMessages)); } catch { /* Storage is optional. */ }
  }, [scheduledMessages]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Storage is optional. */ }
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem(WALLPAPER_KEY, wallpaper); } catch { /* Storage is optional. */ }
  }, [wallpaper]);

  useEffect(() => {
    try { localStorage.setItem(READ_RECEIPTS_KEY, String(readReceiptsEnabled)); } catch { /* Storage is optional. */ }
  }, [readReceiptsEnabled]);

  useEffect(() => {
    try { localStorage.setItem(PLAYBACK_SPEED_KEY, String(playbackSpeed)); } catch { /* Storage is optional. */ }
  }, [playbackSpeed]);

  useEffect(() => {
    try { localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(userProfile)); } catch { /* Storage is optional. */ }
  }, [userProfile]);

  useEffect(() => {
    try { localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts)); } catch { /* Storage is optional. */ }
  }, [drafts]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try { localStorage.setItem(ACCENT_KEY, accent); } catch { /* Storage is optional. */ }
  }, [accent]);

  useEffect(() => {
    document.documentElement.dataset.density = density;
    try { localStorage.setItem(DENSITY_KEY, density); } catch { /* Storage is optional. */ }
  }, [density]);

  useEffect(() => {
    try { localStorage.setItem(SOUND_KEY, String(soundEnabled)); } catch { /* Storage is optional. */ }
  }, [soundEnabled]);

  useEffect(() => {
    if (realAudioRef.current) {
      realAudioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    const handleGlobalShortcuts = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setHeaderMenuOpen(false);
        setSidebarMenuOpen(false);
        setWallpaperMenuOpen(false);
        setEmojiPickerOpen(false);
        setQuickSwitcherOpen((open) => !open);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        if (activeIdRef.current && !contactsDialogOpen && !settingsOpen && !quickSwitcherOpen) {
          event.preventDefault();
          setChatSearchOpen(true);
          window.requestAnimationFrame(() => chatSearchInputRef.current?.focus());
        }
      }
    };
    document.addEventListener('keydown', handleGlobalShortcuts);
    return () => document.removeEventListener('keydown', handleGlobalShortcuts);
  }, [contactsDialogOpen, settingsOpen, quickSwitcherOpen]);

  const showToast = (message: string, actionLabel?: string, onAction?: () => void) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, actionLabel, onAction });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, actionLabel ? 5000 : 2800);
  };

  useEffect(() => {
    if (!openPickerId && !openMessageMenuId && !photoTrayOpen && !emojiPickerOpen && !schedulePopoverOpen && !lightboxPhoto && !headerMenuOpen && !sidebarMenuOpen && !contactsDialogOpen && !pinnedDrawerOpen && !wallpaperMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (openPickerId && !target?.closest('[data-reaction-scope]')) {
        setOpenPickerId(null);
      }
      if (openMessageMenuId && !target?.closest('[data-message-menu-scope]')) {
        setOpenMessageMenuId(null);
      }
      if (photoTrayOpen && !target?.closest('[data-photo-tray-scope]')) {
        setPhotoTrayOpen(false);
      }
      if (emojiPickerOpen && !target?.closest('[data-emoji-scope]')) {
        setEmojiPickerOpen(false);
      }
      if (schedulePopoverOpen && !target?.closest('[data-schedule-scope]')) {
        setSchedulePopoverOpen(false);
      }
      if (headerMenuOpen && !target?.closest('[data-header-menu-scope]')) {
        setHeaderMenuOpen(false);
      }
      if (wallpaperMenuOpen && !target?.closest('[data-wallpaper-scope]')) {
        setWallpaperMenuOpen(false);
      }
      if (sidebarMenuOpen && !target?.closest('[data-sidebar-menu-scope]')) {
        setSidebarMenuOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPickerId(null);
        setOpenMessageMenuId(null);
        setPhotoTrayOpen(false);
        setEmojiPickerOpen(false);
        setSchedulePopoverOpen(false);
        setHeaderMenuOpen(false);
        setWallpaperMenuOpen(false);
        setSidebarMenuOpen(false);
        setLightboxPhoto(null);
        setContactsDialogOpen(false);
        setPinnedDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPickerId, openMessageMenuId, photoTrayOpen, emojiPickerOpen, schedulePopoverOpen, lightboxPhoto, headerMenuOpen, sidebarMenuOpen, contactsDialogOpen, pinnedDrawerOpen, wallpaperMenuOpen]);

  useEffect(() => {
    if (chatSearchOpen) {
      const frame = window.requestAnimationFrame(() => chatSearchInputRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }
  }, [chatSearchOpen]);

  useEffect(() => {
    if (editingMessage) {
      const frame = window.requestAnimationFrame(() => {
        const el = editInputRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [editingMessage?.messageId]);

  const activeConversation = conversations.find((item) => item.id === activeId) ?? null;
  const activeDisplayName = activeConversation ? getContactDisplayName(activeConversation) : '';
  const activeProfile = activeConversation ? getContactProfile(activeConversation) : null;
  const activeReadReceiptsEnabled = activeConversation
    ? (activeConversation.readReceipts ?? readReceiptsEnabled)
    : readReceiptsEnabled;
  const activeHasCustomWallpaper = Boolean(
    activeConversation?.wallpaper && isValidWallpaperId(activeConversation.wallpaper),
  );
  const activeWallpaper: ChatWallpaperId =
    activeConversation?.wallpaper && isValidWallpaperId(activeConversation.wallpaper)
      ? activeConversation.wallpaper
      : wallpaper;
  const totalMessageCount = useMemo(
    () => conversations.reduce((sum, conv) => sum + conv.messages.length, 0),
    [conversations],
  );
  const activeReplyTarget = replyTarget && replyTarget.conversationId === activeId ? replyTarget.ref : null;
  const activeUnreadMarkerId = unreadMarker && unreadMarker.conversationId === activeId
    ? unreadMarker.firstUnreadMessageId
    : null;
  const chatSearchMatches = useMemo(() => {
    const q = chatSearchQuery.trim().toLowerCase();
    if (!chatSearchOpen || !q || !activeConversation) return [];
    return activeConversation.messages
      .filter((message) => message.text.toLowerCase().includes(q))
      .map((message) => message.messageId);
  }, [chatSearchOpen, chatSearchQuery, activeConversation]);
  const safeSearchMatchIdx = chatSearchMatches.length > 0
    ? activeSearchMatchIdx % chatSearchMatches.length
    : 0;
  const activeSearchMatchId = chatSearchMatches[safeSearchMatchIdx] ?? null;
  const activeScheduledMessages = useMemo(() => {
    if (!activeId) return [];
    return scheduledMessages
      .filter((item) => item.conversationId === activeId)
      .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());
  }, [scheduledMessages, activeId]);
  const pinnedMessages = useMemo(
    () => (activeConversation?.messages ?? []).filter((message) => Boolean(message.pinned)),
    [activeConversation],
  );
  const featuredPinnedMessage = pinnedMessages.length > 0 ? pinnedMessages[pinnedMessages.length - 1] : null;
  const isActiveContactTyping = activeConversation && !activeConversation.blocked
    ? Boolean(typingByConversation[activeConversation.id])
    : false;
  const filteredConversations = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const byTab = conversations.filter((conversation) => {
      if (conversationFilter === 'archived') return Boolean(conversation.archived);
      if (conversation.archived) return false;
      if (conversationFilter === 'unread') return (conversation.unreadCount ?? 0) > 0;
      if (conversationFilter === 'pinned') return Boolean(conversation.pinned);
      return true;
    });
    const sorted = [...byTab].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    if (!normalized) return sorted;
    return sorted.filter((conversation) => {
      const profile = getContactProfile(conversation);
      return (
        profile.displayName.toLowerCase().includes(normalized) ||
        profile.originalName.toLowerCase().includes(normalized) ||
        profile.handle.toLowerCase().includes(normalized) ||
        conversation.messages.some((message) => message.text.toLowerCase().includes(normalized))
      );
    });
  }, [conversations, conversationFilter, query]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeId, activeConversation?.messages.length, isActiveContactTyping]);

  const cyclePlaybackSpeed = () => {
    setPlaybackSpeed((current) => {
      const index = PLAYBACK_SPEEDS.indexOf(current);
      return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length];
    });
  };

  const stopPlayback = () => {
    if (playbackIntervalRef.current !== null) {
      window.clearInterval(playbackIntervalRef.current);
      playbackIntervalRef.current = null;
    }
    if (realAudioRef.current) {
      realAudioRef.current.pause();
      realAudioRef.current.src = '';
      realAudioRef.current = null;
    }
    voicePlaybackRef.current = null;
    setPlayingVoiceId(null);
    setVoiceProgress(0);
  };

  const toggleVoicePlayback = (voiceId: string, durationSec: number, audioDataUrl?: string) => {
    if (playingVoiceId === voiceId) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingVoiceId(voiceId);
    setVoiceProgress(0);

    if (audioDataUrl) {
      try {
        const audio = new Audio(audioDataUrl);
        audio.playbackRate = playbackSpeedRef.current;
        audio.ontimeupdate = () => {
          if (audio.duration && Number.isFinite(audio.duration)) {
            setVoiceProgress(Math.min(1, audio.currentTime / audio.duration));
          }
        };
        audio.onended = () => stopPlayback();
        audio.onerror = () => stopPlayback();
        realAudioRef.current = audio;
        void audio.play().catch(() => stopPlayback());
        return;
      } catch {
        // Fall through to simulated playback if audio fails to initialize.
      }
    }

    voicePlaybackRef.current = {
      durationSec,
      progress: 0,
      lastTickAt: Date.now(),
    };
    const durationMs = Math.max(1000, durationSec * 1000);
    playbackIntervalRef.current = window.setInterval(() => {
      const current = voicePlaybackRef.current;
      if (!current) return;
      const now = Date.now();
      const deltaMs = Math.max(0, now - current.lastTickAt);
      current.lastTickAt = now;
      const nextProgress = Math.min(1, current.progress + (deltaMs * playbackSpeedRef.current) / durationMs);
      current.progress = nextProgress;
      setVoiceProgress(nextProgress);
      if (nextProgress >= 1) {
        stopPlayback();
      }
    }, 50);
  };

  const stopRecordingTimer = () => {
    if (recordingIntervalRef.current !== null) {
      window.clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
  };

  const releaseMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    mediaChunksRef.current = [];
  };

  const startRecording = async () => {
    if (isRecording) return;
    stopPlayback();
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setPendingVoiceNote(null);
    setRecordingElapsedMs(0);
    setRecordingBars(DEFAULT_WAVEFORM);
    setIsRecording(true);
    setRecordingIsReal(false);
    recordingStartRef.current = Date.now();

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        mediaChunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) mediaChunksRef.current.push(event.data);
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setRecordingIsReal(true);
      } catch {
        // Gracefully fall back to simulated recording when mic permission is denied or unavailable.
        setRecordingIsReal(false);
      }
    }

    recordingIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - recordingStartRef.current;
      setRecordingElapsedMs(elapsed);
      setRecordingBars((prev) => [
        ...prev.slice(1),
        Number((0.28 + Math.random() * 0.7).toFixed(2)),
      ]);
      if (elapsed >= 60000) {
        stopRecordingTimer();
      }
    }, 140);
  };

  const cancelRecording = () => {
    stopRecordingTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch { /* ignore */ }
    }
    releaseMediaStream();
    setIsRecording(false);
    setRecordingIsReal(false);
    setRecordingElapsedMs(0);
  };

  const buildRecordedVoiceNote = (): VoiceNoteAttachment => {
    const elapsed = Math.max(1000, Date.now() - recordingStartRef.current);
    return {
      durationSec: Math.max(1, Math.min(60, Math.round(elapsed / 1000))),
      waveform: [...recordingBars],
    };
  };

  const finishRecordingToStage = () => {
    if (!isRecording) return;
    stopRecordingTimer();
    const baseNote = buildRecordedVoiceNote();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      const mimeType = recorder.mimeType || 'audio/webm';
      recorder.onstop = () => {
        const blob = new Blob(mediaChunksRef.current, { type: mimeType });
        releaseMediaStream();
        if (blob.size > 0 && blob.size <= 1_800_000) {
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
            setPendingVoiceNote({ ...baseNote, audioDataUrl: dataUrl });
          };
          reader.onerror = () => setPendingVoiceNote(baseNote);
          reader.readAsDataURL(blob);
        } else {
          setPendingVoiceNote(baseNote);
        }
      };
      try { recorder.stop(); } catch { releaseMediaStream(); setPendingVoiceNote(baseNote); }
    } else {
      releaseMediaStream();
      setPendingVoiceNote(baseNote);
    }
    setIsRecording(false);
    setRecordingIsReal(false);
    setRecordingElapsedMs(0);
  };

  const selectConversation = (id: string) => {
    const target = conversations.find((item) => item.id === id);
    if (target && (target.unreadCount ?? 0) > 0) {
      const incomingMessages = target.messages.filter((msg) => msg.sender.senderId !== currentUser.senderId);
      const count = Math.min(target.unreadCount ?? 0, incomingMessages.length);
      const firstUnread = count > 0 ? incomingMessages[incomingMessages.length - count] : null;
      setUnreadMarker(firstUnread ? { conversationId: id, firstUnreadMessageId: firstUnread.messageId } : null);
    } else {
      setUnreadMarker(null);
    }
    setActiveId(id);
    setDraft(drafts[id] ?? '');
    setMobileChatOpen(true);
    setOpenPickerId(null);
    setOpenMessageMenuId(null);
    setEditingMessage(null);
    setReplyTarget((prev) => (prev?.conversationId === id ? prev : null));
    setChatSearchOpen(false);
    setChatSearchQuery('');
    setActiveSearchMatchIdx(0);
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setSchedulePopoverOpen(false);
    setScheduleError(null);
    setHeaderMenuOpen(false);
    setWallpaperMenuOpen(false);
    setPinnedDrawerOpen(false);
    setHighlightedMessageId(null);
    setSelectedMessageIds([]);
    setBulkForwardingMessages([]);
    setShowScrollBottom(false);
    setUnreadWhileScrolled(0);
    isNearBottomRef.current = true;
    cancelRecording();
    stopPlayback();
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id && (conversation.unreadCount ?? 0) > 0
          ? { ...conversation, unreadCount: 0 }
          : conversation,
      ),
    );
  };

  const updateDraftText = (nextText: string) => {
    setDraft(nextText);
    if (!activeId) return;
    setDrafts((prev) => {
      if (!nextText.trim()) {
        if (!(activeId in prev)) return prev;
        const copy = { ...prev };
        delete copy[activeId];
        return copy;
      }
      return { ...prev, [activeId]: nextText };
    });
  };

  const insertEmojiAtCursor = (emoji: string) => {
    const el = inputRef.current;
    if (!el) {
      updateDraftText(`${draft}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const nextValue = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    updateDraftText(nextValue);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + emoji.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const setConversationWallpaper = (id: string, nextWallpaper: ChatWallpaperId | null) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, wallpaper: nextWallpaper ?? undefined }
          : conversation,
      ),
    );
  };

  const copyMessageText = async (text: string) => {
    setOpenMessageMenuId(null);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement('textarea');
        helper.value = text;
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      showToast('Message copied');
    } catch {
      showToast('Could not copy message');
    }
  };

  const handleChatDragEnter = (event: DragEvent<HTMLElement>) => {
    if (!activeConversation || activeConversation.blocked) return;
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingFile(true);
  };

  const handleChatDragOver = (event: DragEvent<HTMLElement>) => {
    if (!activeConversation || activeConversation.blocked) return;
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleChatDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!isDraggingFile) return;
    event.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDraggingFile(false);
    }
  };

  const handleChatDrop = async (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingFile(false);
    if (!activeConversation || activeConversation.blocked) return;
    const files = Array.from(event.dataTransfer.files);
    const imageFile = files.find((file) => file.type.startsWith('image/'));
    if (!imageFile) {
      showToast('Drop an image file to attach a photo');
      return;
    }
    try {
      const url = await readImageAsDataUrl(imageFile);
      const label = imageFile.name.replace(/\.[^.]+$/, '') || 'Shared photo';
      setPendingPhoto({ url, alt: label });
      showToast('Photo ready to send');
    } catch {
      showToast('Could not load dropped image');
    }
  };

  const handleExportBackup = () => {
    downloadFullBackup({
      profile: userProfile,
      settings: { theme, wallpaper, readReceiptsEnabled },
      conversations,
      scheduledMessages,
      drafts,
    });
    showToast('Backup downloaded');
  };

  const handleRestoreBackup = (payload: FullBackupPayload, mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      clearAsyncActivity();
      setConversations(payload.conversations);
      setScheduledMessages(payload.scheduledMessages);
      setDrafts(payload.drafts);
      setUserProfile(payload.profile);
      setTheme(payload.settings.theme);
      setWallpaper(payload.settings.wallpaper);
      setReadReceiptsEnabled(payload.settings.readReceiptsEnabled);
      const firstId = payload.conversations.find((c) => !c.archived)?.id ?? payload.conversations[0]?.id ?? null;
      setActiveId(firstId);
      setDraft(firstId ? (payload.drafts[firstId] ?? '') : '');
      setSettingsOpen(false);
      showToast('Backup restored');
    } else {
      setConversations((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const missing = payload.conversations.filter((c) => !existingIds.has(c.id));
        return [...prev, ...missing];
      });
      setScheduledMessages((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const missing = payload.scheduledMessages.filter((s) => !existingIds.has(s.id));
        return [...prev, ...missing];
      });
      setDrafts((prev) => ({ ...payload.drafts, ...prev }));
      setSettingsOpen(false);
      showToast('Missing conversations merged');
    }
  };

  const toggleConversationPin = (id: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id ? { ...conversation, pinned: !conversation.pinned } : conversation,
      ),
    );
    setHeaderMenuOpen(false);
  };

  const toggleConversationUnread = (id: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, unreadCount: (conversation.unreadCount ?? 0) > 0 ? 0 : 1 }
          : conversation,
      ),
    );
    setHeaderMenuOpen(false);
  };

  const toggleConversationArchive = (id: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, archived: !conversation.archived, pinned: conversation.archived ? conversation.pinned : false }
          : conversation,
      ),
    );
    setHeaderMenuOpen(false);
  };

  const toggleConversationMute = (id: string) => {
    const target = conversations.find((item) => item.id === id);
    const nextMuted = !target?.muted;
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id ? { ...conversation, muted: nextMuted } : conversation,
      ),
    );
    setHeaderMenuOpen(false);
    showToast(nextMuted ? 'Notifications muted for this chat' : 'Notifications unmuted');
  };

  const toggleConversationReadReceipts = (id: string) => {
    setConversations((items) =>
      items.map((conversation) => {
        if (conversation.id !== id) return conversation;
        const current = conversation.readReceipts ?? readReceiptsEnabled;
        return { ...conversation, readReceipts: !current };
      }),
    );
  };

  const deleteConversation = (id: string) => {
    const remaining = conversations.filter((item) => item.id !== id);
    const pendingTimers = replyTimersRef.current[id] ?? [];
    pendingTimers.forEach((timerId) => window.clearTimeout(timerId));
    delete replyTimersRef.current[id];
    setConversations(remaining);
    setScheduledMessages((prev) => prev.filter((item) => item.conversationId !== id));
    if (activeId === id) {
      setActiveId(remaining.find((item) => !item.archived)?.id ?? remaining[0]?.id ?? null);
      setMobileChatOpen(false);
      setUnreadMarker(null);
      setReplyTarget(null);
      setEditingMessage(null);
      setChatSearchOpen(false);
      setChatSearchQuery('');
    }
    setHeaderMenuOpen(false);
    setConfirmAction(null);
    showToast('Conversation deleted');
  };

  const handleSelectPhoto = (photo: PhotoAttachment) => {
    setPendingPhoto(photo);
    setPhotoTrayOpen(false);
    inputRef.current?.focus();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const url = await readImageAsDataUrl(file);
      if (url) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '') || 'Uploaded photo';
        handleSelectPhoto({ url, alt: cleanName });
      }
    } catch {
      // Ignore unreadable files
    }
  };

  const toggleReaction = (messageId: string, emoji: string) => {
    if (!activeId) return;
    setConversations((items) =>
      items.map((conversation) => {
        if (conversation.id !== activeId) return conversation;
        return {
          ...conversation,
          messages: conversation.messages.map((message) => {
            if (message.messageId !== messageId) return message;
            const currentReactions = { ...(message.reactions ?? {}) };
            const existingUsers = currentReactions[emoji] ?? [];
            const hasReacted = existingUsers.includes(currentUser.senderId);
            const nextUsers = hasReacted
              ? existingUsers.filter((id) => id !== currentUser.senderId)
              : [...existingUsers, currentUser.senderId];
            if (nextUsers.length > 0) {
              currentReactions[emoji] = nextUsers;
            } else {
              delete currentReactions[emoji];
            }
            return {
              ...message,
              reactions: Object.keys(currentReactions).length > 0 ? currentReactions : undefined,
            };
          }),
        };
      }),
    );
    setOpenPickerId(null);
  };

  const toggleMessagePin = (messageId: string) => {
    if (!activeId) return;
    setConversations((items) =>
      items.map((conversation) => {
        if (conversation.id !== activeId) return conversation;
        return {
          ...conversation,
          messages: conversation.messages.map((message) => {
            if (message.messageId !== messageId) return message;
            const nextPinned = !message.pinned;
            return {
              ...message,
              pinned: nextPinned || undefined,
              pinnedAt: nextPinned ? new Date().toISOString() : undefined,
            };
          }),
        };
      }),
    );
  };

  const jumpToMessage = (messageId: string, warnIfMissing = false) => {
    const node = messageRefs.current[messageId];
    if (!node) {
      if (warnIfMissing) {
        showToast('Original message is no longer available');
      }
      return;
    }
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setPinnedDrawerOpen(false);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedMessageId(messageId);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMessageId(null);
    }, 1800);
  };

  const navigateSearchMatch = (direction: 1 | -1) => {
    if (chatSearchMatches.length === 0) return;
    const nextIndex = (safeSearchMatchIdx + direction + chatSearchMatches.length) % chatSearchMatches.length;
    setActiveSearchMatchIdx(nextIndex);
    jumpToMessage(chatSearchMatches[nextIndex]);
  };

  useEffect(() => {
    if (chatSearchOpen && chatSearchQuery.trim() && chatSearchMatches.length > 0) {
      const targetId = chatSearchMatches[safeSearchMatchIdx];
      const node = messageRefs.current[targetId];
      node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [chatSearchOpen, chatSearchQuery, chatSearchMatches.length]);

  const startReply = (message: ChatMessage) => {
    if (!activeId || !activeConversation) return;
    const senderName = message.sender.senderId === currentUser.senderId
      ? 'You'
      : getContactDisplayName(activeConversation);
    setReplyTarget({
      conversationId: activeId,
      ref: {
        messageId: message.messageId,
        senderId: message.sender.senderId,
        senderName,
        text: message.text,
        hasPhoto: Boolean(message.photo),
        hasVoiceNote: Boolean(message.voiceNote),
      },
    });
    setOpenMessageMenuId(null);
    setEditingMessage(null);
    inputRef.current?.focus();
  };

  const startEditMessage = (message: ChatMessage) => {
    setEditingMessage({ messageId: message.messageId, text: message.text });
    setOpenMessageMenuId(null);
    setOpenPickerId(null);
  };

  const saveEditedMessage = () => {
    if (!editingMessage || !activeId) return;
    const trimmed = editingMessage.text.trim();
    if (!trimmed) return;
    const targetId = editingMessage.messageId;
    const editedAt = new Date().toISOString();
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === activeId
          ? {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.messageId === targetId
                  ? { ...message, text: trimmed, editedAt }
                  : message,
              ),
            }
          : conversation,
      ),
    );
    setEditingMessage(null);
    showToast('Message updated');
  };

  const deleteMessage = (messageId: string) => {
    if (!activeId) return;
    const conversationId = activeId;
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    const removedIndex = conversation.messages.findIndex((item) => item.messageId === messageId);
    if (removedIndex === -1) return;
    const removedMessage = conversation.messages[removedIndex];

    setOpenMessageMenuId(null);
    setOpenPickerId(null);
    if (editingMessage?.messageId === messageId) setEditingMessage(null);
    if (replyTarget?.ref.messageId === messageId) setReplyTarget(null);
    if (playingVoiceId === messageId) stopPlayback();

    setConversations((items) =>
      items.map((item) =>
        item.id === conversationId
          ? { ...item, messages: item.messages.filter((msg) => msg.messageId !== messageId) }
          : item,
      ),
    );

    showToast('Message deleted', 'Undo', () => {
      setConversations((items) =>
        items.map((item) => {
          if (item.id !== conversationId) return item;
          if (item.messages.some((msg) => msg.messageId === removedMessage.messageId)) return item;
          const nextMessages = [...item.messages];
          nextMessages.splice(Math.min(removedIndex, nextMessages.length), 0, removedMessage);
          return { ...item, messages: nextMessages };
        }),
      );
      setToast(null);
    });
  };

  const toggleMessageStar = (conversationId: string, messageId: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((msg) =>
                msg.messageId === messageId ? { ...msg, starred: !msg.starred } : msg,
              ),
            }
          : conversation,
      ),
    );
  };

  const toggleSelectMessage = (messageId: string) => {
    setSelectedMessageIds((prev) =>
      prev.includes(messageId) ? prev.filter((id) => id !== messageId) : [...prev, messageId],
    );
  };

  const handleBulkDelete = () => {
    if (!activeId || selectedMessageIds.length === 0) return;
    const idSet = new Set(selectedMessageIds);
    const count = selectedMessageIds.length;
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === activeId
          ? { ...conversation, messages: conversation.messages.filter((msg) => !idSet.has(msg.messageId)) }
          : conversation,
      ),
    );
    setSelectedMessageIds([]);
    showToast(`Deleted ${count} ${count === 1 ? 'message' : 'messages'}`);
  };

  const handleBulkForwardStart = () => {
    if (!activeConversation || selectedMessageIds.length === 0) return;
    const idSet = new Set(selectedMessageIds);
    const selectedMsgs = activeConversation.messages.filter((msg) => idSet.has(msg.messageId));
    if (selectedMsgs.length === 0) return;
    setBulkForwardingMessages(selectedMsgs);
    setForwardingMessage(selectedMsgs[0]);
  };

  const handleSendPoll = (poll: PollAttachment) => {
    if (!activeId || activeConversation?.blocked) return;
    setPollModalOpen(false);
    deliverMessage(activeId, { text: '', poll });
  };

  const handleVotePoll = (conversationId: string, messageId: string, optionId: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((msg) => {
                if (msg.messageId !== messageId || !msg.poll) return msg;
                const { allowMultiple, options } = msg.poll;
                const nextOptions = options.map((opt) => {
                  const hasMe = opt.voterIds.includes(currentUser.senderId);
                  if (opt.id === optionId) {
                    return {
                      ...opt,
                      voterIds: hasMe
                        ? opt.voterIds.filter((id) => id !== currentUser.senderId)
                        : [...opt.voterIds, currentUser.senderId],
                    };
                  }
                  if (!allowMultiple && hasMe) {
                    return {
                      ...opt,
                      voterIds: opt.voterIds.filter((id) => id !== currentUser.senderId),
                    };
                  }
                  return opt;
                });
                return { ...msg, poll: { ...msg.poll, options: nextOptions } };
              }),
            }
          : conversation,
      ),
    );
  };

  const handleCreateGroup = (name: string, members: GroupMember[]) => {
    const id = `group-${Date.now()}`;
    const next: Conversation = {
      id,
      contactName: name,
      contactHandle: `${members.length} members`,
      title: name,
      isGroup: true,
      members,
      messages: [],
      unreadCount: 0,
    };
    setConversations((items) => [next, ...items]);
    setGroupDialogMode(null);
    setActiveId(id);
    setMobileChatOpen(true);
    setQuery('');
    showToast(`Created group "${name}"`);
  };

  const handleUpdateGroup = (conversationId: string, name: string, members: GroupMember[]) => {
    setConversations((items) =>
      items.map((conv) =>
        conv.id === conversationId
          ? { ...conv, contactName: name, title: name, contactHandle: `${members.length} members`, members }
          : conv,
      ),
    );
    setGroupDialogMode(null);
    showToast('Group details updated');
  };

  const clearChatMessages = (conversationId: string) => {
    setConversations((items) =>
      items.map((conv) =>
        conv.id === conversationId ? { ...conv, messages: [], unreadCount: 0 } : conv,
      ),
    );
    setSelectedMessageIds([]);
    setConfirmAction(null);
    showToast('Conversation messages cleared');
  };

  const handleComposerPaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (!activeConversation || activeConversation.blocked) return;
    const items = Array.from(event.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    event.preventDefault();
    try {
      const url = await readImageAsDataUrl(file);
      setPendingPhoto({ url, alt: 'Pasted screenshot' });
      showToast('Screenshot attached');
    } catch {
      showToast('Could not read pasted image');
    }
  };

  const handleMessageScroll = () => {
    const el = messageScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
    if (nearBottom) {
      setUnreadWhileScrolled(0);
    }
  };

  const scrollToLatestMessage = () => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    setUnreadWhileScrolled(0);
    setShowScrollBottom(false);
  };

  const handleForwardSubmit = (targetConversationId: string, note: string) => {
    const sourceMessages = bulkForwardingMessages.length > 0
      ? bulkForwardingMessages
      : forwardingMessage
        ? [forwardingMessage]
        : [];
    if (sourceMessages.length === 0) return;
    const targetConv = conversations.find((item) => item.id === targetConversationId);
    if (!targetConv || targetConv.blocked) {
      setForwardingMessage(null);
      setBulkForwardingMessages([]);
      return;
    }
    const baseTime = Date.now();
    const newMessages: ChatMessage[] = [];
    if (note) {
      newMessages.push({
        sender: currentUser,
        messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${baseTime}-note-${Math.random().toString(36).slice(2)}`,
        sentDate: new Date(baseTime).toISOString(),
        text: note,
        status: 'sent',
      });
    }
    sourceMessages.forEach((src, idx) => {
      newMessages.push({
        sender: currentUser,
        messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${baseTime + idx + 1}-fwd-${Math.random().toString(36).slice(2)}`,
        sentDate: new Date(baseTime + idx + 1).toISOString(),
        text: src.text,
        photo: src.photo,
        voiceNote: src.voiceNote,
        poll: src.poll,
        status: 'sent',
        forwarded: true,
      });
    });
    const targetName = getContactDisplayName(targetConv);

    setConversations((items) =>
      items.map((item) =>
        item.id === targetConversationId
          ? { ...item, messages: [...item.messages, ...newMessages] }
          : item,
      ),
    );
    setForwardingMessage(null);
    setBulkForwardingMessages([]);
    setSelectedMessageIds([]);

    const idsToUpdate = new Set(newMessages.map((msg) => msg.messageId));
    timersRef.current.push(
      window.setTimeout(() => {
        setConversations((items) =>
          items.map((conv) =>
            conv.id === targetConversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((msg) =>
                    idsToUpdate.has(msg.messageId) ? { ...msg, status: 'delivered' } : msg,
                  ),
                }
              : conv,
          ),
        );
      }, 600),
      window.setTimeout(() => {
        const latestConv = conversationsRef.current.find((c) => c.id === targetConversationId);
        const receiptsOn = latestConv ? (latestConv.readReceipts ?? readReceiptsRef.current) : readReceiptsRef.current;
        if (!receiptsOn) return;
        setConversations((items) =>
          items.map((conv) =>
            conv.id === targetConversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((msg) =>
                    idsToUpdate.has(msg.messageId) ? { ...msg, status: 'read' } : msg,
                  ),
                }
              : conv,
          ),
        );
      }, 1600),
    );

    showToast(
      sourceMessages.length > 1
        ? `Forwarded ${sourceMessages.length} messages to ${targetName}`
        : `Forwarded to ${targetName}`,
      'Open chat',
      () => {
        selectConversation(targetConversationId);
        setToast(null);
      },
    );
  };

  const deliverMessage = (
    conversationId: string,
    payload: {
      text: string;
      photo?: PhotoAttachment;
      voiceNote?: VoiceNoteAttachment;
      poll?: PollAttachment;
      replyTo?: ReplyReference;
      forwarded?: boolean;
    },
  ) => {
    const targetConversation = conversationsRef.current.find((item) => item.id === conversationId);
    if (!targetConversation || targetConversation.blocked) return;
    const messageId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const message: ChatMessage = {
      sender: currentUser,
      messageId,
      sentDate: new Date().toISOString(),
      text: payload.text,
      photo: payload.photo,
      voiceNote: payload.voiceNote,
      poll: payload.poll,
      replyTo: payload.replyTo,
      forwarded: payload.forwarded,
      status: 'sent',
    };
    setConversations((items) => items.map((conversation) =>
      conversation.id === conversationId
        ? { ...conversation, messages: [...conversation.messages, message] }
        : conversation,
    ));

    const updateStatus = (nextStatus: 'delivered' | 'read') => {
      setConversations((items) =>
        items.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: conversation.messages.map((item) =>
                  item.messageId === messageId ? { ...item, status: nextStatus } : item,
                ),
              }
            : conversation,
        ),
      );
    };

    timersRef.current.push(
      window.setTimeout(() => updateStatus('delivered'), 600),
      window.setTimeout(() => {
        const latestConv = conversationsRef.current.find((c) => c.id === conversationId);
        const receiptsOn = latestConv ? (latestConv.readReceipts ?? readReceiptsRef.current) : readReceiptsRef.current;
        if (receiptsOn) {
          updateStatus('read');
        }
      }, 1600),
    );

    const existingReplyTimers = replyTimersRef.current[conversationId] ?? [];
    existingReplyTimers.forEach((timerId) => window.clearTimeout(timerId));

    const replyText = payload.poll
      ? `Nice poll! I'll cast my vote on "${payload.poll.question}".`
      : createContactReply(payload.text, Boolean(payload.photo), Boolean(payload.voiceNote));
    const otherGroupMembers = (targetConversation.members ?? []).filter((m) => m.senderId !== currentUser.senderId);
    const chosenGroupSender = targetConversation.isGroup && otherGroupMembers.length > 0
      ? otherGroupMembers[Math.floor(Date.now() / 1000) % otherGroupMembers.length]
      : null;
    const contactName = chosenGroupSender?.displayName ?? (getContactDisplayName(targetConversation) || 'Contact');
    const senderId = chosenGroupSender?.senderId ?? (conversationId === 'john-smith' ? 'other' : `contact-${conversationId}`);
    const typingStartDelay = 1900;
    const typingDuration = Math.min(2400, 1200 + replyText.length * 18);

    const startTypingTimer = window.setTimeout(() => {
      setTypingByConversation((prev) => ({ ...prev, [conversationId]: true }));
    }, typingStartDelay);

    const finishReplyTimer = window.setTimeout(() => {
      const latestConv = conversationsRef.current.find((c) => c.id === conversationId);
      const replyMessage: ChatMessage = {
        sender: { senderId, displayName: contactName },
        messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        sentDate: new Date().toISOString(),
        text: replyText,
      };
      setTypingByConversation((prev) => ({ ...prev, [conversationId]: false }));
      if (soundEnabledRef.current && latestConv && !latestConv.muted) {
        playMessageChime();
      }
      if (activeIdRef.current === conversationId && !isNearBottomRef.current) {
        setUnreadWhileScrolled((prev) => prev + 1);
      }
      setConversations((items) =>
        items.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: [...conversation.messages, replyMessage],
                unreadCount:
                  activeIdRef.current === conversationId
                    ? 0
                    : (conversation.unreadCount ?? 0) + 1,
              }
            : conversation,
        ),
      );
    }, typingStartDelay + typingDuration);

    replyTimersRef.current[conversationId] = [startTypingTimer, finishReplyTimer];
  };

  const flushDueScheduledMessagesRef = useRef<() => void>(() => {});
  flushDueScheduledMessagesRef.current = () => {
    const nowMs = Date.now();
    const due = scheduledMessages.filter((item) => {
      const targetTime = new Date(item.scheduledFor).getTime();
      if (Number.isNaN(targetTime) || targetTime > nowMs) return false;
      const conv = conversations.find((c) => c.id === item.conversationId);
      return Boolean(conv && !conv.blocked);
    });
    if (due.length === 0) return;
    const dueIds = new Set(due.map((item) => item.id));
    setScheduledMessages((prev) => prev.filter((item) => !dueIds.has(item.id)));
    due.forEach((item) => {
      deliverMessage(item.conversationId, {
        text: item.text,
        photo: item.photo,
        voiceNote: item.voiceNote,
      });
    });
  };

  useEffect(() => {
    if (scheduledMessages.length === 0) return;
    flushDueScheduledMessagesRef.current();
    const intervalId = window.setInterval(() => flushDueScheduledMessagesRef.current(), 1000);
    return () => window.clearInterval(intervalId);
  }, [scheduledMessages.length]);

  const openSchedulePopover = () => {
    setPhotoTrayOpen(false);
    setScheduleError(null);
    const seedDate = scheduledFor
      ? new Date(scheduledFor)
      : new Date(Date.now() + 15 * 60 * 1000);
    if (!scheduledFor) seedDate.setSeconds(0, 0);
    setScheduleInputValue(toLocalDateTimeInputValue(seedDate));
    setSchedulePopoverOpen((open) => !open);
  };

  const applySchedulePreset = (offsetMinutes: number | 'tomorrow-9am') => {
    const target = new Date();
    if (offsetMinutes === 'tomorrow-9am') {
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
    } else {
      target.setTime(target.getTime() + offsetMinutes * 60 * 1000);
      target.setSeconds(0, 0);
    }
    setScheduledFor(target.toISOString());
    setScheduleInputValue(toLocalDateTimeInputValue(target));
    setScheduleError(null);
    setSchedulePopoverOpen(false);
    inputRef.current?.focus();
  };

  const applyCustomSchedule = () => {
    const parsed = parseLocalDateTimeInput(scheduleInputValue);
    if (!parsed) {
      setScheduleError('Choose a valid date and time.');
      return;
    }
    if (parsed.getTime() <= Date.now()) {
      setScheduleError('Pick a time in the future.');
      return;
    }
    setScheduledFor(parsed.toISOString());
    setScheduleError(null);
    setSchedulePopoverOpen(false);
    inputRef.current?.focus();
  };

  const clearScheduledDraft = () => {
    setScheduledFor(null);
    setScheduleError(null);
    setSchedulePopoverOpen(false);
  };

  const cancelScheduledMessage = (id: string) => {
    setScheduledMessages((prev) => prev.filter((item) => item.id !== id));
  };

  const sendScheduledMessageNow = (item: ScheduledMessage) => {
    setScheduledMessages((prev) => prev.filter((entry) => entry.id !== item.id));
    deliverMessage(item.conversationId, {
      text: item.text,
      photo: item.photo,
      voiceNote: item.voiceNote,
    });
  };

  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault();
    const text = draft.trim();
    const photo = pendingPhoto;
    let voiceNote = pendingVoiceNote;
    if (isRecording) {
      stopRecordingTimer();
      voiceNote = buildRecordedVoiceNote();
      setIsRecording(false);
      setRecordingElapsedMs(0);
    }
    if ((!text && !photo && !voiceNote) || !activeId || activeConversation?.blocked) return;
    const conversationId = activeId;

    if (scheduledFor) {
      const targetTime = new Date(scheduledFor).getTime();
      if (Number.isNaN(targetTime) || targetTime <= Date.now()) {
        setScheduleError('Scheduled time must be in the future.');
        setSchedulePopoverOpen(true);
        return;
      }
      const scheduledItem: ScheduledMessage = {
        id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        conversationId,
        scheduledFor,
        text,
        photo: photo ?? undefined,
        voiceNote: voiceNote ?? undefined,
        createdAt: new Date().toISOString(),
      };
      setScheduledMessages((prev) => [...prev, scheduledItem]);
      updateDraftText('');
      setPendingPhoto(null);
      setPendingVoiceNote(null);
      setPhotoTrayOpen(false);
      setEmojiPickerOpen(false);
      setSchedulePopoverOpen(false);
      setScheduledFor(null);
      setScheduleError(null);
      stopPlayback();
      if (inputRef.current) inputRef.current.style.height = 'auto';
      return;
    }

    const replyTo = activeReplyTarget ?? undefined;
    updateDraftText('');
    setPendingPhoto(null);
    setPendingVoiceNote(null);
    setReplyTarget(null);
    setUnreadMarker((prev) => (prev?.conversationId === conversationId ? null : prev));
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setSchedulePopoverOpen(false);
    stopPlayback();
    if (inputRef.current) inputRef.current.style.height = 'auto';
    deliverMessage(conversationId, {
      text,
      photo: photo ?? undefined,
      voiceNote: voiceNote ?? undefined,
      replyTo,
    });
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    } else if (event.key === 'ArrowUp' && !draft && !editingMessage && !isRecording && activeConversation) {
      const lastOutgoing = [...activeConversation.messages]
        .reverse()
        .find((m) => m.sender.senderId === currentUser.senderId && Boolean(m.text));
      if (lastOutgoing) {
        event.preventDefault();
        startEditMessage(lastOutgoing);
      }
    }
  };

  const clearAsyncActivity = () => {
    timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    timersRef.current = [];
    Object.values(replyTimersRef.current).forEach((ids) =>
      ids.forEach((timerId) => window.clearTimeout(timerId)),
    );
    replyTimersRef.current = {};
    setTypingByConversation({});
    cancelRecording();
    stopPlayback();
    setPendingPhoto(null);
    setPendingVoiceNote(null);
    setScheduledFor(null);
    setScheduleError(null);
    setSchedulePopoverOpen(false);
    setDraft('');
    setReplyTarget(null);
    setEditingMessage(null);
    setForwardingMessage(null);
    setChatSearchOpen(false);
    setChatSearchQuery('');
    setActiveSearchMatchIdx(0);
    setUnreadMarker(null);
    setOpenPickerId(null);
    setOpenMessageMenuId(null);
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setHeaderMenuOpen(false);
    setWallpaperMenuOpen(false);
    setSidebarMenuOpen(false);
    setContactsDialogOpen(false);
    setSharedDrawerOpen(false);
    setPinnedDrawerOpen(false);
    setHighlightedMessageId(null);
    setSelectedMessageIds([]);
    setBulkForwardingMessages([]);
    setShowScrollBottom(false);
    setUnreadWhileScrolled(0);
    isNearBottomRef.current = true;
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    setLightboxPhoto(null);
    if (inputRef.current) inputRef.current.style.height = 'auto';
  };

  const openContactsDialog = (contactId?: string | null) => {
    setOpenPickerId(null);
    setPhotoTrayOpen(false);
    setHeaderMenuOpen(false);
    setSidebarMenuOpen(false);
    setSelectedContactId(contactId ?? activeId ?? conversations[0]?.id ?? null);
    setContactsDialogOpen(true);
  };

  const updateContactNickname = (id: string, nickname: string) => {
    const cleaned = nickname.trim();
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, nickname: cleaned || undefined }
          : conversation,
      ),
    );
  };

  const updateContactNotes = (id: string, notes: string) => {
    const cleaned = notes.trim();
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, privateNotes: cleaned || undefined }
          : conversation,
      ),
    );
  };

  const toggleContactBlock = (id: string) => {
    const target = conversations.find((item) => item.id === id);
    const willBlock = !target?.blocked;
    if (willBlock) {
      const pendingReplyTimers = replyTimersRef.current[id] ?? [];
      pendingReplyTimers.forEach((timerId) => window.clearTimeout(timerId));
      delete replyTimersRef.current[id];
      setTypingByConversation((prev) => ({ ...prev, [id]: false }));
      if (id === activeId) {
        cancelRecording();
        setPhotoTrayOpen(false);
      }
    }
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, blocked: willBlock }
          : conversation,
      ),
    );
  };

  const openChatFromContacts = (id: string) => {
    selectConversation(id);
    setContactsDialogOpen(false);
  };

  const resetDemoData = () => {
    clearAsyncActivity();
    setConversations(initialConversations);
    setScheduledMessages([]);
    setDrafts({});
    setActiveId(initialConversations[0]?.id ?? null);
    setConversationFilter('all');
    setQuery('');
    setMobileChatOpen(false);
    setConfirmAction(null);
    showToast('Demo data restored');
  };

  const clearAllHistory = () => {
    clearAsyncActivity();
    setConversations([]);
    setScheduledMessages([]);
    setDrafts({});
    setActiveId(null);
    setConversationFilter('all');
    setQuery('');
    setMobileChatOpen(false);
    setConfirmAction(null);
    showToast('All conversation history cleared');
  };

  const openNewContactDialog = () => {
    setSidebarMenuOpen(false);
    setHeaderMenuOpen(false);
    setNewContactDialogOpen(true);
  };

  const handleCreateConversation = (input: NewContactInput) => {
    const id = `contact-${Date.now()}`;
    const next: Conversation = {
      id,
      contactName: input.contactName,
      contactHandle: input.contactHandle,
      contactEmail: input.contactEmail,
      contactLocation: input.contactLocation,
      contactBio: input.contactBio,
      title: input.contactName,
      blocked: false,
      messages: [],
    };
    setConversations((items) => [next, ...items]);
    setSelectedContactId(id);
    setNewContactDialogOpen(false);
    if (!contactsDialogOpen) {
      setActiveId(id);
      setMobileChatOpen(true);
    }
    setQuery('');
    showToast(`Started chat with ${input.contactName}`);
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileChatOpen ? 'sidebar-hidden-mobile' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Icon name="message" size={21} /></div>
          <span className="brand-name">mellow<span>.</span></span>
          <div className="brand-actions" data-sidebar-menu-scope>
            <button
              type="button"
              className={`icon-button ${contactsDialogOpen ? 'attach-button-active' : ''}`}
              onClick={() => openContactsDialog(activeId)}
              aria-label="Search and manage contacts"
              title="Contacts"
            >
              <Icon name="users" size={17} />
            </button>
            <button
              type="button"
              className={`icon-button ${sidebarMenuOpen ? 'attach-button-active' : ''}`}
              onClick={() => setSidebarMenuOpen((open) => !open)}
              aria-label="Reset or clear conversation history"
              aria-expanded={sidebarMenuOpen}
              title="Reset or clear history"
            >
              <Icon name="rotateCcw" size={17} />
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title="Toggle theme"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            {sidebarMenuOpen && (
              <div className="header-menu sidebar-header-menu" role="menu" aria-label="Conversation history options">
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item"
                  onClick={() => {
                    setSidebarMenuOpen(false);
                    setGroupDialogMode('create');
                  }}
                >
                  <Icon name="users" size={14} />
                  <span>New group chat</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item"
                  onClick={() => {
                    setSidebarMenuOpen(false);
                    setStarredOpen(true);
                  }}
                >
                  <Icon name="star" size={14} />
                  <span>Starred messages</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item"
                  onClick={() => {
                    setSidebarMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                >
                  <Icon name="settings" size={14} />
                  <span>Profile &amp; settings</span>
                </button>
                <PWAInstallButton compact />
                <div className="header-menu-divider" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item"
                  onClick={() => {
                    setSidebarMenuOpen(false);
                    setConfirmAction({ kind: 'reset-demo' });
                  }}
                >
                  <Icon name="rotateCcw" size={14} />
                  <span>Reset demo data</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item header-menu-item-danger"
                  onClick={() => {
                    setSidebarMenuOpen(false);
                    setConfirmAction({ kind: 'clear-all' });
                  }}
                  disabled={conversations.length === 0}
                >
                  <Icon name="trash" size={14} />
                  <span>Clear all history</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <button className="new-message-button" onClick={openNewContactDialog}><Icon name="plus" size={17} /> New message</button>

        <div className="sidebar-section-heading">
          <span>MESSAGES</span>
          <span className="conversation-count">{filteredConversations.length}</span>
        </div>

        <label className="search-box">
          <Icon name="search" size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages..." aria-label="Search messages" />
          {query ? (
            <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search">×</button>
          ) : (
            <button
              type="button"
              className="search-kbd-trigger"
              onClick={(event) => {
                event.preventDefault();
                setQuickSwitcherOpen(true);
              }}
              aria-label="Open quick switcher"
              title="Quick switcher (Cmd/Ctrl + K)"
            >
              ⌘K
            </button>
          )}
        </label>

        <div className="conversation-filter-bar" role="tablist" aria-label="Filter conversations">
          {FILTER_OPTIONS.map((option) => {
            const active = conversationFilter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`conversation-filter-tab ${active ? 'conversation-filter-tab-active' : ''}`}
                onClick={() => setConversationFilter(option.id)}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="conversation-list">
          {filteredConversations.length ? filteredConversations.map((conversation) => {
            const displayName = getContactDisplayName(conversation);
            const lastMessage = conversation.messages[conversation.messages.length - 1];
            const selected = conversation.id === activeId;
            const contactTyping = !conversation.blocked && Boolean(typingByConversation[conversation.id]);
            const unreadCount = conversation.unreadCount ?? 0;
            return (
              <button key={conversation.id} className={`conversation-item ${selected ? 'conversation-active' : ''}`} onClick={() => selectConversation(conversation.id)}>
                <Avatar name={displayName} />
                <span className="conversation-copy">
                  <span className="conversation-topline">
                    <span className="conversation-title-group">
                      <strong>{displayName}</strong>
                      {conversation.pinned && (
                        <span className="conversation-pin-icon" title="Pinned" aria-label="Pinned">
                          <Icon name="pin" size={11} />
                        </span>
                      )}
                      {conversation.muted && (
                        <span className="conversation-muted-icon" title="Muted" aria-label="Muted">
                          <Icon name="bellOff" size={11} />
                        </span>
                      )}
                      {conversation.blocked && (
                        <span className="conversation-blocked-icon" title="Blocked user" aria-label="Blocked user">
                          <Icon name="ban" size={11} />
                        </span>
                      )}
                    </span>
                    <time>{formatListTime(lastMessage?.sentDate)}</time>
                  </span>
                  <span className="conversation-bottomline">
                    <span className={`conversation-preview ${contactTyping ? 'conversation-preview-typing' : ''} ${unreadCount > 0 ? 'conversation-preview-unread' : ''}`}>
                      {conversation.blocked
                        ? 'Blocked · Messages paused'
                        : contactTyping
                          ? 'Typing...'
                          : drafts[conversation.id]?.trim() && !selected
                            ? (
                              <>
                                <span className="conversation-draft-prefix">Draft: </span>
                                {drafts[conversation.id].trim()}
                              </>
                            )
                            : lastMessage?.voiceNote
                              ? (lastMessage.text ? `🎤 ${getMessageSummary(lastMessage)}` : `🎤 Voice note (${formatDuration(lastMessage.voiceNote.durationSec)})`)
                              : lastMessage?.photo
                                ? (lastMessage.text ? `📷 ${getMessageSummary(lastMessage)}` : '📷 Photo')
                                : lastMessage
                                  ? getMessageSummary(lastMessage)
                                  : 'Start a conversation'}
                    </span>
                    {unreadCount > 0 && (
                      <span
                        className={`conversation-unread-badge ${conversation.muted ? 'conversation-unread-badge-muted' : ''}`}
                        aria-label={`${unreadCount} unread${conversation.muted ? ' (muted)' : ''}`}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          }) : (
            <div className="empty-search">
              {query.trim()
                ? 'No conversations match your search.'
                : conversationFilter === 'unread'
                  ? 'No unread conversations.'
                  : conversationFilter === 'pinned'
                    ? 'No pinned conversations.'
                    : conversationFilter === 'archived'
                      ? 'No archived conversations.'
                      : 'No conversations found.'}
            </div>
          )}
        </div>

        <button
          type="button"
          className="sidebar-footer sidebar-footer-btn"
          onClick={() => setSettingsOpen(true)}
          aria-label="Open profile and settings"
          title="Profile & settings"
        >
          <Avatar name={userProfile.displayName} />
          <div className="profile-copy"><strong>{userProfile.displayName}</strong><span>{userProfile.statusText}</span></div>
          <span className="profile-settings-icon" aria-hidden="true"><Icon name="settings" size={16} /></span>
        </button>
      </aside>

      <main
        className={`chat-panel ${mobileChatOpen ? 'chat-mobile-active' : ''}`}
        onDragEnter={handleChatDragEnter}
        onDragOver={handleChatDragOver}
        onDragLeave={handleChatDragLeave}
        onDrop={handleChatDrop}
      >
        {activeConversation ? (
          <>
            <header className="chat-header">
              <button className="icon-button mobile-back" onClick={() => setMobileChatOpen(false)} aria-label="Back to conversations"><Icon name="back" /></button>
              <button
                type="button"
                className="chat-header-identity"
                onClick={() => {
                  if (activeConversation.isGroup) {
                    setGroupDialogMode('manage');
                  } else {
                    openContactsDialog(activeConversation.id);
                  }
                }}
                aria-label={activeConversation.isGroup ? `Manage group ${activeDisplayName}` : `View contact details for ${activeDisplayName}`}
                title={activeConversation.isGroup ? 'Manage group & members' : 'View contact details'}
              >
                <Avatar name={activeDisplayName} />
                <div className="chat-header-copy">
                  <h1>{activeDisplayName}</h1>
                  <p>
                    <span className={`status-dot ${activeConversation.blocked ? 'status-dot-blocked' : ''}`}></span>
                    <span>
                      {activeConversation.blocked
                        ? 'Blocked user'
                        : isActiveContactTyping
                          ? 'Typing...'
                          : activeConversation.isGroup
                            ? `${activeConversation.members?.length ?? 0} members${activeConversation.muted ? ' · Muted' : ''}`
                            : activeConversation.muted
                              ? 'Muted · Conversation'
                              : activeConversation.archived
                                ? 'Archived conversation'
                                : activeProfile?.hasNickname
                                  ? `${activeProfile.originalName} · Conversation`
                                  : 'Conversation'}
                    </span>
                  </p>
                </div>
              </button>
              <div className="chat-header-actions" data-header-menu-scope>
                <span className="local-badge">LOCAL CHAT</span>
                <button
                  type="button"
                  className={`icon-button ${chatSearchOpen ? 'attach-button-active' : ''}`}
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setWallpaperMenuOpen(false);
                    setChatSearchOpen((open) => {
                      if (open) {
                        setChatSearchQuery('');
                        setActiveSearchMatchIdx(0);
                      }
                      return !open;
                    });
                  }}
                  aria-label="Search in conversation"
                  aria-expanded={chatSearchOpen}
                  title="Search in conversation"
                >
                  <Icon name="search" size={17} />
                </button>
                <button
                  type="button"
                  className={`icon-button ${sharedDrawerOpen ? 'attach-button-active' : ''}`}
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setWallpaperMenuOpen(false);
                    setSharedDrawerOpen((open) => !open);
                  }}
                  aria-label="Toggle shared media panel"
                  aria-expanded={sharedDrawerOpen}
                  title="Shared photos, voice, links & pinned"
                >
                  <Icon name="layoutPanel" size={17} />
                </button>
                <div className="wallpaper-scope" data-wallpaper-scope>
                  <button
                    type="button"
                    className={`icon-button ${wallpaperMenuOpen ? 'attach-button-active' : ''}`}
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      setWallpaperMenuOpen((open) => !open);
                    }}
                    aria-label="Customize chat wallpaper"
                    aria-expanded={wallpaperMenuOpen}
                    title="Chat wallpaper"
                  >
                    <Icon name="palette" size={17} />
                  </button>
                  {wallpaperMenuOpen && (
                    <div className="wallpaper-popover" role="dialog" aria-label="Chat wallpaper">
                      <div className="wallpaper-popover-header">
                        <span>{activeHasCustomWallpaper ? 'This chat wallpaper' : 'Chat wallpaper'}</span>
                        {(activeHasCustomWallpaper || wallpaper !== 'default') && (
                          <button
                            type="button"
                            className="wallpaper-reset-btn"
                            onClick={() => {
                              if (activeHasCustomWallpaper && activeConversation) {
                                setConversationWallpaper(activeConversation.id, null);
                              } else {
                                setWallpaper('default');
                              }
                            }}
                          >
                            {activeHasCustomWallpaper ? 'Use default' : 'Reset'}
                          </button>
                        )}
                      </div>
                      <div className="wallpaper-section">
                        <span className="wallpaper-section-title">Colors</span>
                        <div className="wallpaper-grid">
                          {CHAT_WALLPAPERS.filter((item) => item.kind === 'color').map((preset) => {
                            const active = activeWallpaper === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                className={`wallpaper-option ${active ? 'wallpaper-option-active' : ''}`}
                                onClick={() => activeConversation && setConversationWallpaper(activeConversation.id, preset.id)}
                                aria-pressed={active}
                              >
                                <span className="wallpaper-swatch" data-wallpaper={preset.id}>
                                  {active && <Icon name="check" size={13} />}
                                </span>
                                <span className="wallpaper-label">{preset.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="wallpaper-section">
                        <span className="wallpaper-section-title">Patterns</span>
                        <div className="wallpaper-grid wallpaper-grid-patterns">
                          {CHAT_WALLPAPERS.filter((item) => item.kind === 'pattern').map((preset) => {
                            const active = activeWallpaper === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                className={`wallpaper-option ${active ? 'wallpaper-option-active' : ''}`}
                                onClick={() => activeConversation && setConversationWallpaper(activeConversation.id, preset.id)}
                                aria-pressed={active}
                              >
                                <span className="wallpaper-swatch" data-wallpaper={preset.id}>
                                  {active && <Icon name="check" size={13} />}
                                </span>
                                <span className="wallpaper-label">{preset.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {activeHasCustomWallpaper && (
                        <div className="wallpaper-footer-action">
                          <button
                            type="button"
                            className="wallpaper-apply-all-btn"
                            onClick={() => {
                              setWallpaper(activeWallpaper);
                              if (activeConversation) setConversationWallpaper(activeConversation.id, null);
                              showToast('Applied wallpaper to all chats');
                            }}
                          >
                            Apply to all chats
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className={`icon-button ${headerMenuOpen ? 'attach-button-active' : ''}`}
                  onClick={() => {
                    setWallpaperMenuOpen(false);
                    setHeaderMenuOpen((open) => !open);
                  }}
                  aria-label="Conversation options"
                  aria-expanded={headerMenuOpen}
                  title="Conversation options"
                >
                  <Icon name="more" />
                </button>
                {headerMenuOpen && (
                  <div className="header-menu" role="menu" aria-label="Conversation options">
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => openContactsDialog(activeConversation.id)}
                    >
                      <Icon name="users" size={14} />
                      <span>Contact details</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setSharedDrawerOpen((open) => !open);
                      }}
                    >
                      <Icon name="layoutPanel" size={14} />
                      <span>{sharedDrawerOpen ? 'Hide shared media' : 'Shared media & links'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setWallpaperMenuOpen(true);
                      }}
                    >
                      <Icon name="palette" size={14} />
                      <span>Chat wallpaper</span>
                    </button>
                    {!activeConversation.archived && (
                      <button
                        type="button"
                        role="menuitem"
                        className="header-menu-item"
                        onClick={() => toggleConversationPin(activeConversation.id)}
                      >
                        <Icon name="pin" size={14} />
                        <span>{activeConversation.pinned ? 'Unpin chat' : 'Pin chat'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => toggleConversationUnread(activeConversation.id)}
                    >
                      <Icon name="mail" size={14} />
                      <span>{(activeConversation.unreadCount ?? 0) > 0 ? 'Mark as read' : 'Mark as unread'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setChatSearchOpen(true);
                      }}
                    >
                      <Icon name="search" size={14} />
                      <span>Search in chat</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => toggleConversationMute(activeConversation.id)}
                    >
                      <Icon name={activeConversation.muted ? 'bell' : 'bellOff'} size={14} />
                      <span>{activeConversation.muted ? 'Unmute notifications' : 'Mute notifications'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => toggleConversationArchive(activeConversation.id)}
                    >
                      <Icon name="archive" size={14} />
                      <span>{activeConversation.archived ? 'Unarchive chat' : 'Archive chat'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={activeReadReceiptsEnabled}
                      className="header-menu-item header-menu-toggle"
                      onClick={() => toggleConversationReadReceipts(activeConversation.id)}
                    >
                      <span className="header-menu-item-label">
                        <Icon name="checkDouble" size={14} />
                        <span>Read receipts</span>
                      </span>
                      <span className={`menu-switch ${activeReadReceiptsEnabled ? 'menu-switch-on' : ''}`} aria-hidden="true">
                        <span className="menu-switch-thumb" />
                      </span>
                    </button>
                    <div className="header-menu-divider" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => {
                        downloadConversationExport(
                          activeConversation,
                          'txt',
                          currentUser.senderId,
                          userProfile.displayName,
                        );
                        setHeaderMenuOpen(false);
                      }}
                    >
                      <Icon name="fileText" size={14} />
                      <span>Export as text (.txt)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      onClick={() => {
                        downloadConversationExport(
                          activeConversation,
                          'json',
                          currentUser.senderId,
                          userProfile.displayName,
                        );
                        setHeaderMenuOpen(false);
                      }}
                    >
                      <Icon name="download" size={14} />
                      <span>Export as JSON (.json)</span>
                    </button>
                    <div className="header-menu-divider" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className={`header-menu-item ${!activeConversation.blocked ? 'header-menu-item-danger' : ''}`}
                      onClick={() => {
                        toggleContactBlock(activeConversation.id);
                        setHeaderMenuOpen(false);
                      }}
                    >
                      <Icon name={activeConversation.blocked ? 'check' : 'ban'} size={14} />
                      <span>{activeConversation.blocked ? 'Unblock user' : 'Block user'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item"
                      disabled={activeConversation.messages.length === 0}
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setConfirmAction({
                          kind: 'clear-chat-messages',
                          conversationId: activeConversation.id,
                          contactName: activeDisplayName,
                        });
                      }}
                    >
                      <Icon name="rotateCcw" size={14} />
                      <span>Clear messages</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="header-menu-item header-menu-item-danger"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setConfirmAction({
                          kind: 'delete-chat',
                          conversationId: activeConversation.id,
                          contactName: activeDisplayName,
                        });
                      }}
                    >
                      <Icon name="trash" size={14} />
                      <span>{activeConversation.isGroup ? 'Delete group' : 'Delete chat'}</span>
                    </button>
                  </div>
                )}
              </div>
            </header>

            {chatSearchOpen && (
              <div className="chat-search-bar" role="search" aria-label="Search messages in conversation">
                <Icon name="search" size={15} />
                <input
                  ref={chatSearchInputRef}
                  type="text"
                  value={chatSearchQuery}
                  onChange={(event) => {
                    setChatSearchQuery(event.target.value);
                    setActiveSearchMatchIdx(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      navigateSearchMatch(event.shiftKey ? -1 : 1);
                    } else if (event.key === 'Escape') {
                      setChatSearchOpen(false);
                      setChatSearchQuery('');
                      setActiveSearchMatchIdx(0);
                    }
                  }}
                  placeholder={`Search in chat with ${activeDisplayName}...`}
                  aria-label="Search in conversation"
                />
                {chatSearchQuery.trim() && (
                  <span className="chat-search-count tabular-nums" aria-live="polite">
                    {chatSearchMatches.length > 0
                      ? `${safeSearchMatchIdx + 1} of ${chatSearchMatches.length}`
                      : 'No matches'}
                  </span>
                )}
                <div className="chat-search-nav">
                  <button
                    type="button"
                    className="icon-button chat-search-btn"
                    onClick={() => navigateSearchMatch(-1)}
                    disabled={chatSearchMatches.length === 0}
                    aria-label="Previous match"
                    title="Previous match"
                  >
                    <Icon name="chevronUp" size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-button chat-search-btn"
                    onClick={() => navigateSearchMatch(1)}
                    disabled={chatSearchMatches.length === 0}
                    aria-label="Next match"
                    title="Next match"
                  >
                    <Icon name="chevronDown" size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-button chat-search-btn"
                    onClick={() => {
                      setChatSearchOpen(false);
                      setChatSearchQuery('');
                      setActiveSearchMatchIdx(0);
                    }}
                    aria-label="Close in-chat search"
                    title="Close search"
                  >
                    <Icon name="close" size={15} />
                  </button>
                </div>
              </div>
            )}

            {pinnedMessages.length > 0 && featuredPinnedMessage && (
              <div className="pinned-bar" role="region" aria-label="Pinned messages">
                <div className="pinned-bar-row">
                  <button
                    type="button"
                    className="pinned-bar-jump"
                    onClick={() => jumpToMessage(featuredPinnedMessage.messageId)}
                    title="Jump to pinned message"
                  >
                    <span className="pinned-bar-icon">
                      <Icon name="pin" size={14} />
                    </span>
                    <span className="pinned-bar-copy">
                      <span className="pinned-bar-kicker">
                        {pinnedMessages.length === 1
                          ? 'Pinned message'
                          : `Pinned · ${pinnedMessages.length} messages`}
                      </span>
                      <span className="pinned-bar-snippet">
                        <strong>
                          {featuredPinnedMessage.sender.senderId === currentUser.senderId
                            ? 'You'
                            : activeDisplayName}
                          :
                        </strong>{' '}
                        {featuredPinnedMessage.text
                          ? featuredPinnedMessage.text
                          : featuredPinnedMessage.voiceNote
                            ? `Voice note (${formatDuration(featuredPinnedMessage.voiceNote.durationSec)})`
                            : featuredPinnedMessage.photo
                              ? `Photo: ${featuredPinnedMessage.photo.alt}`
                              : 'Pinned message'}
                      </span>
                    </span>
                  </button>
                  <div className="pinned-bar-actions">
                    {pinnedMessages.length > 1 && (
                      <button
                        type="button"
                        className="pinned-bar-toggle"
                        onClick={() => setPinnedDrawerOpen((open) => !open)}
                        aria-expanded={pinnedDrawerOpen}
                      >
                        {pinnedDrawerOpen ? 'Hide all' : `View all (${pinnedMessages.length})`}
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-button pinned-unpin-btn"
                      onClick={() => toggleMessagePin(featuredPinnedMessage.messageId)}
                      aria-label="Unpin message"
                      title="Unpin message"
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                </div>
                {pinnedDrawerOpen && pinnedMessages.length > 1 && (
                  <div className="pinned-drawer" role="list" aria-label="All pinned messages">
                    {[...pinnedMessages].reverse().map((pinnedMsg) => {
                      const fromSelf = pinnedMsg.sender.senderId === currentUser.senderId;
                      return (
                        <div key={pinnedMsg.messageId} className="pinned-drawer-item" role="listitem">
                          <button
                            type="button"
                            className="pinned-drawer-jump"
                            onClick={() => jumpToMessage(pinnedMsg.messageId)}
                          >
                            <span className="pinned-drawer-meta">
                              <strong>{fromSelf ? 'You' : activeDisplayName}</strong>
                              <span aria-hidden="true">·</span>
                              <time>{formatListTime(pinnedMsg.sentDate)}</time>
                            </span>
                            <span className="pinned-drawer-text">
                              {pinnedMsg.text
                                ? pinnedMsg.text
                                : pinnedMsg.voiceNote
                                  ? `Voice note (${formatDuration(pinnedMsg.voiceNote.durationSec)})`
                                  : pinnedMsg.photo
                                    ? `Photo: ${pinnedMsg.photo.alt}`
                                    : 'Message'}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="icon-button pinned-unpin-btn"
                            onClick={() => toggleMessagePin(pinnedMsg.messageId)}
                            aria-label="Unpin message"
                            title="Unpin message"
                          >
                            <Icon name="close" size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="chat-body-layout">
            <div className="chat-wallpaper-surface" data-wallpaper={activeWallpaper}>
              {selectedMessageIds.length > 0 && (
                <div className="bulk-select-bar" role="toolbar" aria-label="Selected message actions">
                  <span className="bulk-select-count">{selectedMessageIds.length} selected</span>
                  <div className="bulk-select-actions">
                    <button type="button" className="contact-secondary-button bulk-action-btn" onClick={handleBulkForwardStart}>
                      <Icon name="forward" size={13} />
                      <span>Forward</span>
                    </button>
                    <button type="button" className="contact-danger-button bulk-action-btn" onClick={handleBulkDelete}>
                      <Icon name="trash" size={13} />
                      <span>Delete</span>
                    </button>
                    <button type="button" className="icon-button" onClick={() => setSelectedMessageIds([])} aria-label="Cancel selection" title="Cancel">
                      <Icon name="close" size={15} />
                    </button>
                  </div>
                </div>
              )}
              <section
                ref={messageScrollRef}
                onScroll={handleMessageScroll}
                className="message-scroll"
                aria-label={`Messages with ${activeDisplayName}`}
              >
              <div className="conversation-intro">
                <Avatar name={activeDisplayName} large />
                <h2>{activeDisplayName}</h2>
                <p>
                  {activeConversation.isGroup
                    ? `${activeConversation.members?.length ?? 0} members · Group conversation`
                    : activeProfile?.hasNickname
                      ? `${activeProfile.originalName} · This is the beginning of your conversation.`
                      : 'This is the beginning of your conversation.'}
                </p>
              </div>

              {activeConversation.messages.length > 0 || isActiveContactTyping ? (
                <div className="message-list">
                  {activeConversation.messages.map((message, index) => {
                    const outgoing = message.sender.senderId === currentUser.senderId;
                    const previous = activeConversation.messages[index - 1];
                    const currentDayKey = getCalendarDayKey(message.sentDate);
                    const previousDayKey = previous ? getCalendarDayKey(previous.sentDate) : '';
                    const showDateDivider = Boolean(currentDayKey && currentDayKey !== previousDayKey);
                    const showUnreadDivider = activeUnreadMarkerId === message.messageId;
                    const showSender = !previous || previous.sender.senderId !== message.sender.senderId || showDateDivider || showUnreadDivider;
                    const pickerOpen = openPickerId === message.messageId;
                    const menuOpen = openMessageMenuId === message.messageId;
                    const isEditing = editingMessage?.messageId === message.messageId;
                    const isPinned = Boolean(message.pinned);
                    const isStarred = Boolean(message.starred);
                    const isSelected = selectedMessageIds.includes(message.messageId);
                    const selectionMode = selectedMessageIds.length > 0;
                    const isHighlighted = highlightedMessageId === message.messageId;
                    const isActiveSearchMatch = chatSearchOpen && activeSearchMatchId === message.messageId;
                    const senderDisplayName = activeConversation.isGroup ? message.sender.displayName : activeDisplayName;
                    const reactionEntries = Object.entries(message.reactions ?? {}).filter(
                      ([, users]) => users.length > 0,
                    );
                    return (
                      <div key={message.messageId} className="message-group-item">
                        {showDateDivider && (
                          <div className="date-divider" role="separator" aria-label={formatDateDivider(message.sentDate)}>
                            <span>{formatDateDivider(message.sentDate)}</span>
                          </div>
                        )}
                        {showUnreadDivider && (
                          <div className="unread-divider" role="separator" aria-label="Unread messages">
                            <span>Unread messages</span>
                          </div>
                        )}
                        <div
                          ref={(el) => {
                            if (el) {
                              messageRefs.current[message.messageId] = el;
                            } else {
                              delete messageRefs.current[message.messageId];
                            }
                          }}
                          className={`message-row ${outgoing ? 'message-outgoing' : 'message-incoming'} ${isHighlighted ? 'message-row-highlighted' : ''} ${isSelected ? 'message-row-selected' : ''}`}
                          onClick={selectionMode ? () => toggleSelectMessage(message.messageId) : undefined}
                        >
                          {selectionMode && (
                            <button
                              type="button"
                              className={`message-select-check ${isSelected ? 'message-select-check-active' : ''}`}
                              aria-label={isSelected ? 'Deselect message' : 'Select message'}
                              aria-pressed={isSelected}
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleSelectMessage(message.messageId);
                              }}
                            >
                              {isSelected && <Icon name="check" size={11} />}
                            </button>
                          )}
                          {!outgoing && <div className="message-avatar-slot">{showSender && <Avatar name={senderDisplayName} />}</div>}
                          <div className="message-content">
                            {!outgoing && activeConversation.isGroup && showSender && (
                              <span className="group-sender-name">{senderDisplayName}</span>
                            )}
                            <div className="message-bubble-row" data-reaction-scope data-message-menu-scope>
                              <div className={`message-bubble ${outgoing ? 'bubble-outgoing' : 'bubble-incoming'} ${message.photo ? 'message-bubble-with-photo' : ''} ${message.voiceNote ? 'message-bubble-with-voice' : ''} ${message.poll ? 'message-bubble-with-poll' : ''} ${isEditing ? 'message-bubble-editing' : ''}`}>
                                {message.forwarded && (
                                  <span className="message-forwarded-label">
                                    <Icon name="forward" size={11} />
                                    <span>Forwarded</span>
                                  </span>
                                )}
                                {message.replyTo && (
                                  <button
                                    type="button"
                                    className="message-reply-quote"
                                    onClick={() => jumpToMessage(message.replyTo!.messageId, true)}
                                    title="Jump to original message"
                                  >
                                    <span className="message-reply-author">{message.replyTo.senderName}</span>
                                    <span className="message-reply-text">{getReplySummary(message.replyTo)}</span>
                                  </button>
                                )}
                                {message.photo && (
                                  <button
                                    type="button"
                                    className="message-photo-button"
                                    onClick={() => setLightboxPhoto(message.photo!)}
                                    aria-label={`View photo: ${message.photo.alt}`}
                                  >
                                    <PhotoImage photo={message.photo} className="message-photo" />
                                  </button>
                                )}
                                {message.voiceNote && (
                                  <VoiceNotePlayer
                                    voiceNote={message.voiceNote}
                                    isPlaying={playingVoiceId === message.messageId}
                                    progress={playingVoiceId === message.messageId ? voiceProgress : 0}
                                    onToggle={() => toggleVoicePlayback(message.messageId, message.voiceNote!.durationSec, message.voiceNote!.audioDataUrl)}
                                    playbackSpeed={playbackSpeed}
                                    onCycleSpeed={cyclePlaybackSpeed}
                                    variant={outgoing ? 'outgoing' : 'incoming'}
                                  />
                                )}
                                {message.poll && (
                                  <PollCard
                                    poll={message.poll}
                                    selfSenderId={currentUser.senderId}
                                    outgoing={outgoing}
                                    onVote={(optionId) => handleVotePoll(activeConversation.id, message.messageId, optionId)}
                                  />
                                )}
                                {isEditing && editingMessage ? (
                                  <div className="message-edit-box">
                                    <textarea
                                      ref={editInputRef}
                                      rows={2}
                                      className="message-edit-textarea"
                                      value={editingMessage.text}
                                      onChange={(event) =>
                                        setEditingMessage({ messageId: message.messageId, text: event.target.value })
                                      }
                                      onKeyDown={(event) => {
                                        if (event.key === 'Enter' && !event.shiftKey) {
                                          event.preventDefault();
                                          saveEditedMessage();
                                        } else if (event.key === 'Escape') {
                                          event.preventDefault();
                                          setEditingMessage(null);
                                        }
                                      }}
                                      aria-label="Edit message"
                                    />
                                    <div className="message-edit-actions">
                                      <button
                                        type="button"
                                        className="message-edit-btn"
                                        onClick={() => setEditingMessage(null)}
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        className="message-edit-btn message-edit-save"
                                        onClick={saveEditedMessage}
                                        disabled={!editingMessage.text.trim()}
                                      >
                                        Save
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  message.text && (
                                    <span className={message.photo || message.voiceNote ? 'message-photo-caption' : undefined}>
                                      {renderRichMessageText(
                                        message.text,
                                        chatSearchOpen ? chatSearchQuery : '',
                                        isActiveSearchMatch,
                                      )}
                                    </span>
                                  )
                                )}
                              </div>
                              {!isEditing && (
                                <div className={`message-actions ${pickerOpen || menuOpen ? 'message-actions-visible' : ''}`}>
                                  <button
                                    type="button"
                                    className={`react-trigger ${pickerOpen ? 'react-trigger-active' : ''}`}
                                    onClick={() => {
                                      setOpenMessageMenuId(null);
                                      setOpenPickerId(pickerOpen ? null : message.messageId);
                                    }}
                                    aria-label="Add reaction"
                                    aria-expanded={pickerOpen}
                                    title="Add reaction"
                                  >
                                    <Icon name="smile" size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className={`react-trigger ${menuOpen ? 'react-trigger-active' : ''}`}
                                    onClick={() => {
                                      setOpenPickerId(null);
                                      setOpenMessageMenuId(menuOpen ? null : message.messageId);
                                    }}
                                    aria-label="Message actions"
                                    aria-expanded={menuOpen}
                                    title="More actions"
                                  >
                                    <Icon name="more" size={15} />
                                  </button>
                                </div>
                              )}
                              {pickerOpen && (
                                <div className="reaction-picker" role="toolbar" aria-label="Emoji reactions">
                                  {REACTION_EMOJIS.map((emoji) => {
                                    const active = (message.reactions?.[emoji] ?? []).includes(currentUser.senderId);
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        className={`reaction-option ${active ? 'reaction-option-active' : ''}`}
                                        onClick={() => toggleReaction(message.messageId, emoji)}
                                        aria-label={`React with ${emoji}`}
                                        aria-pressed={active}
                                      >
                                        {emoji}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                              {menuOpen && (
                                <div className="message-action-menu" role="menu" aria-label="Message actions">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="header-menu-item"
                                    onClick={() => startReply(message)}
                                  >
                                    <Icon name="reply" size={14} />
                                    <span>Reply</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="header-menu-item"
                                    onClick={() => {
                                      setOpenMessageMenuId(null);
                                      setForwardingMessage(message);
                                    }}
                                  >
                                    <Icon name="forward" size={14} />
                                    <span>Forward</span>
                                  </button>
                                  {message.text && (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="header-menu-item"
                                      onClick={() => copyMessageText(message.text)}
                                    >
                                      <Icon name="copy" size={14} />
                                      <span>Copy text</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="header-menu-item"
                                    onClick={() => {
                                      toggleMessagePin(message.messageId);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Icon name="pin" size={14} />
                                    <span>{isPinned ? 'Unpin' : 'Pin'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="header-menu-item"
                                    onClick={() => {
                                      toggleMessageStar(activeConversation.id, message.messageId);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Icon name="star" size={14} />
                                    <span>{isStarred ? 'Unstar' : 'Star'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="header-menu-item"
                                    onClick={() => {
                                      toggleSelectMessage(message.messageId);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Icon name="checkSquare" size={14} />
                                    <span>Select</span>
                                  </button>
                                  {outgoing && message.text && (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="header-menu-item"
                                      onClick={() => startEditMessage(message)}
                                    >
                                      <Icon name="edit" size={14} />
                                      <span>Edit</span>
                                    </button>
                                  )}
                                  {outgoing && (
                                    <>
                                      <div className="header-menu-divider" role="separator" />
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className="header-menu-item header-menu-item-danger"
                                        onClick={() => deleteMessage(message.messageId)}
                                      >
                                        <Icon name="trash" size={14} />
                                        <span>Delete</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                            {reactionEntries.length > 0 && (
                              <div className="reaction-list">
                                {reactionEntries.map(([emoji, users]) => {
                                  const reactedByMe = users.includes(currentUser.senderId);
                                  return (
                                    <button
                                      key={emoji}
                                      type="button"
                                      className={`reaction-chip ${reactedByMe ? 'reaction-chip-active' : ''}`}
                                      onClick={() => toggleReaction(message.messageId, emoji)}
                                      aria-pressed={reactedByMe}
                                      aria-label={`Toggle ${emoji} reaction (${users.length})`}
                                    >
                                      <span aria-hidden="true">{emoji}</span>
                                      <span className="reaction-count">{users.length}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                            <div className="message-meta">
                              {isPinned && (
                                <span className="message-pinned-label" aria-label="Pinned message">
                                  <Icon name="pin" size={10} />
                                  <span>Pinned</span>
                                </span>
                              )}
                              {isStarred && (
                                <span className="message-starred-label" aria-label="Starred message" title="Starred">
                                  <Icon name="star" size={10} />
                                </span>
                              )}
                              {message.editedAt && (
                                <span className="message-edited-label" aria-label="Message edited">Edited</span>
                              )}
                              <time className="message-time">{formatTime(message.sentDate)}</time>
                              {outgoing && (() => {
                                const rawStatus: MessageStatus = message.status ?? 'read';
                                const status: MessageStatus = !activeReadReceiptsEnabled && rawStatus === 'read' ? 'delivered' : rawStatus;
                                const statusLabel = status === 'sent' ? 'Sent' : status === 'delivered' ? 'Delivered' : 'Read';
                                return (
                                  <span
                                    className={`message-status ${status === 'read' ? 'message-status-read' : ''}`}
                                    aria-label={`Message ${statusLabel.toLowerCase()}`}
                                  >
                                    <Icon name={status === 'sent' ? 'check' : 'checkDouble'} size={12} />
                                    <span>{statusLabel}</span>
                                  </span>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {isActiveContactTyping && (
                    <div
                      className="message-row message-incoming typing-row"
                      role="status"
                      aria-live="polite"
                      aria-label={`${activeDisplayName} is typing`}
                    >
                      <div className="message-avatar-slot">
                        <Avatar name={activeDisplayName} />
                      </div>
                      <div className="message-content">
                        <div className="message-bubble bubble-incoming typing-bubble">
                          <span className="typing-dot" />
                          <span className="typing-dot" />
                          <span className="typing-dot" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="empty-conversation"><div className="empty-icon"><Icon name="message" size={24} /></div><strong>Say hello</strong><span>Your messages will appear here.</span></div>
              )}
              <div ref={endRef} />
            </section>
            {showScrollBottom && (
              <button
                type="button"
                className="scroll-bottom-fab"
                onClick={scrollToLatestMessage}
                aria-label="Scroll to latest message"
                title="Jump to latest"
              >
                {unreadWhileScrolled > 0 && (
                  <span className="scroll-bottom-badge">{unreadWhileScrolled}</span>
                )}
                <Icon name="arrowDown" size={16} />
              </button>
            )}

            {activeConversation.blocked ? (
              <div className="composer">
                <div className="blocked-composer-notice" role="status">
                  <div className="blocked-composer-copy">
                    <Icon name="ban" size={16} />
                    <span>You blocked {activeDisplayName}. Unblock to send messages.</span>
                  </div>
                  <div className="blocked-composer-actions">
                    <button
                      type="button"
                      className="contact-secondary-button"
                      onClick={() => openContactsDialog(activeConversation.id)}
                    >
                      Contact details
                    </button>
                    <button
                      type="button"
                      className="contact-primary-button"
                      onClick={() => toggleContactBlock(activeConversation.id)}
                    >
                      Unblock
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form className="composer" onSubmit={sendMessage}>
              {emojiPickerOpen && (
                <div data-emoji-scope>
                  <EmojiPickerPopover
                    onSelect={insertEmojiAtCursor}
                    onClose={() => setEmojiPickerOpen(false)}
                  />
                </div>
              )}

              {photoTrayOpen && (
                <div className="photo-tray" data-photo-tray-scope role="dialog" aria-label="Attach simulated photo">
                  <div className="photo-tray-header">
                    <span>Simulated photos</span>
                    <button
                      type="button"
                      className="photo-upload-button"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Icon name="image" size={14} />
                      <span>Upload file</span>
                    </button>
                  </div>
                  <div className="photo-tray-grid">
                    {samplePhotos.map((photo) => {
                      const selected = pendingPhoto?.url === photo.url;
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          className={`photo-option ${selected ? 'photo-option-selected' : ''}`}
                          onClick={() => handleSelectPhoto({ url: photo.url, alt: photo.alt })}
                          aria-label={`Attach ${photo.label}`}
                          title={photo.label}
                        >
                          <PhotoImage photo={photo} className="photo-option-image" />
                          <span className="photo-option-label">{photo.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {schedulePopoverOpen && (
                <div className="schedule-popover" data-schedule-scope role="dialog" aria-label="Schedule message">
                  <div className="schedule-popover-header">
                    <span>Schedule message</span>
                    {scheduledFor && (
                      <button
                        type="button"
                        className="wallpaper-reset-btn"
                        onClick={clearScheduledDraft}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="schedule-preset-grid">
                    <button
                      type="button"
                      className="schedule-preset-button"
                      onClick={() => applySchedulePreset(1)}
                    >
                      In 1 min
                    </button>
                    <button
                      type="button"
                      className="schedule-preset-button"
                      onClick={() => applySchedulePreset(15)}
                    >
                      In 15 min
                    </button>
                    <button
                      type="button"
                      className="schedule-preset-button"
                      onClick={() => applySchedulePreset(60)}
                    >
                      In 1 hour
                    </button>
                    <button
                      type="button"
                      className="schedule-preset-button"
                      onClick={() => applySchedulePreset('tomorrow-9am')}
                    >
                      Tomorrow, 9 AM
                    </button>
                  </div>
                  <div className="schedule-custom-row">
                    <label className="schedule-custom-label" htmlFor="schedule-datetime-input">
                      Custom date &amp; time
                    </label>
                    <div className="schedule-custom-controls">
                      <input
                        id="schedule-datetime-input"
                        type="datetime-local"
                        className="schedule-datetime-input"
                        min={toLocalDateTimeInputValue(new Date())}
                        value={scheduleInputValue}
                        onChange={(event) => {
                          setScheduleInputValue(event.target.value);
                          setScheduleError(null);
                        }}
                      />
                      <button
                        type="button"
                        className="contact-primary-button schedule-apply-button"
                        onClick={applyCustomSchedule}
                      >
                        Set time
                      </button>
                    </div>
                    {scheduleError && (
                      <p className="schedule-error" role="alert">{scheduleError}</p>
                    )}
                  </div>
                </div>
              )}
              {activeScheduledMessages.length > 0 && (
                <div className="scheduled-queue" role="region" aria-label="Scheduled messages">
                  {activeScheduledMessages.map((item) => {
                    const summary = item.text
                      || (item.photo && item.voiceNote ? 'Photo & voice note' : item.photo ? `Photo: ${item.photo.alt}` : 'Voice note');
                    return (
                      <div key={item.id} className="scheduled-queue-item">
                        <div className="scheduled-queue-copy">
                          <span className="scheduled-queue-time">
                            <Icon name="clock" size={12} />
                            <span>Scheduled for {formatScheduledTime(item.scheduledFor)}</span>
                          </span>
                          <span className="scheduled-queue-preview">{summary}</span>
                        </div>
                        <div className="scheduled-queue-actions">
                          <button
                            type="button"
                            className="scheduled-action-btn"
                            onClick={() => sendScheduledMessageNow(item)}
                            title="Send this scheduled message now"
                          >
                            Send now
                          </button>
                          <button
                            type="button"
                            className="icon-button scheduled-cancel-btn"
                            onClick={() => cancelScheduledMessage(item.id)}
                            aria-label="Cancel scheduled message"
                            title="Cancel scheduled message"
                          >
                            <Icon name="close" size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleFileChange}
                tabIndex={-1}
              />
              <div className="composer-box">
                {activeReplyTarget && (
                  <div className="composer-reply-bar" role="status" aria-label="Replying to message">
                    <span className="composer-reply-icon">
                      <Icon name="reply" size={13} />
                    </span>
                    <div className="composer-reply-copy">
                      <span className="composer-reply-author">Replying to {activeReplyTarget.senderName}</span>
                      <span className="composer-reply-text">{getReplySummary(activeReplyTarget)}</span>
                    </div>
                    <button
                      type="button"
                      className="icon-button composer-reply-close"
                      onClick={() => setReplyTarget(null)}
                      aria-label="Cancel reply"
                      title="Cancel reply"
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                )}
                {scheduledFor && (
                  <div className="staged-schedule-row">
                    <div className="staged-schedule-chip">
                      <Icon name="clock" size={13} />
                      <span>Sending {formatScheduledTime(scheduledFor)}</span>
                      <button
                        type="button"
                        data-schedule-scope
                        className="staged-schedule-edit"
                        onClick={openSchedulePopover}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="staged-schedule-clear"
                        onClick={clearScheduledDraft}
                        aria-label="Clear scheduled time"
                        title="Send immediately instead"
                      >
                        <Icon name="close" size={12} />
                      </button>
                    </div>
                  </div>
                )}
                {pendingPhoto && (
                  <div className="staged-photo-row">
                    <div className="staged-photo">
                      <PhotoImage photo={pendingPhoto} className="staged-photo-thumb" />
                      <button
                        type="button"
                        className="staged-photo-remove"
                        onClick={() => setPendingPhoto(null)}
                        aria-label="Remove attached photo"
                        title="Remove photo"
                      >
                        <Icon name="close" size={12} />
                      </button>
                    </div>
                  </div>
                )}
                {pendingVoiceNote && !isRecording && (
                  <div className="staged-voice-row">
                    <div className="staged-voice-card">
                      <VoiceNotePlayer
                        voiceNote={pendingVoiceNote}
                        isPlaying={playingVoiceId === 'staged-voice'}
                        progress={playingVoiceId === 'staged-voice' ? voiceProgress : 0}
                        onToggle={() => toggleVoicePlayback('staged-voice', pendingVoiceNote.durationSec)}
                        playbackSpeed={playbackSpeed}
                        onCycleSpeed={cyclePlaybackSpeed}
                        variant="staged"
                      />
                      <button
                        type="button"
                        className="staged-voice-remove"
                        onClick={() => {
                          if (playingVoiceId === 'staged-voice') stopPlayback();
                          setPendingVoiceNote(null);
                        }}
                        aria-label="Remove recorded voice note"
                        title="Remove voice note"
                      >
                        <Icon name="close" size={12} />
                      </button>
                    </div>
                  </div>
                )}
                {isRecording ? (
                  <div className="recording-bar" role="status" aria-live="polite" aria-label="Recording voice note">
                    <span className="recording-dot" aria-hidden="true" />
                    <span className="recording-label">Recording</span>
                    <span className="recording-timer">{formatDuration(Math.floor(recordingElapsedMs / 1000))}</span>
                    <div className="recording-waveform" aria-hidden="true">
                      {recordingBars.map((height, idx) => (
                        <span
                          key={idx}
                          className="recording-bar-item"
                          style={{ height: `${Math.round(height * 100)}%` }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="recording-action recording-cancel"
                      onClick={cancelRecording}
                      aria-label="Cancel voice recording"
                      title="Discard recording"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                    <button
                      type="button"
                      className="recording-action recording-stop"
                      onClick={finishRecordingToStage}
                      aria-label="Stop recording"
                      title="Stop recording"
                    >
                      <Icon name="stop" size={14} />
                    </button>
                  </div>
                ) : (
                  <textarea ref={inputRef} rows={1} value={draft} onChange={(event) => {
                    updateDraftText(event.target.value);
                    event.target.style.height = 'auto';
                    event.target.style.height = `${Math.min(event.target.scrollHeight, 132)}px`;
                  }} onKeyDown={handleComposerKeyDown} onPaste={handleComposerPaste} placeholder={pendingPhoto || pendingVoiceNote ? 'Add a caption...' : 'Write a message... (*italic* **bold** `code`)'} aria-label="Write a message" />
                )}
                <div className="composer-bottom">
                  <div className="composer-actions-left">
                    <button
                      type="button"
                      data-emoji-scope
                      className={`icon-button attach-button ${emojiPickerOpen ? 'attach-button-active' : ''}`}
                      onClick={() => {
                        setPhotoTrayOpen(false);
                        setSchedulePopoverOpen(false);
                        setEmojiPickerOpen((open) => !open);
                      }}
                      disabled={isRecording}
                      aria-label="Insert emoji"
                      aria-expanded={emojiPickerOpen}
                      title="Insert emoji"
                    >
                      <Icon name="smile" size={16} />
                    </button>
                    <button
                      type="button"
                      data-photo-tray-scope
                      className={`icon-button attach-button ${photoTrayOpen ? 'attach-button-active' : ''}`}
                      onClick={() => {
                        setEmojiPickerOpen(false);
                        setSchedulePopoverOpen(false);
                        setPhotoTrayOpen((open) => !open);
                      }}
                      disabled={isRecording}
                      aria-label="Attach photo"
                      aria-expanded={photoTrayOpen}
                      title="Attach photo"
                    >
                      <Icon name="paperclip" size={16} />
                    </button>
                    <button
                      type="button"
                      className={`icon-button attach-button ${isRecording ? 'mic-button-recording' : pendingVoiceNote ? 'attach-button-active' : ''}`}
                      onClick={isRecording ? finishRecordingToStage : () => { void startRecording(); }}
                      aria-label={isRecording ? 'Stop recording voice note' : 'Record voice note'}
                      aria-pressed={isRecording}
                      title={isRecording ? 'Stop recording' : 'Record voice note'}
                    >
                      <Icon name={isRecording ? 'stop' : 'mic'} size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-button attach-button"
                      onClick={() => {
                        setEmojiPickerOpen(false);
                        setPhotoTrayOpen(false);
                        setSchedulePopoverOpen(false);
                        setPollModalOpen(true);
                      }}
                      disabled={isRecording}
                      aria-label="Create poll"
                      title="Create poll"
                    >
                      <Icon name="barChart" size={16} />
                    </button>
                    <button
                      type="button"
                      data-schedule-scope
                      className={`icon-button attach-button ${schedulePopoverOpen || scheduledFor ? 'attach-button-active' : ''}`}
                      onClick={() => {
                        setEmojiPickerOpen(false);
                        openSchedulePopover();
                      }}
                      disabled={isRecording}
                      aria-label="Schedule message"
                      aria-expanded={schedulePopoverOpen}
                      title="Schedule message"
                    >
                      <Icon name="clock" size={16} />
                    </button>
                    <span className="composer-hint">
                      {isRecording
                        ? (recordingIsReal ? 'Recording from microphone…' : 'Recording simulated voice note…')
                        : scheduledFor
                          ? 'Enter to schedule · Shift + Enter for a new line'
                          : 'Enter to send · ↑ to edit last'}
                    </span>
                  </div>
                  <button
                    className={`send-button ${scheduledFor ? 'send-button-scheduled' : ''}`}
                    type="submit"
                    disabled={!draft.trim() && !pendingPhoto && !pendingVoiceNote && !isRecording}
                    aria-label={scheduledFor ? 'Schedule message' : 'Send message'}
                    title={scheduledFor ? `Schedule for ${formatScheduledTime(scheduledFor)}` : 'Send message'}
                  >
                    <Icon name={scheduledFor ? 'clock' : 'send'} size={16} />
                  </button>
                </div>
              </div>
              <p className="privacy-note">Messages are stored locally in this browser.</p>
            </form>
            )}
            </div>
            {sharedDrawerOpen && (
              <SharedMediaDrawer
                conversation={activeConversation}
                selfSenderId={currentUser.senderId}
                contactDisplayName={activeDisplayName}
                playingVoiceId={playingVoiceId}
                onClose={() => setSharedDrawerOpen(false)}
                onOpenPhoto={(photo) => setLightboxPhoto(photo)}
                onPlayVoice={toggleVoicePlayback}
                onJumpToMessage={(messageId) => jumpToMessage(messageId, true)}
              />
            )}
            </div>
            {isDraggingFile && !activeConversation.blocked && (
              <div className="chat-drop-overlay" aria-hidden="true">
                <div className="chat-drop-card">
                  <Icon name="image" size={28} />
                  <strong>Drop photo to attach</strong>
                  <span>Image will be staged in the composer</span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="welcome-state"><div className="welcome-icon"><Icon name="message" size={30} /></div><h1>Your conversations, in one place.</h1><p>Select a conversation to pick up where you left off, or start a new one.</p><button className="new-message-button" onClick={openNewContactDialog}><Icon name="plus" size={17} /> New message</button></div>
        )}
      </main>

      <ContactManagerDialog
        isOpen={contactsDialogOpen}
        conversations={conversations}
        selectedContactId={selectedContactId}
        onSelectContact={setSelectedContactId}
        onClose={() => setContactsDialogOpen(false)}
        onUpdateNickname={updateContactNickname}
        onUpdatePrivateNotes={updateContactNotes}
        onToggleBlock={toggleContactBlock}
        onOpenChat={openChatFromContacts}
        onCreateContact={openNewContactDialog}
      />

      <NewContactDialog
        isOpen={newContactDialogOpen}
        onClose={() => setNewContactDialogOpen(false)}
        onCreate={handleCreateConversation}
      />

      <ForwardMessageDialog
        message={forwardingMessage}
        bulkCount={bulkForwardingMessages.length || 1}
        sourceConversationId={activeId}
        conversations={conversations}
        onClose={() => {
          setForwardingMessage(null);
          setBulkForwardingMessages([]);
        }}
        onForward={handleForwardSubmit}
      />

      <QuickSwitcherModal
        isOpen={quickSwitcherOpen}
        conversations={conversations}
        activeConversationId={activeId}
        drafts={drafts}
        onClose={() => setQuickSwitcherOpen(false)}
        onSelectConversation={(conversationId, messageId) => {
          selectConversation(conversationId);
          if (messageId) {
            window.setTimeout(() => jumpToMessage(messageId, true), 120);
          }
        }}
      />

      <PollCreatorModal
        isOpen={pollModalOpen}
        onClose={() => setPollModalOpen(false)}
        onCreate={handleSendPoll}
      />

      <GroupChatDialog
        mode={groupDialogMode}
        groupConversation={activeConversation?.isGroup ? activeConversation : null}
        conversations={conversations}
        selfSenderId={currentUser.senderId}
        selfDisplayName={userProfile.displayName}
        onClose={() => setGroupDialogMode(null)}
        onCreateGroup={handleCreateGroup}
        onUpdateGroup={handleUpdateGroup}
      />

      <StarredMessagesDialog
        isOpen={starredOpen}
        conversations={conversations}
        selfSenderId={currentUser.senderId}
        onClose={() => setStarredOpen(false)}
        onJump={(conversationId, messageId) => {
          selectConversation(conversationId);
          window.setTimeout(() => jumpToMessage(messageId, true), 120);
        }}
        onUnstar={(conversationId, messageId) => toggleMessageStar(conversationId, messageId)}
      />

      <SettingsDialog
        isOpen={settingsOpen}
        profile={userProfile}
        theme={theme}
        accent={accent}
        density={density}
        soundEnabled={soundEnabled}
        defaultWallpaper={wallpaper}
        defaultReadReceipts={readReceiptsEnabled}
        conversationCount={conversations.length}
        messageCount={totalMessageCount}
        onClose={() => setSettingsOpen(false)}
        onSaveProfile={setUserProfile}
        onChangeTheme={setTheme}
        onChangeAccent={setAccent}
        onChangeDensity={setDensity}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onChangeDefaultWallpaper={setWallpaper}
        onToggleDefaultReadReceipts={() => setReadReceiptsEnabled((prev) => !prev)}
        onExportBackup={handleExportBackup}
        onRestoreBackup={handleRestoreBackup}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'clear-all'
            ? 'Clear all conversation history?'
            : confirmAction?.kind === 'clear-chat-messages'
              ? `Clear messages with ${confirmAction.contactName ?? 'this contact'}?`
              : confirmAction?.kind === 'delete-chat'
                ? `Delete chat with ${confirmAction.contactName ?? 'this contact'}?`
                : 'Reset demo data?'
        }
        description={
          confirmAction?.kind === 'clear-all'
            ? 'This permanently removes all conversations, messages, and scheduled messages stored in this browser.'
            : confirmAction?.kind === 'clear-chat-messages'
              ? 'This removes all messages in this thread while keeping the contact and your notes.'
              : confirmAction?.kind === 'delete-chat'
                ? 'This permanently deletes this conversation, its message history, and any scheduled messages in it.'
                : 'This replaces your current conversations and scheduled messages with the original demo workspace.'
        }
        confirmLabel={
          confirmAction?.kind === 'clear-all'
            ? 'Clear all history'
            : confirmAction?.kind === 'clear-chat-messages'
              ? 'Clear messages'
              : confirmAction?.kind === 'delete-chat'
                ? 'Delete chat'
                : 'Reset demo data'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.kind === 'clear-all') {
            clearAllHistory();
          } else if (confirmAction.kind === 'clear-chat-messages' && confirmAction.conversationId) {
            clearChatMessages(confirmAction.conversationId);
          } else if (confirmAction.kind === 'delete-chat' && confirmAction.conversationId) {
            deleteConversation(confirmAction.conversationId);
          } else if (confirmAction.kind === 'reset-demo') {
            resetDemoData();
          }
        }}
      />

      <OfflineBanner />

      {toast && (
        <div key={toast.id} className="app-toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button type="button" className="app-toast-action" onClick={toast.onAction}>
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            className="app-toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      )}

      {lightboxPhoto && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.alt}
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="photo-lightbox-inner" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="photo-lightbox-close"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close photo preview"
            >
              <Icon name="close" size={18} />
            </button>
            <PhotoImage photo={lightboxPhoto} className="photo-lightbox-image" />
            <p className="photo-lightbox-caption">{lightboxPhoto.alt}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
