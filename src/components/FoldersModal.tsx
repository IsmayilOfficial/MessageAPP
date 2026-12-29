import { FormEvent, useEffect, useState } from 'react';
import { FOLDER_COLORS } from '../data/productivity';
import { ChatFolder, Conversation } from '../types/messages';
import { getContactDisplayName } from '../utils/contacts';
import { Avatar, Icon } from './Icon';

interface FoldersModalProps {
  isOpen: boolean;
  folders: ChatFolder[];
  conversations: Conversation[];
  onClose: () => void;
  onCreateFolder: (name: string, color: string) => void;
  onUpdateFolder: (id: string, name: string, color: string) => void;
  onDeleteFolder: (id: string) => void;
  onToggleConversationFolder: (conversationId: string, folderId: string) => void;
}

export function FoldersModal({
  isOpen,
  folders,
  conversations,
  onClose,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onToggleConversationFolder,
}: FoldersModalProps) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(FOLDER_COLORS[0]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(folders[0]?.id ?? null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(FOLDER_COLORS[0]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const target = folders.find((f) => f.id === selectedFolderId) ?? folders[0] ?? null;
    if (target && target.id !== selectedFolderId) {
      setSelectedFolderId(target.id);
    }
    setEditName(target?.name ?? '');
    setEditColor(target?.color ?? FOLDER_COLORS[0]);
  }, [isOpen, folders, selectedFolderId]);

  if (!isOpen) return null;

  const selectedFolder = folders.find((f) => f.id === selectedFolderId) ?? folders[0] ?? null;

  const handleCreate = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    onCreateFolder(cleaned, newColor);
    setNewName('');
  };

  const handleSaveSelected = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFolder) return;
    const cleaned = editName.trim();
    if (!cleaned) return;
    onUpdateFolder(selectedFolder.id, cleaned, editColor);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folders-modal-title"
      onClick={onClose}
    >
      <div className="modal-card folders-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="folders-modal-title">Chat folders</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close folders manager">
            <Icon name="close" size={18} />
          </button>
        </div>

        <form className="folders-create-form" onSubmit={handleCreate}>
          <input
            type="text"
            maxLength={24}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="New folder name (e.g. Clients)"
            className="contact-nickname-input"
            aria-label="New folder name"
          />
          <div className="folder-swatch-picker" role="group" aria-label="Folder color">
            {FOLDER_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`folder-color-swatch ${newColor === color ? 'folder-color-swatch-active' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => setNewColor(color)}
                aria-label={`Select color ${color}`}
                aria-pressed={newColor === color}
              />
            ))}
          </div>
          <button type="submit" className="contact-primary-button" disabled={!newName.trim()}>
            <Icon name="plus" size={14} />
            <span>Add</span>
          </button>
        </form>

        <div className="folders-layout">
          <div className="folders-list" role="listbox" aria-label="Existing folders">
            {folders.length === 0 ? (
              <p className="folders-empty">No folders yet. Create one above to organize your chats.</p>
            ) : (
              folders.map((folder) => {
                const memberCount = conversations.filter((c) => (c.folderIds ?? []).includes(folder.id)).length;
                const active = selectedFolder?.id === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`folders-list-item ${active ? 'folders-list-item-active' : ''}`}
                    onClick={() => {
                      setSelectedFolderId(folder.id);
                      setEditName(folder.name);
                      setEditColor(folder.color);
                    }}
                  >
                    <span className="folder-dot" style={{ backgroundColor: folder.color }} aria-hidden="true" />
                    <span className="folders-list-name">{folder.name}</span>
                    <span className="folders-list-count tabular-nums">{memberCount}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="folders-detail">
            {selectedFolder ? (
              <>
                <form className="folders-edit-form" onSubmit={handleSaveSelected}>
                  <input
                    type="text"
                    maxLength={24}
                    value={editName}
                    onChange={(event) => setEditName(event.target.value)}
                    aria-label="Folder name"
                    className="contact-nickname-input"
                  />
                  <div className="folder-swatch-picker" role="group" aria-label="Edit folder color">
                    {FOLDER_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`folder-color-swatch ${editColor === color ? 'folder-color-swatch-active' : ''}`}
                        style={{ backgroundColor: color }}
                        onClick={() => setEditColor(color)}
                        aria-label={`Change color to ${color}`}
                        aria-pressed={editColor === color}
                      />
                    ))}
                  </div>
                  <div className="folders-edit-actions">
                    <button type="submit" className="contact-primary-button" disabled={!editName.trim()}>
                      Save
                    </button>
                    <button
                      type="button"
                      className="contact-danger-button"
                      onClick={() => onDeleteFolder(selectedFolder.id)}
                    >
                      <Icon name="trash" size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </form>

                <div className="folders-member-section">
                  <h4>Conversations in {selectedFolder.name}</h4>
                  <div className="folders-member-list">
                    {conversations.map((conversation) => {
                      const included = (conversation.folderIds ?? []).includes(selectedFolder.id);
                      const displayName = getContactDisplayName(conversation);
                      return (
                        <button
                          key={conversation.id}
                          type="button"
                          className={`folders-member-row ${included ? 'folders-member-row-active' : ''}`}
                          onClick={() => onToggleConversationFolder(conversation.id, selectedFolder.id)}
                          aria-pressed={included}
                        >
                          <Avatar name={displayName} avatarUrl={conversation.avatarUrl} />
                          <span className="folders-member-name">{displayName}</span>
                          <span className={`folders-member-check ${included ? 'folders-member-check-on' : ''}`}>
                            {included && <Icon name="check" size={12} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <p className="folders-empty">Select a folder to edit it and assign chats.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
