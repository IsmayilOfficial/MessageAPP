import { AccentColor, isValidAccentColor, MessageDensity } from '../data/accents';
import { currentUser, initialConversations } from '../data/initialMessages';
import { ChatWallpaperId, isValidWallpaperId } from '../data/wallpapers';
import { Conversation, ScheduledMessage, UserProfile } from '../types/messages';

export const STORAGE_KEY = 'mymessages.conversations.v1';
export const SCHEDULED_STORAGE_KEY = 'mymessages.scheduled.v1';
export const THEME_KEY = 'mymessages.theme.v1';
export const ACCENT_KEY = 'mymessages.accent.v1';
export const DENSITY_KEY = 'mymessages.density.v1';
export const SOUND_KEY = 'mymessages.sound.v1';
export const WALLPAPER_KEY = 'mymessages.wallpaper.v1';
export const READ_RECEIPTS_KEY = 'mymessages.readReceipts.v1';
export const PLAYBACK_SPEED_KEY = 'mymessages.playbackSpeed.v1';
export const PROFILE_STORAGE_KEY = 'mymessages.profile.v1';
export const DRAFTS_STORAGE_KEY = 'mymessages.drafts.v1';

export const PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export const DEFAULT_PROFILE: UserProfile = {
  displayName: currentUser.displayName,
  handle: '@alexmorgan',
  statusText: 'Personal workspace',
};

export function readConversations(): Conversation[] {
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

export function readScheduledMessages(): ScheduledMessage[] {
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

export function readTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function readWallpaper(): ChatWallpaperId {
  try {
    const saved = localStorage.getItem(WALLPAPER_KEY);
    return isValidWallpaperId(saved) ? saved : 'default';
  } catch {
    return 'default';
  }
}

export function readReadReceipts(): boolean {
  try {
    return localStorage.getItem(READ_RECEIPTS_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function readPlaybackSpeed(): PlaybackSpeed {
  try {
    const raw = Number(localStorage.getItem(PLAYBACK_SPEED_KEY));
    if (raw === 1.5 || raw === 2) return raw;
  } catch {
    // Fallback to normal speed.
  }
  return 1;
}

export function readProfile(): UserProfile {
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

export function readDrafts(): Record<string, string> {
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

export function readAccent(): AccentColor {
  try {
    const saved = localStorage.getItem(ACCENT_KEY);
    return isValidAccentColor(saved) ? saved : 'lavender';
  } catch {
    return 'lavender';
  }
}

export function readDensity(): MessageDensity {
  try {
    return localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function readSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'false';
  } catch {
    return true;
  }
}
