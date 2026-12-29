import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ChatFolder, Conversation, GroupMember } from '../types/messages';
import { getContactProfile } from '../utils/contacts';
import { readImageAsOptimizedBlob, saveMediaBlob } from '../utils/mediaStore';
import { Avatar, Icon } from './Icon';

interface GroupChatDialogProps {
  mode: 'create' | 'manage' | null;
  groupConversation?: Conversation | null;
  conversations: Conversation[];
  folders: ChatFolder[];
  selfSenderId: string;
  selfDisplayName: string;
  onClose: () => void;
  onCreateGroup: (name: string, members: GroupMember[], avatarUrl?: string, folderIds?: string[]) => void;
  onUpdateGroup: (
    conversationId: string,
    name: string,
    members: GroupMember[],
    avatarUrl?: string,
    folderIds?: string[],
  ) => void;
}

export function GroupChatDialog({
  mode,
  groupConversation,
  conversations,
  folders,
  selfSenderId,
  selfDisplayName,
  onClose,
  onCreateGroup,
  onUpdateGroup,
}: GroupChatDialogProps) {
  const [groupName, setGroupName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [folderIds, setFolderIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customMemberName, setCustomMemberName] = useState('');
  const [extraMembers, setExtraMembers] = useState<GroupMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);

  const directContacts = conversations.filter((c) => !c.isGroup && !c.blocked);

  useEffect(() => {
    if (!mode) return;
    setError(null);
    setCustomMemberName('');
    if (mode === 'manage' && groupConversation) {
      setGroupName(groupConversation.contactName);
      setAvatarUrl(groupConversation.avatarUrl);
      setFolderIds(groupConversation.folderIds ?? []);
      const existing = groupConversation.members ?? [];
      const nonSelf = existing.filter((m) => m.senderId !== selfSenderId);
      const knownIds = new Set(directContacts.map((c) => `contact-${c.id}`));
      setSelectedIds(nonSelf.filter((m) => knownIds.has(m.senderId)).map((m) => m.senderId));
      setExtraMembers(nonSelf.filter((m) => !knownIds.has(m.senderId)));
    } else {
      setGroupName('');
      setAvatarUrl(undefined);
      setFolderIds([]);
      setSelectedIds([]);
      setExtraMembers([]);
    }
    const frame = window.requestAnimationFrame(() => nameRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [mode, groupConversation?.id]);

  if (!mode) return null;

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setAvatarBusy(true);
    try {
      const blob = await readImageAsOptimizedBlob(file, 320);
      const url = await saveMediaBlob(blob);
      setAvatarUrl(url);
    } finally {
      setAvatarBusy(false);
    }
  };

  const toggleFolder = (folderId: string) => {
    setFolderIds((prev) =>
      prev.includes(folderId) ? prev.filter((id) => id !== folderId) : [...prev, folderId],
    );
  };

  const toggleMember = (senderId: string) => {
    setSelectedIds((prev) =>
      prev.includes(senderId) ? prev.filter((id) => id !== senderId) : [...prev, senderId],
    );
    setError(null);
  };

  const addCustomMember = () => {
    const clean = customMemberName.trim();
    if (!clean) return;
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newMember: GroupMember = {
      senderId: `member-${slug}-${Date.now().toString(36).slice(-3)}`,
      displayName: clean,
      role: 'member',
    };
    setExtraMembers((prev) => [...prev, newMember]);
    setCustomMemberName('');
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = groupName.trim();
    if (!cleanName) {
      setError('Enter a group name.');
      return;
    }
    const pickedMembers: GroupMember[] = selectedIds
      .map((sid): GroupMember | null => {
        const contact = directContacts.find((c) => `contact-${c.id}` === sid);
        if (!contact) return null;
        return {
          senderId: sid,
          displayName: getContactProfile(contact).displayName,
          role: 'member',
        };
      })
      .filter((m): m is GroupMember => m !== null);

    const allMembers: GroupMember[] = [
      { senderId: selfSenderId, displayName: selfDisplayName, role: 'admin' },
      ...pickedMembers,
      ...extraMembers,
    ];

    if (allMembers.length < 3) {
      setError('Add at least two other people to create a group.');
      return;
    }

    const cleanFolders = folderIds.length > 0 ? folderIds : undefined;
    if (mode === 'manage' && groupConversation) {
      onUpdateGroup(groupConversation.id, cleanName, allMembers, avatarUrl, cleanFolders);
    } else {
      onCreateGroup(cleanName, allMembers, avatarUrl, cleanFolders);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-dialog-title"
      onClick={onClose}
    >
      <form className="modal-card" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="group-dialog-title">{mode === 'manage' ? 'Group details & members' : 'New group chat'}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close group dialog">
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="settings-profile-avatar-row">
          <Avatar name={groupName.trim() || 'Group'} avatarUrl={avatarUrl} large />
          <div className="settings-profile-avatar-copy">
            <strong>Group photo</strong>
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
                  onClick={() => setAvatarUrl(undefined)}
                >
                  Remove
                </button>
              )}
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => { void handleAvatarChange(event); }}
                tabIndex={-1}
              />
            </div>
          </div>
        </div>

        <label className="modal-field">
          <span>Group name</span>
          <input
            ref={nameRef}
            type="text"
            maxLength={50}
            value={groupName}
            onChange={(event) => {
              setGroupName(event.target.value);
              setError(null);
            }}
            placeholder="e.g. Design Sync"
            className="contact-nickname-input"
          />
        </label>

        {folders.length > 0 && (
          <div className="group-folders-section">
            <span className="poll-creator-label">Folders</span>
            <div className="contact-folder-chips">
              {folders.map((folder) => {
                const active = folderIds.includes(folder.id);
                return (
                  <button
                    key={folder.id}
                    type="button"
                    className={`folder-chip ${active ? 'folder-chip-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleFolder(folder.id)}
                  >
                    <span className="folder-dot" style={{ backgroundColor: folder.color }} aria-hidden="true" />
                    <span>{folder.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="group-members-section">
          <span className="poll-creator-label">Select members from contacts</span>
          <div className="group-member-list">
            {directContacts.map((contact) => {
              const profile = getContactProfile(contact);
              const sid = `contact-${contact.id}`;
              const checked = selectedIds.includes(sid);
              return (
                <button
                  key={contact.id}
                  type="button"
                  className={`group-member-row ${checked ? 'group-member-row-selected' : ''}`}
                  aria-pressed={checked}
                  onClick={() => toggleMember(sid)}
                >
                  <Avatar name={profile.displayName} avatarUrl={contact.avatarUrl} className="switcher-avatar" />
                  <span className="group-member-copy">
                    <strong>{profile.displayName}</strong>
                    <span>{profile.handle}</span>
                  </span>
                  <span className={`poll-check ${checked ? 'poll-check-selected' : ''}`} aria-hidden="true">
                    {checked && (
                      <svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5 9.5 17 19 7.5" />
                      </svg>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="group-add-custom">
          <span className="poll-creator-label">Add someone by name</span>
          <div className="poll-creator-row">
            <input
              type="text"
              maxLength={40}
              value={customMemberName}
              onChange={(event) => setCustomMemberName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addCustomMember();
                }
              }}
              placeholder="e.g. Jordan Patel"
              className="contact-nickname-input"
            />
            <button type="button" className="contact-secondary-button" onClick={addCustomMember}>
              Add
            </button>
          </div>
          {extraMembers.length > 0 && (
            <div className="group-extra-list">
              {extraMembers.map((member) => (
                <span key={member.senderId} className="group-extra-chip">
                  <span>{member.displayName}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${member.displayName}`}
                    onClick={() => setExtraMembers((prev) => prev.filter((m) => m.senderId !== member.senderId))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && <p className="schedule-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="contact-secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="contact-primary-button">
            {mode === 'manage' ? 'Save group' : 'Create group'}
          </button>
        </div>
      </form>
    </div>
  );
}
