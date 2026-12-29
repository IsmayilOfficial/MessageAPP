import { FormEvent, useEffect, useState } from 'react';
import { ChatMessage } from '../types/messages';
import { parseLocalDateTimeInput, toLocalDateTimeInputValue } from '../utils/dateFormatting';
import { getMessageSummary } from '../utils/messageFormatting';
import { Icon } from './Icon';

interface RemindMeModalProps {
  message: ChatMessage | null;
  conversationName: string;
  onClose: () => void;
  onSaveReminder: (remindAtIso: string, note: string) => void;
}

export function RemindMeModal({
  message,
  conversationName,
  onClose,
  onSaveReminder,
}: RemindMeModalProps) {
  const [customDate, setCustomDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const seed = new Date(Date.now() + 60 * 60 * 1000);
    seed.setSeconds(0, 0);
    setCustomDate(toLocalDateTimeInputValue(seed));
    setNote('');
    setError(null);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [message, onClose]);

  if (!message) return null;

  const applyPreset = (offset: number | 'tomorrow-9am') => {
    const target = new Date();
    if (offset === 'tomorrow-9am') {
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
    } else {
      target.setTime(target.getTime() + offset * 60 * 1000);
      target.setSeconds(0, 0);
    }
    onSaveReminder(target.toISOString(), note.trim());
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseLocalDateTimeInput(customDate);
    if (!parsed) {
      setError('Pick a valid date and time.');
      return;
    }
    if (parsed.getTime() <= Date.now()) {
      setError('Reminder time must be in the future.');
      return;
    }
    onSaveReminder(parsed.toISOString(), note.trim());
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="remind-me-title"
      onClick={onClose}
    >
      <div className="modal-card remind-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="remind-me-title">Remind me</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close reminder dialog">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="remind-preview">
          <span className="remind-preview-label">{conversationName}</span>
          <p>{getMessageSummary(message)}</p>
        </div>

        <label className="modal-field">
          <span>Optional note</span>
          <input
            type="text"
            maxLength={120}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. Reply with the updated timeline"
            className="contact-nickname-input"
          />
        </label>

        <div className="schedule-preset-grid remind-preset-grid">
          <button type="button" className="schedule-preset-button" onClick={() => applyPreset(15)}>
            In 15 min
          </button>
          <button type="button" className="schedule-preset-button" onClick={() => applyPreset(60)}>
            In 1 hour
          </button>
          <button type="button" className="schedule-preset-button" onClick={() => applyPreset('tomorrow-9am')}>
            Tomorrow, 9 AM
          </button>
        </div>

        <form className="remind-custom-form" onSubmit={handleSubmit}>
          <label className="schedule-custom-label" htmlFor="remind-datetime-input">
            Custom time
          </label>
          <div className="schedule-custom-controls">
            <input
              id="remind-datetime-input"
              type="datetime-local"
              className="schedule-datetime-input"
              min={toLocalDateTimeInputValue(new Date())}
              value={customDate}
              onChange={(event) => {
                setCustomDate(event.target.value);
                setError(null);
              }}
            />
            <button type="submit" className="contact-primary-button schedule-apply-button">
              Set reminder
            </button>
          </div>
          {error && <p className="schedule-error" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  );
}
