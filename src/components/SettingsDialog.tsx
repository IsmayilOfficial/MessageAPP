import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ACCENT_PRESETS, AccentColor, MessageDensity } from '../data/accents';
import { CHAT_WALLPAPERS, ChatWallpaperId } from '../data/wallpapers';
import { UserProfile, PasscodeConfig } from '../types/messages';
import { FullBackupPayload, parseFullBackupJson } from '../utils/exportConversation';
import { formatFileSize } from '../utils/fileAttachments';
import {
  cleanupOrphanedMediaBlobs,
  getMediaStorageStats,
  readImageAsOptimizedBlob,
  saveMediaBlob,
} from '../utils/mediaStore';
import { AUTO_LOCK_OPTIONS, createPasscodeConfig, isValidPin } from '../utils/passcode';
import { Avatar, Icon } from './Icon';
import { PWAInstallButton } from './PWAInstallBanner';

interface SettingsDialogProps {
  isOpen: boolean;
  profile: UserProfile;
  theme: 'light' | 'dark';
  accent: AccentColor;
  density: MessageDensity;
  soundEnabled: boolean;
  defaultWallpaper: ChatWallpaperId;
  customWallpaperUrl?: string;
  defaultReadReceipts: boolean;
  hidePreviews: boolean;
  passcodeConfig: PasscodeConfig | null;
  conversationCount: number;
  messageCount: number;
  referencedMediaRefs: Set<string>;
  onClose: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onChangeTheme: (theme: 'light' | 'dark') => void;
  onChangeAccent: (accent: AccentColor) => void;
  onChangeDensity: (density: MessageDensity) => void;
  onToggleSound: () => void;
  onChangeDefaultWallpaper: (wallpaper: ChatWallpaperId) => void;
  onChangeCustomWallpaper: (url: string | undefined) => void;
  onToggleDefaultReadReceipts: () => void;
  onToggleHidePreviews: () => void;
  onSavePasscode: (config: PasscodeConfig | null) => void;
  onLockNow: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (payload: FullBackupPayload, mode: 'replace' | 'merge') => void;
}

