import { FormEvent, useEffect, useRef, useState } from 'react';
import { Conversation, GroupMember } from '../types/messages';
import { getContactProfile, getInitials } from '../utils/contacts';

interface GroupChatDialogProps {
  mode: 'create' | 'manage' | null;
  groupConversation?: Conversation | null;
  conversations: Conversation[];
  selfSenderId: string;
  selfDisplayName: string;
  onClose: () => void;
  onCreateGroup: (name: string, members: GroupMember[]) => void;
  onUpdateGroup: (conversationId: string, name: string, members: GroupMember[]) => void;
}

export function GroupChatDialog({
  mode,
  groupConversation,
  conversations,
  selfSenderId,
  selfDisplayName,
  onClose,
  onCreateGroup,
  onUpdateGroup,
}: GroupChatDialogProps) {
  const [groupName, setGroupName] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customMemberName, setCustomMemberName] = useState('');
  const [extraMembers, setExtraMembers] = useState<GroupMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const directContacts = conversations.filter((c) => !c.isGroup && !c.blocked);

  useEffect(() => {
    if (!mode) return;
    setError(null);
    setCustomMemberName('');
    if (mode === 'manage' && groupConversation) {
      setGroupName(groupConversation.contactName);
      const existing = groupConversation.members ?? [];
      const nonSelf = existing.filter((m) => m.senderId !== selfSenderId);
      const knownIds = new Set(directContacts.map((c) => `contact-${c.id}`));
      setSelectedIds(nonSelf.filter((m) => knownIds.has(m.senderId)).map((m) => m.senderId));
      setExtraMembers(nonSelf.filter((m) => !knownIds.has(m.senderId)));
    } else {
      setGroupName('');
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

    if (mode === 'manage' && groupConversation) {
      onUpdateGroup(groupConversation.id, cleanName, allMembers);
    } else {
      onCreateGroup(cleanName, allMembers);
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
                  <span className="avatar switcher-avatar" aria-hidden="true">{getInitials(profile.displayName) || '?'}</span>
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
