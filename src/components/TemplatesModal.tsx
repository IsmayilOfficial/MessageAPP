import { FormEvent, useEffect, useState } from 'react';
import { MessageTemplate } from '../types/messages';
import { Icon } from './Icon';

interface TemplatesModalProps {
  isOpen: boolean;
  templates: MessageTemplate[];
  canInsert: boolean;
  onClose: () => void;
  onSaveTemplate: (template: Omit<MessageTemplate, 'id'> & { id?: string }) => void;
  onDeleteTemplate: (id: string) => void;
  onInsertTemplate: (body: string) => void;
}

export function TemplatesModal({
  isOpen,
  templates,
  canInsert,
  onClose,
  onSaveTemplate,
  onDeleteTemplate,
  onInsertTemplate,
}: TemplatesModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setEditingId(null);
    setTitle('');
    setBody('');
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) return;
    onSaveTemplate({ id: editingId ?? undefined, title: cleanTitle, body: cleanBody });
    setEditingId(null);
    setTitle('');
    setBody('');
  };

  const handleEdit = (tpl: MessageTemplate) => {
    setEditingId(tpl.id);
    setTitle(tpl.title);
    setBody(tpl.body);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
      onClick={onClose}
    >
      <div className="modal-card templates-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="templates-modal-title">Quick-reply templates</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close templates manager">
            <Icon name="close" size={18} />
          </button>
        </div>

        <form className="templates-form" onSubmit={handleSubmit}>
          <label className="modal-field">
            <span>Template title</span>
            <input
              type="text"
              maxLength={36}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Status update"
              className="contact-nickname-input"
              required
            />
          </label>
          <label className="modal-field">
            <span>Message text</span>
            <textarea
              rows={2}
              maxLength={400}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Write a reusable reply..."
              className="contact-notes-textarea"
              required
            />
          </label>
          <div className="templates-form-actions">
            {editingId && (
              <button
                type="button"
                className="contact-secondary-button"
                onClick={() => {
                  setEditingId(null);
                  setTitle('');
                  setBody('');
                }}
              >
                Cancel edit
              </button>
            )}
            <button type="submit" className="contact-primary-button" disabled={!title.trim() || !body.trim()}>
              <Icon name={editingId ? 'check' : 'plus'} size={14} />
              <span>{editingId ? 'Update template' : 'Add template'}</span>
            </button>
          </div>
        </form>

        <div className="templates-list">
          {templates.length === 0 ? (
            <p className="folders-empty">No templates saved yet. Add one above for faster replies.</p>
          ) : (
            templates.map((tpl) => (
              <div key={tpl.id} className="template-card">
                <div className="template-card-copy">
                  <strong>{tpl.title}</strong>
                  <p>{tpl.body}</p>
                </div>
                <div className="template-card-actions">
                  {canInsert && (
                    <button
                      type="button"
                      className="contact-primary-button manager-sm-btn"
                      onClick={() => {
                        onInsertTemplate(tpl.body);
                        onClose();
                      }}
                    >
                      Insert
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => handleEdit(tpl)}
                    aria-label={`Edit ${tpl.title}`}
                    title="Edit template"
                  >
                    <Icon name="edit" size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => onDeleteTemplate(tpl.id)}
                    aria-label={`Delete ${tpl.title}`}
                    title="Delete template"
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