export function SettingsDialog({
  isOpen,
  profile,
  theme,
  accent,
  density,
  soundEnabled,
  defaultWallpaper,
  customWallpaperUrl,
  defaultReadReceipts,
  hidePreviews,
  passcodeConfig,
  conversationCount,
  messageCount,
  referencedMediaRefs,
  onClose,
  onSaveProfile,
  onChangeTheme,
  onChangeAccent,
  onChangeDensity,
  onToggleSound,
  onChangeDefaultWallpaper,
  onChangeCustomWallpaper,
  onToggleDefaultReadReceipts,
  onToggleHidePreviews,
  onSavePasscode,
  onLockNow,
  onExportBackup,
  onRestoreBackup,
}: SettingsDialogProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [statusText, setStatusText] = useState(profile.statusText);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [wallpaperBusy, setWallpaperBusy] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<FullBackupPayload | null>(null);
  const [storageStats, setStorageStats] = useState<{ count: number; totalBytes: number } | null>(null);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);
  const [cleaning, setCleaning] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinAutoLock, setPinAutoLock] = useState<PasscodeConfig['autoLockMinutes']>(
    passcodeConfig?.autoLockMinutes ?? 5,
  );
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(profile.displayName);
    setHandle(profile.handle);
    setStatusText(profile.statusText);
    setAvatarUrl(profile.avatarUrl);
    setProfileSaved(false);
    setBackupError(null);
    setPendingBackup(null);
    setCleanupNotice(null);
    setPinDraft('');
    setPinConfirm('');
    setPinAutoLock(passcodeConfig?.autoLockMinutes ?? 5);
    setPinError(null);
    setPinNotice(null);

    let active = true;
    void getMediaStorageStats().then((stats) => {
      if (active) setStorageStats(stats);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      active = false;
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, profile, onClose]);

  if (!isOpen) return null;

  const handleProfileSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) return;
    const rawHandle = handle.trim().replace(/^@+/, '');
    const normalizedHandle = rawHandle ? `@${rawHandle.toLowerCase().replace(/\s+/g, '')}` : '@me';
    onSaveProfile({
      displayName: cleanName,
      handle: normalizedHandle,
      statusText: statusText.trim() || 'Available',
      avatarUrl,
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 1800);
  };

  const handleProfileAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setAvatarBusy(true);
    try {
      const blob = await readImageAsOptimizedBlob(file, 320);
      const url = await saveMediaBlob(blob);
      setAvatarUrl(url);
      onSaveProfile({
        displayName: displayName.trim() || profile.displayName,
        handle: handle.trim() || profile.handle,
        statusText: statusText.trim() || 'Available',
        avatarUrl: url,
      });
      const stats = await getMediaStorageStats();
      setStorageStats(stats);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveProfileAvatar = () => {
    setAvatarUrl(undefined);
    onSaveProfile({
      displayName: displayName.trim() || profile.displayName,
      handle: handle.trim() || profile.handle,
      statusText: statusText.trim() || 'Available',
      avatarUrl: undefined,
    });
  };

  const handleCleanupStorage = async () => {
    setCleaning(true);
    setCleanupNotice(null);
    try {
      const result = await cleanupOrphanedMediaBlobs(referencedMediaRefs);
      const nextStats = await getMediaStorageStats();
      setStorageStats(nextStats);
      setCleanupNotice(
        result.removedCount > 0
          ? `Removed ${result.removedCount} unused ${result.removedCount === 1 ? 'item' : 'items'} (${formatFileSize(result.freedBytes)} freed).`
          : 'Storage is clean — no unused media blobs found.',
      );
    } finally {
      setCleaning(false);
    }
  };

  const handleCustomWallpaperChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setWallpaperBusy(true);
    try {
      const blob = await readImageAsOptimizedBlob(file, 1600);
      const url = await saveMediaBlob(blob);
      onChangeCustomWallpaper(url);
      const stats = await getMediaStorageStats();
      setStorageStats(stats);
    } finally {
      setWallpaperBusy(false);
    }
  };

  const handleSetPasscode = async () => {
    setPinError(null);
    setPinNotice(null);
    if (!isValidPin(pinDraft)) {
      setPinError('Enter a 4 to 6 digit numeric passcode.');
      return;
    }
    if (pinDraft !== pinConfirm) {
      setPinError('Passcodes do not match.');
      return;
    }
    const nextConfig = await createPasscodeConfig(pinDraft, pinAutoLock);
    onSavePasscode(nextConfig);
    setPinDraft('');
    setPinConfirm('');
    setPinNotice(passcodeConfig ? 'Passcode updated.' : 'Local passcode enabled.');
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBackupError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseFullBackupJson(text);
      if (result.ok === false) {
        setPendingBackup(null);
        setBackupError(result.error);
        return;
      }
      setPendingBackup(result.data);
    };
    reader.onerror = () => {
      setBackupError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const pendingMsgTotal = pendingBackup
    ? pendingBackup.conversations.reduce((acc, c) => acc + c.messages.length, 0)
    : 0;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-dialog-title"
      onClick={onClose}
    >
      <div className="modal-card settings-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="settings-dialog-title">Profile &amp; settings</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close settings">
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form className="settings-section" onSubmit={handleProfileSubmit}>
          <div className="settings-section-head">
            <h3>Your profile</h3>
            {profileSaved && <span className="contact-saved-note">Saved</span>}
          </div>
          <div className="settings-profile-avatar-row">
            <Avatar name={displayName || profile.displayName} avatarUrl={avatarUrl} large />
            <div className="settings-profile-avatar-copy">
              <strong>Profile photo</strong>
              <span>Stored locally in IndexedDB</span>
              <div className="avatar-upload-controls">
                <button
                  type="button"
                  className="contact-secondary-button avatar-upload-btn"
                  onClick={() => avatarFileInputRef.current?.click()}
                  disabled={avatarBusy}
                >
                  <Icon name="camera" size={13} />
                  <span>{avatarUrl ? 'Change photo' : 'Upload photo'}</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    className="contact-secondary-button avatar-upload-btn"
                    onClick={handleRemoveProfileAvatar}
                  >
                    Remove
                  </button>
                )}
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => { void handleProfileAvatarChange(event); }}
                  tabIndex={-1}
                />
              </div>
            </div>
          </div>
          <div className="modal-form-grid">
            <label className="modal-field">
              <span>Display name</span>
              <input
                type="text"
                maxLength={48}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="contact-nickname-input"
                required
              />
            </label>
            <label className="modal-field">
              <span>Handle</span>
              <input
                type="text"
                maxLength={32}
                value={handle}
                onChange={(event) => setHandle(event.target.value)}
                placeholder="@alexmorgan"
                className="contact-nickname-input"
              />
            </label>
            <label className="modal-field modal-field-full">
              <span>Status line</span>
              <input
                type="text"
                maxLength={48}
                value={statusText}
                onChange={(event) => setStatusText(event.target.value)}
                placeholder="Available"
                className="contact-nickname-input"
              />
            </label>
          </div>
          <div className="settings-inline-actions">
            <button type="submit" className="contact-primary-button" disabled={!displayName.trim()}>
              Save profile
            </button>
          </div>
        </form>

        <div className="settings-section">
          <h3>Preferences</h3>
          <div className="settings-row">
            <div>
              <strong>Appearance</strong>
              <span>Switch between light and dark themes</span>
            </div>
            <div className="settings-segmented" role="group" aria-label="Theme">
              <button
                type="button"
                className={`settings-seg-btn ${theme === 'light' ? 'settings-seg-btn-active' : ''}`}
                onClick={() => onChangeTheme('light')}
              >
                Light
              </button>
              <button
                type="button"
                className={`settings-seg-btn ${theme === 'dark' ? 'settings-seg-btn-active' : ''}`}
                onClick={() => onChangeTheme('dark')}
              >
                Dark
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>Message density</strong>
              <span>Adjust spacing between messages in threads</span>
            </div>
            <div className="settings-segmented" role="group" aria-label="Message density">
              <button
                type="button"
                className={`settings-seg-btn ${density === 'comfortable' ? 'settings-seg-btn-active' : ''}`}
                onClick={() => onChangeDensity('comfortable')}
              >
                Comfortable
              </button>
              <button
                type="button"
                className={`settings-seg-btn ${density === 'compact' ? 'settings-seg-btn-active' : ''}`}
                onClick={() => onChangeDensity('compact')}
              >
                Compact
              </button>
            </div>
          </div>

          <div className="settings-wallpaper-row">
            <span className="settings-sub-label">Accent color</span>
            <div className="settings-accent-grid">
              {ACCENT_PRESETS.map((preset) => {
                const active = accent === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`settings-wallpaper-chip ${active ? 'settings-wallpaper-chip-active' : ''}`}
                    onClick={() => onChangeAccent(preset.id)}
                    aria-pressed={active}
                  >
                    <span className="settings-accent-dot" style={{ backgroundColor: preset.swatch }} aria-hidden="true" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="settings-row">
            <div>
              <strong>Notification chime</strong>
              <span>Play a soft sound for incoming unmuted replies</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label="Toggle notification chime"
              className={`menu-switch ${soundEnabled ? 'menu-switch-on' : ''}`}
              onClick={onToggleSound}
            >
              <span className="menu-switch-thumb" aria-hidden="true" />
            </button>
          </div>

          <div className="settings-row">
            <div>
              <strong>Default read receipts</strong>
              <span>Used for conversations without a custom setting</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={defaultReadReceipts}
              aria-label="Toggle default read receipts"
              className={`menu-switch ${defaultReadReceipts ? 'menu-switch-on' : ''}`}
              onClick={onToggleDefaultReadReceipts}
            >
              <span className="menu-switch-thumb" aria-hidden="true" />
            </button>
          </div>

          <div className="settings-wallpaper-row">
            <span className="settings-sub-label">Default chat wallpaper</span>
            <div className="settings-wallpaper-grid">
              {CHAT_WALLPAPERS.map((preset) => {
                const active = defaultWallpaper === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`settings-wallpaper-chip ${active ? 'settings-wallpaper-chip-active' : ''}`}
                    onClick={() => onChangeDefaultWallpaper(preset.id)}
                  >
                    <span className="settings-swatch-dot" data-wallpaper={preset.id} aria-hidden="true" />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="avatar-upload-controls wallpaper-settings-upload">
              <button
                type="button"
                className="contact-secondary-button avatar-upload-btn"
                onClick={() => wallpaperInputRef.current?.click()}
                disabled={wallpaperBusy}
              >
                <Icon name="image" size={13} />
                <span>{customWallpaperUrl ? 'Change wallpaper photo' : 'Upload custom photo'}</span>
              </button>
              {customWallpaperUrl && (
                <button
                  type="button"
                  className="contact-secondary-button avatar-upload-btn"
                  onClick={() => onChangeCustomWallpaper(undefined)}
                >
                  Remove photo
                </button>
              )}
              <input
                ref={wallpaperInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => { void handleCustomWallpaperChange(event); }}
                tabIndex={-1}
              />
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h3>Privacy &amp; lock</h3>
          <div className="settings-row">
            <div>
              <strong>Hide message previews</strong>
              <span>Mask message text and drafts in the conversation list</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hidePreviews}
              aria-label="Toggle hide message previews"
              className={`menu-switch ${hidePreviews ? 'menu-switch-on' : ''}`}
              onClick={onToggleHidePreviews}
            >
              <span className="menu-switch-thumb" aria-hidden="true" />
            </button>
          </div>

          <div className="passcode-settings-card">
            <div className="settings-section-head">
              <strong>Local passcode lock</strong>
              {passcodeConfig && (
                <span className="passcode-active-pill">
                  <Icon name="lock" size={11} />
                  <span>Enabled</span>
                </span>
              )}
            </div>
            <p className="settings-helper">
              Protects this browser workspace with a 4–6 digit PIN stored as a salted hash.
            </p>
            <div className="modal-form-grid">
              <label className="modal-field">
                <span>{passcodeConfig ? 'New passcode (4–6 digits)' : 'Passcode (4–6 digits)'}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinDraft}
                  onChange={(event) => {
                    setPinDraft(event.target.value.replace(/\D/g, ''));
                    setPinError(null);
                  }}
                  placeholder="••••"
                  className="contact-nickname-input"
                />
              </label>
              <label className="modal-field">
                <span>Confirm passcode</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinConfirm}
                  onChange={(event) => {
                    setPinConfirm(event.target.value.replace(/\D/g, ''));
                    setPinError(null);
                  }}
                  placeholder="••••"
                  className="contact-nickname-input"
                />
              </label>
            </div>
            <div className="settings-wallpaper-row">
              <span className="settings-sub-label">Auto-lock after inactivity</span>
              <div className="settings-wallpaper-grid">
                {AUTO_LOCK_OPTIONS.map((opt) => {
                  const active = (passcodeConfig ? passcodeConfig.autoLockMinutes : pinAutoLock) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`settings-wallpaper-chip ${active ? 'settings-wallpaper-chip-active' : ''}`}
                      onClick={() => {
                        setPinAutoLock(opt.value);
                        if (passcodeConfig) {
                          onSavePasscode({ ...passcodeConfig, autoLockMinutes: opt.value });
                        }
                      }}
                    >
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {pinError && <p className="schedule-error" role="alert">{pinError}</p>}
            {pinNotice && <span className="contact-saved-note">{pinNotice}</span>}
            <div className="settings-backup-actions">
              <button
                type="button"
                className="contact-primary-button"
                onClick={() => { void handleSetPasscode(); }}
                disabled={!pinDraft || !pinConfirm}
              >
                {passcodeConfig ? 'Update passcode' : 'Enable passcode'}
              </button>
              {passcodeConfig && (
                <>
                  <button
                    type="button"
                    className="contact-secondary-button"
                    onClick={() => {
                      onClose();
                      onLockNow();
                    }}
                  >
                    <Icon name="lock" size={13} />
                    <span>Lock now</span>
                  </button>
                  <button
                    type="button"
                    className="contact-danger-button"
                    onClick={() => {
                      onSavePasscode(null);
                      setPinNotice('Passcode removed.');
                    }}
                  >
                    Remove passcode
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h3>Backup &amp; app</h3>
          <p className="settings-helper">
            Currently storing {conversationCount} conversations and {messageCount} messages locally in this browser.
          </p>
          <div className="storage-meter-card">
            <div className="storage-meter-head">
              <span className="storage-meter-title">
                <Icon name="database" size={14} />
                <span>IndexedDB media storage</span>
              </span>
              <span className="storage-meter-value tabular-nums">
                {storageStats
                  ? `${storageStats.count} ${storageStats.count === 1 ? 'item' : 'items'} · ${formatFileSize(storageStats.totalBytes)}`
                  : 'Calculating...'}
              </span>
            </div>
            <div className="storage-meter-bar" aria-hidden="true">
              <div
                className="storage-meter-fill"
                style={{
                  width: `${Math.min(100, Math.max(storageStats && storageStats.totalBytes > 0 ? 4 : 0, Math.round(((storageStats?.totalBytes ?? 0) / (50 * 1024 * 1024)) * 100)))}%`,
                }}
              />
            </div>
            <div className="storage-meter-foot">
              <span className="storage-meter-hint">
                {cleanupNotice ?? 'Referenced photos, files, voice notes, and avatars are kept automatically.'}
              </span>
              <button
                type="button"
                className="contact-secondary-button storage-cleanup-btn"
                onClick={() => { void handleCleanupStorage(); }}
                disabled={cleaning}
              >
                {cleaning ? 'Cleaning...' : 'Clean up unused'}
              </button>
            </div>
          </div>
          <div className="settings-backup-actions">
            <PWAInstallButton />
            <button type="button" className="contact-secondary-button" onClick={onExportBackup}>
              Export full backup (.json)
            </button>
            <button
              type="button"
              className="contact-secondary-button"
              onClick={() => fileInputRef.current?.click()}
            >
              Restore from file
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleFileChange}
            />
          </div>
          {backupError && <p className="schedule-error" role="alert">{backupError}</p>}
          {pendingBackup && (
            <div className="settings-restore-confirm">
              <p>
                Ready to import <strong>{pendingBackup.conversations.length}</strong> conversations ({pendingMsgTotal} messages) from backup.
              </p>
              <div className="settings-backup-actions">
                <button
                  type="button"
                  className="contact-secondary-button"
                  onClick={() => {
                    onRestoreBackup(pendingBackup, 'merge');
                    setPendingBackup(null);
                  }}
                >
                  Merge missing chats
                </button>
                <button
                  type="button"
                  className="contact-danger-button modal-danger-solid"
                  onClick={() => {
                    onRestoreBackup(pendingBackup, 'replace');
                    setPendingBackup(null);
                  }}
                >
                  Replace all data
                </button>
                <button type="button" className="contact-secondary-button" onClick={() => setPendingBackup(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="settings-section">
          <h3>Keyboard shortcuts</h3>
          <div className="shortcuts-grid">
            <div className="shortcut-item"><span>Quick switcher</span><kbd className="switcher-kbd">⌘ / Ctrl + K</kbd></div>
            <div className="shortcut-item"><span>Global search</span><kbd className="switcher-kbd">⌘ / Ctrl + Shift + F</kbd></div>
            <div className="shortcut-item"><span>Search in chat</span><kbd className="switcher-kbd">⌘ / Ctrl + F</kbd></div>
            <div className="shortcut-item"><span>Jump between chats</span><kbd className="switcher-kbd">Alt + ↑ / ↓</kbd></div>
            <div className="shortcut-item"><span>Lock app</span><kbd className="switcher-kbd">⌘ / Ctrl + Shift + L</kbd></div>
            <div className="shortcut-item"><span>Edit last message</span><kbd className="switcher-kbd">↑ in empty box</kbd></div>
            <div className="shortcut-item"><span>Templates</span><kbd className="switcher-kbd">/ in empty box</kbd></div>
            <div className="shortcut-item"><span>New line</span><kbd className="switcher-kbd">Shift + ↵</kbd></div>
          </div>
        </div>
      </div>
    </div>
  );
}
