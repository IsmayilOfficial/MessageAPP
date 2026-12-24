import { FormEvent, useEffect, useRef, useState } from 'react';

export interface NewContactInput {
  contactName: string;
  contactHandle?: string;
  contactEmail?: string;
  contactLocation?: string;
  contactBio?: string;
}

interface NewContactDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (input: NewContactInput) => void;
}

export function NewContactDialog({ isOpen, onClose, onCreate }: NewContactDialogProps) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setHandle('');
    setEmail('');
    setLocation('');
    setBio('');
    setError(null);
    const frame = window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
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
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter a contact name.');
      nameInputRef.current?.focus();
      return;
    }
    const rawHandle = handle.trim().replace(/^@+/, '');
    const normalizedHandle = rawHandle ? `@${rawHandle.toLowerCase().replace(/\s+/g, '')}` : undefined;
    const cleanEmail = email.trim() || undefined;
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address or leave it blank.');
      return;
    }
    onCreate({
      contactName: cleanName,
      contactHandle: normalizedHandle,
      contactEmail: cleanEmail,
      contactLocation: location.trim() || undefined,
      contactBio: bio.trim() || undefined,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-contact-dialog-title"
      onClick={onClose}
    >
      <form className="modal-card" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="new-contact-dialog-title">New conversation</h2>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close new conversation dialog"
            title="Close"
          >
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="modal-form-grid">
          <label className="modal-field modal-field-full">
            <span>Contact name</span>
            <input
              ref={nameInputRef}
              type="text"
              maxLength={60}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              placeholder="e.g. Jordan Patel"
              className="contact-nickname-input"
            />
          </label>
          <label className="modal-field">
            <span>Handle (optional)</span>
            <input
              type="text"
              maxLength={32}
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
              placeholder="@jordanpatel"
              className="contact-nickname-input"
            />
          </label>
          <label className="modal-field">
            <span>Location (optional)</span>
            <input
              type="text"
              maxLength={48}
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Helsinki, Finland"
              className="contact-nickname-input"
            />
          </label>
          <label className="modal-field modal-field-full">
            <span>Email (optional)</span>
            <input
              type="email"
              maxLength={80}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
              placeholder="jordan@example.com"
              className="contact-nickname-input"
            />
          </label>
          <label className="modal-field modal-field-full">
            <span>About (optional)</span>
            <input
              type="text"
              maxLength={140}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Short note about this contact"
              className="contact-nickname-input"
            />
          </label>
        </div>

        {error && <p className="schedule-error modal-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="contact-secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="contact-primary-button">
            Start chat
          </button>
        </div>
      </form>
    </div>
  );
}
