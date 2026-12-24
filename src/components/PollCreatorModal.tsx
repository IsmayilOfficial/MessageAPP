import { FormEvent, useEffect, useRef, useState } from 'react';
import { PollAttachment } from '../types/messages';

interface PollCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (poll: PollAttachment) => void;
}

export function PollCreatorModal({ isOpen, onClose, onCreate }: PollCreatorModalProps) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const questionRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuestion('');
    setOptions(['', '']);
    setAllowMultiple(false);
    setError(null);
    const frame = window.requestAnimationFrame(() => questionRef.current?.focus());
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
    const cleanQuestion = question.trim();
    const cleanOptions = options.map((opt) => opt.trim()).filter(Boolean);
    if (!cleanQuestion) {
      setError('Enter a question for your poll.');
      return;
    }
    if (cleanOptions.length < 2) {
      setError('Add at least two answer options.');
      return;
    }
    const now = new Date().toISOString();
    const poll: PollAttachment = {
      id: `poll-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      question: cleanQuestion,
      allowMultiple,
      createdAt: now,
      options: cleanOptions.map((label, idx) => ({
        id: `opt-${idx + 1}-${Date.now()}`,
        label,
        voterIds: [],
      })),
    };
    onCreate(poll);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="poll-modal-title"
      onClick={onClose}
    >
      <form className="modal-card" onSubmit={handleSubmit} onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="poll-modal-title">Create poll</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close poll dialog">
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <label className="modal-field">
          <span>Question</span>
          <input
            ref={questionRef}
            type="text"
            maxLength={140}
            value={question}
            onChange={(event) => {
              setQuestion(event.target.value);
              setError(null);
            }}
            placeholder="Ask a question..."
            className="contact-nickname-input"
          />
        </label>

        <div className="poll-creator-options">
          <span className="poll-creator-label">Options</span>
          {options.map((opt, idx) => (
            <div key={idx} className="poll-creator-row">
              <input
                type="text"
                maxLength={80}
                value={opt}
                onChange={(event) => {
                  const next = [...options];
                  next[idx] = event.target.value;
                  setOptions(next);
                  setError(null);
                }}
                placeholder={`Option ${idx + 1}`}
                className="contact-nickname-input"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove option ${idx + 1}`}
                  onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                >
                  <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button
              type="button"
              className="contact-secondary-button poll-add-option-btn"
              onClick={() => setOptions([...options, ''])}
            >
              + Add option
            </button>
          )}
        </div>

        <label className="poll-multi-toggle">
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(event) => setAllowMultiple(event.target.checked)}
          />
          <span>Allow multiple selections</span>
        </label>

        {error && <p className="schedule-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="contact-secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="contact-primary-button">
            Send poll
          </button>
        </div>
      </form>
    </div>
  );
}
