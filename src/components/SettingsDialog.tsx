import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ACCENT_PRESETS, AccentColor, MessageDensity } from '../data/accents';
import { CHAT_WALLPAPERS, ChatWallpaperId } from '../data/wallpapers';
import { UserProfile } from '../types/messages';
import { FullBackupPayload, parseFullBackupJson } from '../utils/exportConversation';
import { PWAInstallButton } from './PWAInstallBanner';

interface SettingsDialogProps {
  isOpen: boolean;
  profile: UserProfile;
  theme: 'light' | 'dark';
  accent: AccentColor;
  density: MessageDensity;
  soundEnabled: boolean;
  defaultWallpaper: ChatWallpaperId;
  defaultReadReceipts: boolean;
  conversationCount: number;
  messageCount: number;
  onClose: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onChangeTheme: (theme: 'light' | 'dark') => void;
  onChangeAccent: (accent: AccentColor) => void;
  onChangeDensity: (density: MessageDensity) => void;
  onToggleSound: () => void;
  onChangeDefaultWallpaper: (wallpaper: ChatWallpaperId) => void;
  onToggleDefaultReadReceipts: () => void;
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
  defaultReadReceipts,
  conversationCount,
  messageCount,
  onClose,
  onSaveProfile,
  onChangeTheme,
  onChangeAccent,
  onChangeDensity,
  onToggleSound,
  onChangeDefaultWallpaper,
  onToggleDefaultReadReceipts,
  onExportBackup,
  onRestoreBackup,
}: SettingsDialogProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [statusText, setStatusText] = useState(profile.statusText);
  const [profileSaved, setProfileSaved] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<FullBackupPayload | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(profile.displayName);
    setHandle(profile.handle);
    setStatusText(profile.statusText);
    setProfileSaved(false);
    setBackupError(null);
    setPendingBackup(null);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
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
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 1800);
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
          </div>
        </div>

        <div className="settings-section">
          <h3>Backup &amp; app</h3>
          <p className="settings-helper">
            Currently storing {conversationCount} conversations and {messageCount} messages locally in this browser.
          </p>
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
            <div className="shortcut-item"><span>Search in chat</span><kbd className="switcher-kbd">⌘ / Ctrl + F</kbd></div>
            <div className="shortcut-item"><span>Edit last message</span><kbd className="switcher-kbd">↑ in empty box</kbd></div>
            <div className="shortcut-item"><span>New line</span><kbd className="switcher-kbd">Shift + ↵</kbd></div>
          </div>
        </div>
      </div>
    </div>
  );
}
