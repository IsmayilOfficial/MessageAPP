import { useEffect, useMemo, useState } from 'react';
import { Conversation, MessageReminder, ScheduledMessage } from '../types/messages';
import { getContactDisplayName } from '../utils/contacts';
import { formatScheduledTime } from '../utils/dateFormatting';
import { getMessageSummary } from '../utils/messageFormatting';
import { Icon } from './Icon';

interface ScheduledManagerModalProps {
  isOpen: boolean;
  initialTab?: 'scheduled' | 'reminders';
  conversations: Conversation[];
  scheduledMessages: ScheduledMessage[];
  reminders: MessageReminder[];
  onClose: () => void;
  onSendScheduledNow: (item: ScheduledMessage) => void;
  onReschedule: (id: string, offsetMinutes: number) => void;
  onCancelScheduled: (id: string) => void;
  onJumpToConversation: (conversationId: string, messageId?: string) => void;
  onDismissReminder: (id: string) => void;
}

export function ScheduledManagerModal({
  isOpen,
  initialTab = 'scheduled',
  conversations,
  scheduledMessages,
  reminders,
  onClose,
  onSendScheduledNow,
  onReschedule,
  onCancelScheduled,
  onJumpToConversation,
  onDismissReminder,
}: ScheduledManagerModalProps) {
  const [tab, setTab] = useState<'scheduled' | 'reminders'>(initialTab);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, initialTab, onClose]);

  const sortedScheduled = useMemo(
    () =>
      [...scheduledMessages].sort(
        (a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime(),
      ),
    [scheduledMessages],
  );

  const sortedReminders = useMemo(
    () =>
      [...reminders].sort(
        (a, b) => new Date(a.remindAt).getTime() - new Date(b.remindAt).getTime(),
      ),
    [reminders],
  );

  if (!isOpen) return null;

  const getConvName = (conversationId: string) => {
    const conv = conversations.find((c) => c.id === conversationId);
    return conv ? getContactDisplayName(conv) : 'Conversation';
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scheduled-manager-title"
      onClick={onClose}
    >
      <div className="modal-card scheduled-manager-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2 id="scheduled-manager-title">Scheduled &amp; reminders</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close scheduled manager">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="manager-tabs" role="tablist" aria-label="Scheduled and reminders tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'scheduled'}
            className={`conversation-filter-tab ${tab === 'scheduled' ? 'conversation-filter-tab-active' : ''}`}
            onClick={() => setTab('scheduled')}
          >
            <Icon name="clock" size={13} />
            <span>Scheduled</span>
            <span className="tab-count tabular-nums">{sortedScheduled.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reminders'}
            className={`conversation-filter-tab ${tab === 'reminders' ? 'conversation-filter-tab-active' : ''}`}
            onClick={() => setTab('reminders')}
          >
            <Icon name="bellRing" size={13} />
            <span>Reminders</span>
            <span className="tab-count tabular-nums">{sortedReminders.length}</span>
          </button>
        </div>

        <div className="manager-list">
          {tab === 'scheduled' ? (
            sortedScheduled.length === 0 ? (
              <div className="manager-empty">
                <Icon name="clock" size={22} />
                <strong>No scheduled messages</strong>
                <span>Use the clock button in the composer to schedule a message for later.</span>
              </div>
            ) : (
              sortedScheduled.map((item) => {
                const summary =
                  item.text ||
                  (item.file
                    ? `File: ${item.file.name}`
                    : item.photo
                      ? `Photo: ${item.photo.alt}`
                      : 'Voice note');
                return (
                  <div key={item.id} className="manager-card">
                    <div className="manager-card-head">
                      <button
                        type="button"
                        className="manager-card-chat"
                        onClick={() => {
                          onClose();
                          onJumpToConversation(item.conversationId);
                        }}
                      >
                        {getConvName(item.conversationId)}
                      </button>
                      <span className="manager-card-time">
                        <Icon name="clock" size={12} />
                        <span>{formatScheduledTime(item.scheduledFor)}</span>
                      </span>
                    </div>
                    <p className="manager-card-body">{summary}</p>
                    <div className="manager-card-actions">
                      <button
                        type="button"
                        className="contact-primary-button manager-sm-btn"
                        onClick={() => onSendScheduledNow(item)}
                      >
                        Send now
                      </button>
                      <button
                        type="button"
                        className="contact-secondary-button manager-sm-btn"
                        onClick={() => onReschedule(item.id, 15)}
                      >
                        +15m
                      </button>
                      <button
                        type="button"
                        className="contact-secondary-button manager-sm-btn"
                        onClick={() => onReschedule(item.id, 60)}
                      >
                        +1h
                      </button>
                      <button
                        type="button"
                        className="contact-danger-button manager-sm-btn"
                        onClick={() => onCancelScheduled(item.id)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : sortedReminders.length === 0 ? (
            <div className="manager-empty">
              <Icon name="bellRing" size={22} />
              <strong>No message reminders</strong>
              <span>Open any message menu and pick &ldquo;Remind me&rdquo; to snooze a follow-up.</span>
            </div>
          ) : (
            sortedReminders.map((reminder) => {
              const conv = conversations.find((c) => c.id === reminder.conversationId);
              const msg = conv?.messages.find((m) => m.messageId === reminder.messageId);
              const preview = reminder.note || (msg ? getMessageSummary(msg) : 'Saved message reminder');
              return (
                <div key={reminder.id} className="manager-card">
                  <div className="manager-card-head">
                    <button
                      type="button"
                      className="manager-card-chat"
                      onClick={() => {
                        onClose();
                        onJumpToConversation(reminder.conversationId, reminder.messageId);
                      }}
                    >
                      {getConvName(reminder.conversationId)}
                    </button>
                    <span className="manager-card-time">
                      <Icon name="bellRing" size={12} />
                      <span>{formatScheduledTime(reminder.remindAt)}</span>
                    </span>
                  </div>
                  <p className="manager-card-body">{preview}</p>
                  {reminder.note && msg && (
                    <p className="manager-card-sub">Message: {getMessageSummary(msg)}</p>
                  )}
                  <div className="manager-card-actions">
                    <button
                      type="button"
                      className="contact-primary-button manager-sm-btn"
                      onClick={() => {
                        onClose();
                        onJumpToConversation(reminder.conversationId, reminder.messageId);
                      }}
                    >
                      Jump to message
                    </button>
                    <button
                      type="button"
                      className="contact-secondary-button manager-sm-btn"
                      onClick={() => onDismissReminder(reminder.id)}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
