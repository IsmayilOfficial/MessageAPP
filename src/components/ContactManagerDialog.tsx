import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ChatFolder, Conversation } from '../types/messages';
import { getContactProfile } from '../utils/contacts';
import { readImageAsOptimizedBlob, saveMediaBlob } from '../utils/mediaStore';
import { Avatar, Icon } from './Icon';

type ContactDirectoryFilter = 'all' | 'active' | 'blocked';

interface ContactManagerDialogProps {
  isOpen: boolean;
  conversations: Conversation[];
  folders: ChatFolder[];
  selectedContactId: string | null;
  onSelectContact: (id: string) => void;
  onClose: () => void;
  onUpdateNickname: (id: string, nickname: string) => void;
  onUpdatePrivateNotes: (id: string, notes: string) => void;
  onUpdateAvatar: (id: string, avatarUrl?: string) => void;
  onToggleFolder: (conversationId: string, folderId: string) => void;
  onToggleBlock: (id: string) => void;
  onOpenChat: (id: string) => void;
  onCreateContact: () => void;
}

function DialogIcon({
  name,
  size = 16,
}: {
  name: 'search' | 'close' | 'ban' | 'check' | 'message' | 'plus' | 'edit' | 'fileText';
  size?: number;
}) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    close: <path d="M18 6 6 18M6 6l12 12" />,
    ban: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m6.2 6.2 11.6 11.6" />
      </>
    ),
    check: <path d="M5 12.5 9.5 17 19 7.5" />,
    message: (
      <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </>
    ),
    fileText: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6" />
        <path d="M16 13H8M16 17H8M10 9H8" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export function ContactManagerDialog({
  isOpen,
  conversations,
  folders,
  selectedContactId,
  onSelectContact,
  onClose,
  onUpdateNickname,
  onUpdatePrivateNotes,
  onUpdateAvatar,
  onToggleFolder,
  onToggleBlock,
  onOpenChat,
  onCreateContact,
}: ContactManagerDialogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ContactDirectoryFilter>('all');
  const [notesOnly, setNotesOnly] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedNotice, setNotesSavedNotice] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const savedTimerRef = useRef<number | null>(null);
  const notesTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSavedNotice(null);
    setNotesSavedNotice(null);
    const frame = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      if (notesTimerRef.current !== null) {
        window.clearTimeout(notesTimerRef.current);
      }
    };
  }, []);

  const blockedCount = useMemo(
    () => conversations.filter((c) => Boolean(c.blocked)).length,
    [conversations],
  );

  const notesCount = useMemo(
    () => conversations.filter((c) => Boolean((c.privateNotes ?? '').trim())).length,
    [conversations],
  );

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conversation) => {
      if (statusFilter === 'blocked' && !conversation.blocked) return false;
      if (statusFilter === 'active' && conversation.blocked) return false;
      if (notesOnly && !(conversation.privateNotes ?? '').trim()) return false;
      if (!q) return true;
      const profile = getContactProfile(conversation);
      return (
        profile.displayName.toLowerCase().includes(q) ||
        profile.originalName.toLowerCase().includes(q) ||
        profile.handle.toLowerCase().includes(q) ||
        profile.email.toLowerCase().includes(q) ||
        profile.location.toLowerCase().includes(q) ||
        profile.bio.toLowerCase().includes(q) ||
        (conversation.privateNotes ?? '').toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, statusFilter, notesOnly]);

  const activeContact = useMemo(() => {
    if (selectedContactId) {
      const matchedInFiltered = filteredContacts.find((c) => c.id === selectedContactId);
      if (matchedInFiltered) return matchedInFiltered;
      const matchedInAll = conversations.find((c) => c.id === selectedContactId);
      if (matchedInAll && !searchQuery.trim() && statusFilter === 'all' && !notesOnly) return matchedInAll;
    }
    return filteredContacts[0] ?? null;
  }, [selectedContactId, filteredContacts, conversations, searchQuery, statusFilter, notesOnly]);

  useEffect(() => {
    setNicknameDraft(activeContact?.nickname ?? '');
    setSavedNotice(null);
    setNotesDraft(activeContact?.privateNotes ?? '');
    setNotesSavedNotice(null);
  }, [activeContact?.id, activeContact?.nickname, activeContact?.privateNotes]);

  if (!isOpen) return null;

  const activeProfile = activeContact ? getContactProfile(activeContact) : null;
  const trimmedDraft = nicknameDraft.trim();
  const currentNickname = (activeContact?.nickname ?? '').trim();
  const nicknameChanged = trimmedDraft !== currentNickname;
  const trimmedNotes = notesDraft.trim();
  const currentNotes = (activeContact?.privateNotes ?? '').trim();
  const notesChanged = trimmedNotes !== currentNotes;

  const showSavedFeedback = (text: string) => {
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    setSavedNotice(text);
    savedTimerRef.current = window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const showNotesFeedback = (text: string) => {
    if (notesTimerRef.current !== null) window.clearTimeout(notesTimerRef.current);
    setNotesSavedNotice(text);
    notesTimerRef.current = window.setTimeout(() => setNotesSavedNotice(null), 2200);
  };

  const handleSaveNickname = (event: FormEvent) => {
    event.preventDefault();
    if (!activeContact || !nicknameChanged) return;
    onUpdateNickname(activeContact.id, trimmedDraft);
    showSavedFeedback(trimmedDraft ? 'Nickname saved' : 'Nickname cleared');
  };

  const handleResetNickname = () => {
    if (!activeContact) return;
    setNicknameDraft('');
    onUpdateNickname(activeContact.id, '');
    showSavedFeedback('Reset to original name');
  };

  const handleSaveNotes = (event: FormEvent) => {
    event.preventDefault();
    if (!activeContact || !notesChanged) return;
    onUpdatePrivateNotes(activeContact.id, trimmedNotes);
    showNotesFeedback(trimmedNotes ? 'Notes saved' : 'Notes cleared');
  };

  const handleClearNotes = () => {
    if (!activeContact) return;
    setNotesDraft('');
    if (currentNotes) {
      onUpdatePrivateNotes(activeContact.id, '');
      showNotesFeedback('Notes cleared');
    }
  };

  const handleAvatarFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/') || !activeContact) return;
    setAvatarBusy(true);
    try {
      const blob = await readImageAsOptimizedBlob(file, 320);
      const url = await saveMediaBlob(blob);
      onUpdateAvatar(activeContact.id, url);
      showSavedFeedback('Avatar updated');
    } catch {
      showSavedFeedback('Could not update photo');
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <div
      className="contact-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-dialog-title"
      onClick={onClose}
    >
      <div className="contact-dialog" onClick={(event) => event.stopPropagation()}>
        <header className="contact-dialog-header">
          <div className="contact-dialog-title-wrap">
            <h2 id="contact-dialog-title">Contacts</h2>
            <p className="contact-dialog-summary">
              <span>{conversations.length} {conversations.length === 1 ? 'contact' : 'contacts'}</span>
              {blockedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{blockedCount} blocked</span>
                </>
              )}
              {notesCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{notesCount} with notes</span>
                </>
              )}
            </p>
          </div>
          <div className="contact-dialog-header-actions">
            <button
              type="button"
              className="contact-dialog-new-btn"
              onClick={onCreateContact}
            >
              <DialogIcon name="plus" size={15} />
              <span>Add contact</span>
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label="Close contacts dialog"
              title="Close"
            >
              <DialogIcon name="close" size={18} />
            </button>
          </div>
        </header>

        <div className="contact-dialog-body">
          <aside className="contact-directory-pane">
            <label className="search-box contact-search-box">
              <DialogIcon name="search" size={16} />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search name, nickname, handle..."
                aria-label="Search contacts"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="clear-search"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear contact search"
                >
                  ×
                </button>
              )}
            </label>

            <div className="contact-filter-bar" role="tablist" aria-label="Filter contacts">
              {([
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'blocked', label: 'Blocked' },
              ] as const).map((tab) => {
                const selected = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`conversation-filter-tab ${selected ? 'conversation-filter-tab-active' : ''}`}
                    onClick={() => setStatusFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="contact-quick-filters" role="group" aria-label="Quick filters">
              <button
                type="button"
                className={`contact-quick-toggle ${statusFilter === 'blocked' ? 'contact-quick-toggle-active' : ''}`}
                aria-pressed={statusFilter === 'blocked'}
                onClick={() => setStatusFilter((prev) => (prev === 'blocked' ? 'all' : 'blocked'))}
              >
                <DialogIcon name="ban" size={13} />
                <span>Blocked only</span>
                {blockedCount > 0 && <span className="tabular-nums">({blockedCount})</span>}
              </button>
              <button
                type="button"
                className={`contact-quick-toggle ${notesOnly ? 'contact-quick-toggle-active' : ''}`}
                aria-pressed={notesOnly}
                onClick={() => setNotesOnly((prev) => !prev)}
              >
                <DialogIcon name="fileText" size={13} />
                <span>With notes</span>
                {notesCount > 0 && <span className="tabular-nums">({notesCount})</span>}
              </button>
            </div>

            <div className="contact-directory-list" role="listbox" aria-label="Contacts directory">
              {filteredContacts.length > 0 ? (
                filteredContacts.map((conversation) => {
                  const profile = getContactProfile(conversation);
                  const selected = activeContact?.id === conversation.id;
                  const hasNotes = Boolean((conversation.privateNotes ?? '').trim());
                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`contact-row ${selected ? 'contact-row-active' : ''}`}
                      onClick={() => onSelectContact(conversation.id)}
                    >
                      <Avatar
                        name={profile.displayName}
                        avatarUrl={conversation.avatarUrl}
                        className={conversation.blocked ? 'avatar-blocked' : ''}
                      />
                      <span className="contact-row-copy">
                        <span className="contact-row-top">
                          <strong>{profile.displayName}</strong>
                          <span className="contact-row-count">
                            {conversation.messages.length}
                          </span>
                        </span>
                        <span className="contact-row-meta">
                          <span>{profile.handle}</span>
                          {profile.hasNickname && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{profile.originalName}</span>
                            </>
                          )}
                          {hasNotes && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="contact-notes-indicator">Note</span>
                            </>
                          )}
                          {conversation.blocked && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="contact-blocked-text">Blocked</span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="contact-directory-empty">
                  <p>
                    {conversations.length === 0
                      ? 'No contacts yet.'
                      : 'No contacts match your search or filter.'}
                  </p>
                  {(searchQuery || statusFilter !== 'all' || notesOnly) && (
                    <button
                      type="button"
                      className="contact-secondary-button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                        setNotesOnly(false);
                      }}
                    >
                      Reset filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </aside>

          <section className="contact-detail-pane" aria-label="Contact details">
            {activeContact && activeProfile ? (
              <div className="contact-detail-scroll">
                <div className="contact-detail-hero">
                  <div className="avatar-upload-stack">
                    <Avatar
                      name={activeProfile.displayName}
                      avatarUrl={activeContact.avatarUrl}
                      large
                      className={activeContact.blocked ? 'avatar-blocked' : ''}
                    />
                    <div className="avatar-upload-controls">
                      <button
                        type="button"
                        className="avatar-mini-btn"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={avatarBusy}
                        aria-label="Upload contact photo"
                        title="Upload custom photo"
                      >
                        <Icon name="camera" size={12} />
                        <span>{activeContact.avatarUrl ? 'Change' : 'Photo'}</span>
                      </button>
                      {activeContact.avatarUrl && (
                        <button
                          type="button"
                          className="avatar-mini-btn avatar-mini-btn-muted"
                          onClick={() => onUpdateAvatar(activeContact.id, undefined)}
                          aria-label="Remove contact photo"
                          title="Remove photo"
                        >
                          Remove
                        </button>
                      )}
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(event) => { void handleAvatarFileChange(event); }}
                        tabIndex={-1}
                      />
                    </div>
                  </div>
                  <div className="contact-detail-identity">
                    <h3>{activeProfile.displayName}</h3>
                    <p className="contact-detail-subtitle">
                      <span>{activeProfile.handle}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeProfile.location}</span>
                      <span aria-hidden="true">·</span>
                      <span className={activeContact.blocked ? 'contact-blocked-text' : undefined}>
                        {activeContact.blocked ? 'Blocked' : 'Active'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="contact-primary-button"
                    onClick={() => onOpenChat(activeContact.id)}
                  >
                    <DialogIcon name="message" size={15} />
                    <span>Open chat</span>
                  </button>
                </div>

                <div className="contact-detail-section">
                  <div className="contact-section-header">
                    <label htmlFor="contact-nickname-input">Nickname</label>
                    {savedNotice && <span className="contact-saved-note" role="status">{savedNotice}</span>}
                  </div>
                  <form className="contact-nickname-form" onSubmit={handleSaveNickname}>
                    <input
                      id="contact-nickname-input"
                      type="text"
                      maxLength={48}
                      value={nicknameDraft}
                      onChange={(event) => setNicknameDraft(event.target.value)}
                      placeholder={`Set a nickname for ${activeProfile.originalName}`}
                      className="contact-nickname-input"
                    />
                    <button
                      type="submit"
                      className="contact-primary-button"
                      disabled={!nicknameChanged}
                    >
                      <DialogIcon name="check" size={14} />
                      <span>Save</span>
                    </button>
                    {(activeProfile.hasNickname || nicknameDraft.trim().length > 0) && (
                      <button
                        type="button"
                        className="contact-secondary-button"
                        onClick={handleResetNickname}
                      >
                        Clear
                      </button>
                    )}
                  </form>
                  <p className="contact-section-hint">
                    Displayed across your conversation list and chat header instead of {activeProfile.originalName}.
                  </p>
                </div>

                {folders.length > 0 && (
                  <div className="contact-detail-section">
                    <div className="contact-section-header">
                      <span>Folders</span>
                    </div>
                    <div className="contact-folder-chips">
                      {folders.map((folder) => {
                        const active = (activeContact.folderIds ?? []).includes(folder.id);
                        return (
                          <button
                            key={folder.id}
                            type="button"
                            className={`folder-chip ${active ? 'folder-chip-active' : ''}`}
                            aria-pressed={active}
                            onClick={() => onToggleFolder(activeContact.id, folder.id)}
                          >
                            <span className="folder-dot" style={{ backgroundColor: folder.color }} aria-hidden="true" />
                            <span>{folder.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="contact-detail-section">
                  <h4>Contact details</h4>
                  <dl className="contact-detail-grid">
                    <div className="contact-detail-field">
                      <dt>Full name</dt>
                      <dd>{activeProfile.originalName}</dd>
                    </div>
                    <div className="contact-detail-field">
                      <dt>Handle</dt>
                      <dd>{activeProfile.handle}</dd>
                    </div>
                    <div className="contact-detail-field">
                      <dt>Email</dt>
                      <dd>{activeProfile.email}</dd>
                    </div>
                    <div className="contact-detail-field">
                      <dt>Phone</dt>
                      <dd className="tabular-nums">{activeProfile.phone}</dd>
                    </div>
                    <div className="contact-detail-field">
                      <dt>Location</dt>
                      <dd>{activeProfile.location}</dd>
                    </div>
                    <div className="contact-detail-field">
                      <dt>History</dt>
                      <dd className="tabular-nums">
                        {activeContact.messages.length} {activeContact.messages.length === 1 ? 'message' : 'messages'}
                        {activeContact.pinned ? ' · Pinned' : ''}
                        {activeContact.archived ? ' · Archived' : ''}
                      </dd>
                    </div>
                    <div className="contact-detail-field contact-detail-field-full">
                      <dt>About</dt>
                      <dd>{activeProfile.bio}</dd>
                    </div>
                  </dl>
                </div>

                <div className="contact-detail-section">
                  <div className="contact-section-header">
                    <label htmlFor="contact-private-notes">Private notes</label>
                    {notesSavedNotice && (
                      <span className="contact-saved-note" role="status">{notesSavedNotice}</span>
                    )}
                  </div>
                  <form className="contact-notes-form" onSubmit={handleSaveNotes}>
                    <textarea
                      id="contact-private-notes"
                      rows={3}
                      maxLength={500}
                      value={notesDraft}
                      onChange={(event) => setNotesDraft(event.target.value)}
                      placeholder={`Write private reminders or notes about ${activeProfile.displayName}...`}
                      className="contact-notes-textarea"
                    />
                    <div className="contact-notes-footer">
                      <span className="contact-notes-meta tabular-nums">
                        Only visible to you · {notesDraft.length}/500
                      </span>
                      <div className="contact-notes-actions">
                        {(currentNotes.length > 0 || notesDraft.trim().length > 0) && (
                          <button
                            type="button"
                            className="contact-secondary-button"
                            onClick={handleClearNotes}
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="submit"
                          className="contact-primary-button"
                          disabled={!notesChanged}
                        >
                          <DialogIcon name="check" size={14} />
                          <span>Save note</span>
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                <div className="contact-detail-section contact-moderation-section">
                  <div className="contact-moderation-copy">
                    <h4>{activeContact.blocked ? 'User is blocked' : 'Block user'}</h4>
                    <p>
                      {activeContact.blocked
                        ? `Messages with ${activeProfile.displayName} are paused. Unblock to send and receive messages again.`
                        : `Prevent ${activeProfile.displayName} from sending simulated replies and disable messaging in this thread.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={activeContact.blocked ? 'contact-secondary-button' : 'contact-danger-button'}
                    onClick={() => onToggleBlock(activeContact.id)}
                  >
                    <DialogIcon name={activeContact.blocked ? 'check' : 'ban'} size={15} />
                    <span>{activeContact.blocked ? 'Unblock user' : 'Block user'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="contact-detail-empty">
                <div className="empty-icon">
                  <DialogIcon name="edit" size={22} />
                </div>
                <strong>Select a contact</strong>
                <span>Choose someone from the directory to view details, set a nickname, or manage blocking.</span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
