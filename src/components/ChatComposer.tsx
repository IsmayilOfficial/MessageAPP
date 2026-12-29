import { ChangeEvent, ClipboardEvent, FormEvent, KeyboardEvent, RefObject, useEffect, useMemo, useState } from 'react';
import { getActiveMentionQuery } from '../data/productivity';
import { samplePhotos } from '../data/samplePhotos';
import {
  Conversation,
  FileAttachment,
  MessageTemplate,
  PhotoAttachment,
  ReplyReference,
  ScheduledMessage,
  VoiceNoteAttachment,
} from '../types/messages';
import { formatScheduledTime, toLocalDateTimeInputValue } from '../utils/dateFormatting';
import { formatDurationLabel, getReplySummary } from '../utils/messageFormatting';
import { PlaybackSpeed } from '../utils/storage';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { FileAttachmentCard } from './FileAttachmentCard';
import { Icon } from './Icon';
import { PhotoImage } from './MediaImage';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface ChatComposerProps {
  conversation: Conversation;
  displayName: string;
  selfSenderId: string;
  templates: MessageTemplate[];
  draft: string;
  activeReplyTarget: ReplyReference | null;
  pendingPhoto: PhotoAttachment | null;
  pendingFile: FileAttachment | null;
  pendingVoiceNote: VoiceNoteAttachment | null;
  scheduledFor: string | null;
  scheduleInputValue: string;
  scheduleError: string | null;
  activeScheduledMessages: ScheduledMessage[];
  emojiPickerOpen: boolean;
  photoTrayOpen: boolean;
  schedulePopoverOpen: boolean;
  isRecording: boolean;
  recordingIsReal: boolean;
  recordingElapsedMs: number;
  recordingBars: number[];
  playingVoiceId: string | null;
  voiceProgress: number;
  playbackSpeed: PlaybackSpeed;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  photoFileInputRef: RefObject<HTMLInputElement | null>;
  attachmentFileInputRef: RefObject<HTMLInputElement | null>;
  onOpenContacts: () => void;
  onToggleBlock: () => void;
  onSubmit: (event?: FormEvent) => void;
  onChangeDraft: (text: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  onClearReply: () => void;
  onInsertEmoji: (emoji: string) => void;
  onToggleEmojiPicker: () => void;
  onCloseEmojiPicker: () => void;
  onTogglePhotoTray: () => void;
  onSelectPhoto: (photo: PhotoAttachment) => void;
  onClearPendingPhoto: () => void;
  onClearPendingFile: () => void;
  onClearPendingVoice: () => void;
  onPhotoFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onAttachmentFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onOpenPollModal: () => void;
  onToggleSchedulePopover: () => void;
  onApplySchedulePreset: (offsetMinutes: number | 'tomorrow-9am') => void;
  onChangeScheduleInput: (val: string) => void;
  onApplyCustomSchedule: () => void;
  onClearScheduledDraft: () => void;
  onSendScheduledNow: (item: ScheduledMessage) => void;
  onCancelScheduledMessage: (id: string) => void;
  onStartRecording: () => void;
  onCancelRecording: () => void;
  onFinishRecording: () => void;
  onToggleVoicePlayback: (voiceId: string, durationSec: number, audioDataUrl?: string) => void;
  onCyclePlaybackSpeed: () => void;
  onOpenTemplatesManager: () => void;
}

export function ChatComposer({
  conversation,
  displayName,
  selfSenderId,
  templates,
  draft,
  activeReplyTarget,
  pendingPhoto,
  pendingFile,
  pendingVoiceNote,
  scheduledFor,
  scheduleInputValue,
  scheduleError,
  activeScheduledMessages,
  emojiPickerOpen,
  photoTrayOpen,
  schedulePopoverOpen,
  isRecording,
  recordingIsReal,
  recordingElapsedMs,
  recordingBars,
  playingVoiceId,
  voiceProgress,
  playbackSpeed,
  inputRef,
  photoFileInputRef,
  attachmentFileInputRef,
  onOpenContacts,
  onToggleBlock,
  onSubmit,
  onChangeDraft,
  onKeyDown,
  onPaste,
  onClearReply,
  onInsertEmoji,
  onToggleEmojiPicker,
  onCloseEmojiPicker,
  onTogglePhotoTray,
  onSelectPhoto,
  onClearPendingPhoto,
  onClearPendingFile,
  onClearPendingVoice,
  onPhotoFileChange,
  onAttachmentFileChange,
  onOpenPollModal,
  onToggleSchedulePopover,
  onApplySchedulePreset,
  onChangeScheduleInput,
  onApplyCustomSchedule,
  onClearScheduledDraft,
  onSendScheduledNow,
  onCancelScheduledMessage,
  onStartRecording,
  onCancelRecording,
  onFinishRecording,
  onToggleVoicePlayback,
  onCyclePlaybackSpeed,
  onOpenTemplatesManager,
}: ChatComposerProps) {
  const [caretPos, setCaretPos] = useState(draft.length);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [mentionDismissed, setMentionDismissed] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templateIdx, setTemplateIdx] = useState(0);

  useEffect(() => {
    setMentionDismissed(false);
    setTemplatesOpen(false);
    setMentionIdx(0);
    setTemplateIdx(0);
  }, [conversation.id]);

  const mentionMatch = useMemo(() => {
    if (!conversation.isGroup || isRecording || mentionDismissed) return null;
    return getActiveMentionQuery(draft, caretPos);
  }, [conversation.isGroup, isRecording, mentionDismissed, draft, caretPos]);

  const mentionCandidates = useMemo(() => {
    if (!mentionMatch || !conversation.isGroup) return [];
    const q = mentionMatch.query.toLowerCase();
    return (conversation.members ?? []).filter(
      (member) =>
        member.senderId !== selfSenderId &&
        member.displayName.toLowerCase().includes(q),
    );
  }, [mentionMatch, conversation.isGroup, conversation.members, selfSenderId]);

  const slashQuery = useMemo(() => {
    if (isRecording || !draft.startsWith('/')) return null;
    const firstSpace = draft.indexOf(' ');
    if (firstSpace !== -1 && firstSpace < caretPos) return null;
    return draft.slice(1).trim().toLowerCase();
  }, [draft, caretPos, isRecording]);

  const showTemplatesPopover = templatesOpen || slashQuery !== null;

  const filteredTemplates = useMemo(() => {
    if (!showTemplatesPopover) return [];
    const q = slashQuery ?? '';
    if (!q) return templates;
    return templates.filter(
      (tpl) =>
        tpl.title.toLowerCase().includes(q) ||
        tpl.body.toLowerCase().includes(q),
    );
  }, [showTemplatesPopover, slashQuery, templates]);

  useEffect(() => {
    setMentionIdx(0);
  }, [mentionMatch?.query]);

  useEffect(() => {
    setTemplateIdx(0);
  }, [slashQuery, templatesOpen]);

  const applyFormat = (prefix: string, suffix: string, placeholder: string) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const selected = draft.slice(start, end);
    const inner = selected || placeholder;
    const nextValue = `${draft.slice(0, start)}${prefix}${inner}${suffix}${draft.slice(end)}`;
    onChangeDraft(nextValue);
    window.requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const selStart = start + prefix.length;
      const selEnd = selStart + inner.length;
      el.setSelectionRange(selStart, selEnd);
      setCaretPos(selEnd);
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
    });
  };

  const insertMention = (memberName: string) => {
    if (!mentionMatch) return;
    const before = draft.slice(0, mentionMatch.start);
    const after = draft.slice(caretPos);
    const insertion = `@${memberName} `;
    const nextValue = `${before}${insertion}${after}`;
    onChangeDraft(nextValue);
    setMentionDismissed(false);
    window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      const nextCaret = before.length + insertion.length;
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
      setCaretPos(nextCaret);
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
    });
  };

  const triggerMentionButton = () => {
    const el = inputRef.current;
    const pos = el?.selectionStart ?? draft.length;
    const prevChar = pos > 0 ? draft[pos - 1] : '';
    const spacer = prevChar && !/\s/.test(prevChar) ? ' @' : '@';
    const nextValue = `${draft.slice(0, pos)}${spacer}${draft.slice(pos)}`;
    setMentionDismissed(false);
    setTemplatesOpen(false);
    onChangeDraft(nextValue);
    window.requestAnimationFrame(() => {
      if (!el) return;
      const nextCaret = pos + spacer.length;
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
      setCaretPos(nextCaret);
    });
  };

  const insertTemplate = (body: string) => {
    const nextValue = slashQuery !== null ? body : draft.trim() ? `${draft.trimEnd()} ${body}` : body;
    onChangeDraft(nextValue);
    setTemplatesOpen(false);
    window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextValue.length, nextValue.length);
      setCaretPos(nextValue.length);
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
    });
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionCandidates.length > 0 && mentionMatch) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setMentionIdx((prev) => (prev + 1) % mentionCandidates.length);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setMentionIdx((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const chosen = mentionCandidates[Math.min(mentionIdx, mentionCandidates.length - 1)];
        if (chosen) insertMention(chosen.displayName);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setMentionDismissed(true);
        return;
      }
    }

    if (showTemplatesPopover && filteredTemplates.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setTemplateIdx((prev) => (prev + 1) % filteredTemplates.length);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setTemplateIdx((prev) => (prev - 1 + filteredTemplates.length) % filteredTemplates.length);
        return;
      }
      if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
        event.preventDefault();
        const chosen = filteredTemplates[Math.min(templateIdx, filteredTemplates.length - 1)];
        if (chosen) insertTemplate(chosen.body);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setTemplatesOpen(false);
        if (slashQuery !== null) onChangeDraft('');
        return;
      }
    }

    onKeyDown(event);
  };

  if (conversation.blocked) {
    return (
      <div className="composer">
        <div className="blocked-composer-notice" role="status">
          <div className="blocked-composer-copy">
            <Icon name="ban" size={16} />
            <span>You blocked {displayName}. Unblock to send messages.</span>
          </div>
          <div className="blocked-composer-actions">
            <button type="button" className="contact-secondary-button" onClick={onOpenContacts}>
              Contact details
            </button>
            <button type="button" className="contact-primary-button" onClick={onToggleBlock}>
              Unblock
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="composer" onSubmit={onSubmit}>
      {emojiPickerOpen && (
        <div data-emoji-scope>
          <EmojiPickerPopover onSelect={onInsertEmoji} onClose={onCloseEmojiPicker} />
        </div>
      )}

      {mentionCandidates.length > 0 && mentionMatch && (
        <div className="mention-popover" role="listbox" aria-label="Mention a group member">
          {mentionCandidates.map((member, idx) => {
            const active = idx === Math.min(mentionIdx, mentionCandidates.length - 1);
            return (
              <button
                key={member.senderId}
                type="button"
                role="option"
                aria-selected={active}
                className={`mention-option ${active ? 'mention-option-active' : ''}`}
                onMouseEnter={() => setMentionIdx(idx)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  insertMention(member.displayName);
                }}
              >
                <span className="mention-at-badge" aria-hidden="true">@</span>
                <span>{member.displayName}</span>
              </button>
            );
          })}
        </div>
      )}

      {showTemplatesPopover && (
        <div className="template-popover" role="dialog" aria-label="Quick-reply templates">
          <div className="template-popover-header">
            <span>Quick-reply templates</span>
            <button
              type="button"
              className="wallpaper-reset-btn"
              onClick={() => {
                setTemplatesOpen(false);
                onOpenTemplatesManager();
              }}
            >
              Manage
            </button>
          </div>
          {filteredTemplates.length > 0 ? (
            <div className="template-popover-list" role="listbox" aria-label="Saved templates">
              {filteredTemplates.map((tpl, idx) => {
                const active = idx === Math.min(templateIdx, filteredTemplates.length - 1);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`template-popover-item ${active ? 'template-popover-item-active' : ''}`}
                    onMouseEnter={() => setTemplateIdx(idx)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      insertTemplate(tpl.body);
                    }}
                  >
                    <strong>{tpl.title}</strong>
                    <span>{tpl.body}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="template-popover-empty">
              No matching templates. Click Manage to create one.
            </div>
          )}
        </div>
      )}

      {photoTrayOpen && (
        <div className="photo-tray" data-photo-tray-scope role="dialog" aria-label="Attach simulated photo">
          <div className="photo-tray-header">
            <span>Simulated photos</span>
            <button
              type="button"
              className="photo-upload-button"
              onClick={() => photoFileInputRef.current?.click()}
            >
              <Icon name="image" size={14} />
              <span>Upload photo</span>
            </button>
          </div>
          <div className="photo-tray-grid">
            {samplePhotos.map((photo) => {
              const selected = pendingPhoto?.url === photo.url;
              return (
                <button
                  key={photo.id}
                  type="button"
                  className={`photo-option ${selected ? 'photo-option-selected' : ''}`}
                  onClick={() => onSelectPhoto({ url: photo.url, alt: photo.alt })}
                  aria-label={`Attach ${photo.label}`}
                  title={photo.label}
                >
                  <PhotoImage photo={photo} className="photo-option-image" />
                  <span className="photo-option-label">{photo.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {schedulePopoverOpen && (
        <div className="schedule-popover" data-schedule-scope role="dialog" aria-label="Schedule message">
          <div className="schedule-popover-header">
            <span>Schedule message</span>
            {scheduledFor && (
              <button type="button" className="wallpaper-reset-btn" onClick={onClearScheduledDraft}>
                Clear
              </button>
            )}
          </div>
          <div className="schedule-preset-grid">
            <button type="button" className="schedule-preset-button" onClick={() => onApplySchedulePreset(1)}>
              In 1 min
            </button>
            <button type="button" className="schedule-preset-button" onClick={() => onApplySchedulePreset(15)}>
              In 15 min
            </button>
            <button type="button" className="schedule-preset-button" onClick={() => onApplySchedulePreset(60)}>
              In 1 hour
            </button>
            <button
              type="button"
              className="schedule-preset-button"
              onClick={() => onApplySchedulePreset('tomorrow-9am')}
            >
              Tomorrow, 9 AM
            </button>
          </div>
          <div className="schedule-custom-row">
            <label className="schedule-custom-label" htmlFor="schedule-datetime-input">
              Custom date &amp; time
            </label>
            <div className="schedule-custom-controls">
              <input
                id="schedule-datetime-input"
                type="datetime-local"
                className="schedule-datetime-input"
                min={toLocalDateTimeInputValue(new Date())}
                value={scheduleInputValue}
                onChange={(event) => onChangeScheduleInput(event.target.value)}
              />
              <button
                type="button"
                className="contact-primary-button schedule-apply-button"
                onClick={onApplyCustomSchedule}
              >
                Set time
              </button>
            </div>
            {scheduleError && <p className="schedule-error" role="alert">{scheduleError}</p>}
          </div>
        </div>
      )}

      {activeScheduledMessages.length > 0 && (
        <div className="scheduled-queue" role="region" aria-label="Scheduled messages">
          {activeScheduledMessages.map((item) => {
            const summary =
              item.text ||
              (item.file
                ? `File: ${item.file.name}`
                : item.photo && item.voiceNote
                  ? 'Photo & voice note'
                  : item.photo
                    ? `Photo: ${item.photo.alt}`
                    : 'Voice note');
            return (
              <div key={item.id} className="scheduled-queue-item">
                <div className="scheduled-queue-copy">
                  <span className="scheduled-queue-time">
                    <Icon name="clock" size={12} />
                    <span>Scheduled for {formatScheduledTime(item.scheduledFor)}</span>
                  </span>
                  <span className="scheduled-queue-preview">{summary}</span>
                </div>
                <div className="scheduled-queue-actions">
                  <button
                    type="button"
                    className="scheduled-action-btn"
                    onClick={() => onSendScheduledNow(item)}
                    title="Send this scheduled message now"
                  >
                    Send now
                  </button>
                  <button
                    type="button"
                    className="icon-button scheduled-cancel-btn"
                    onClick={() => onCancelScheduledMessage(item.id)}
                    aria-label="Cancel scheduled message"
                    title="Cancel scheduled message"
                  >
                    <Icon name="close" size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <input
        ref={photoFileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={onPhotoFileChange}
        tabIndex={-1}
      />
      <input
        ref={attachmentFileInputRef}
        type="file"
        className="sr-only"
        onChange={onAttachmentFileChange}
        tabIndex={-1}
      />

      <div className="composer-box">
        {activeReplyTarget && (
          <div className="composer-reply-bar" role="status" aria-label="Replying to message">
            <span className="composer-reply-icon">
              <Icon name="reply" size={13} />
            </span>
            <div className="composer-reply-copy">
              <span className="composer-reply-author">Replying to {activeReplyTarget.senderName}</span>
              <span className="composer-reply-text">{getReplySummary(activeReplyTarget)}</span>
            </div>
            <button
              type="button"
              className="icon-button composer-reply-close"
              onClick={onClearReply}
              aria-label="Cancel reply"
              title="Cancel reply"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        )}

        {scheduledFor && (
          <div className="staged-schedule-row">
            <div className="staged-schedule-chip">
              <Icon name="clock" size={13} />
              <span>Sending {formatScheduledTime(scheduledFor)}</span>
              <button
                type="button"
                data-schedule-scope
                className="staged-schedule-edit"
                onClick={onToggleSchedulePopover}
              >
                Edit
              </button>
              <button
                type="button"
                className="staged-schedule-clear"
                onClick={onClearScheduledDraft}
                aria-label="Clear scheduled time"
                title="Send immediately instead"
              >
                <Icon name="close" size={12} />
              </button>
            </div>
          </div>
        )}

        {pendingPhoto && (
          <div className="staged-photo-row">
            <div className="staged-photo">
              <PhotoImage photo={pendingPhoto} className="staged-photo-thumb" />
              <button
                type="button"
                className="staged-photo-remove"
                onClick={onClearPendingPhoto}
                aria-label="Remove attached photo"
                title="Remove photo"
              >
                <Icon name="close" size={12} />
              </button>
            </div>
          </div>
        )}

        {pendingFile && (
          <div className="staged-file-row">
            <FileAttachmentCard
              file={pendingFile}
              variant="staged"
              onRemove={onClearPendingFile}
            />
          </div>
        )}

        {pendingVoiceNote && !isRecording && (
          <div className="staged-voice-row">
            <div className="staged-voice-card">
              <VoiceNotePlayer
                voiceNote={pendingVoiceNote}
                isPlaying={playingVoiceId === 'staged-voice'}
                progress={playingVoiceId === 'staged-voice' ? voiceProgress : 0}
                onToggle={() =>
                  onToggleVoicePlayback(
                    'staged-voice',
                    pendingVoiceNote.durationSec,
                    pendingVoiceNote.audioDataUrl,
                  )
                }
                playbackSpeed={playbackSpeed}
                onCycleSpeed={onCyclePlaybackSpeed}
                variant="staged"
              />
              <button
                type="button"
                className="staged-voice-remove"
                onClick={onClearPendingVoice}
                aria-label="Remove recorded voice note"
                title="Remove voice note"
              >
                <Icon name="close" size={12} />
              </button>
            </div>
          </div>
        )}

        {isRecording ? (
          <div className="recording-bar" role="status" aria-live="polite" aria-label="Recording voice note">
            <span className="recording-dot" aria-hidden="true" />
            <span className="recording-label">Recording</span>
            <span className="recording-timer">{formatDurationLabel(Math.floor(recordingElapsedMs / 1000))}</span>
            <div className="recording-waveform" aria-hidden="true">
              {recordingBars.map((height, idx) => (
                <span
                  key={idx}
                  className="recording-bar-item"
                  style={{ height: `${Math.round(height * 100)}%` }}
                />
              ))}
            </div>
            <button
              type="button"
              className="recording-action recording-cancel"
              onClick={onCancelRecording}
              aria-label="Cancel voice recording"
              title="Discard recording"
            >
              <Icon name="trash" size={15} />
            </button>
            <button
              type="button"
              className="recording-action recording-stop"
              onClick={onFinishRecording}
              aria-label="Stop recording"
              title="Stop recording"
            >
              <Icon name="stop" size={14} />
            </button>
          </div>
        ) : (
          <>
            <div className="composer-format-bar" role="toolbar" aria-label="Text formatting">
              <button
                type="button"
                className="composer-format-btn"
                onClick={() => applyFormat('**', '**', 'bold')}
                title="Bold (**text**)"
                aria-label="Bold"
              >
                <Icon name="bold" size={13} />
              </button>
              <button
                type="button"
                className="composer-format-btn"
                onClick={() => applyFormat('*', '*', 'italic')}
                title="Italic (*text*)"
                aria-label="Italic"
              >
                <Icon name="italic" size={13} />
              </button>
              <button
                type="button"
                className="composer-format-btn"
                onClick={() => applyFormat('`', '`', 'code')}
                title="Inline code (`code`)"
                aria-label="Inline code"
              >
                <Icon name="code" size={13} />
              </button>
              <button
                type="button"
                className="composer-format-btn"
                onClick={() => applyFormat('```\n', '\n```', 'code block')}
                title="Code block (```)"
                aria-label="Code block"
              >
                <Icon name="codeBlock" size={13} />
              </button>
              {conversation.isGroup && (
                <button
                  type="button"
                  className="composer-format-btn"
                  onClick={triggerMentionButton}
                  title="Mention a member (@)"
                  aria-label="Mention member"
                >
                  <Icon name="atSign" size={13} />
                </button>
              )}
              <span className="composer-format-sep" aria-hidden="true" />
              <button
                type="button"
                className={`composer-format-btn ${showTemplatesPopover ? 'composer-format-btn-active' : ''}`}
                onClick={() => setTemplatesOpen((open) => !open)}
                title="Quick-reply templates (or type /)"
                aria-label="Quick-reply templates"
                aria-expanded={showTemplatesPopover}
              >
                <Icon name="zap" size={13} />
                <span className="composer-format-label">Templates</span>
              </button>
            </div>
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(event) => {
                setMentionDismissed(false);
                setCaretPos(event.target.selectionStart ?? event.target.value.length);
                onChangeDraft(event.target.value);
                event.target.style.height = 'auto';
                event.target.style.height = `${Math.min(event.target.scrollHeight, 132)}px`;
              }}
              onClick={(event) => setCaretPos(event.currentTarget.selectionStart ?? draft.length)}
              onKeyUp={(event) => setCaretPos(event.currentTarget.selectionStart ?? draft.length)}
              onKeyDown={handleTextareaKeyDown}
              onPaste={onPaste}
              placeholder={
                pendingPhoto || pendingFile || pendingVoiceNote
                  ? 'Add a caption...'
                  : 'Write a message... (type / for templates)'
              }
              aria-label="Write a message"
            />
          </>
        )}

        <div className="composer-bottom">
          <div className="composer-actions-left">
            <button
              type="button"
              data-emoji-scope
              className={`icon-button attach-button ${emojiPickerOpen ? 'attach-button-active' : ''}`}
              onClick={onToggleEmojiPicker}
              disabled={isRecording}
              aria-label="Insert emoji"
              aria-expanded={emojiPickerOpen}
              title="Insert emoji"
            >
              <Icon name="smile" size={16} />
            </button>
            <button
              type="button"
              data-photo-tray-scope
              className={`icon-button attach-button ${photoTrayOpen ? 'attach-button-active' : ''}`}
              onClick={onTogglePhotoTray}
              disabled={isRecording}
              aria-label="Attach photo"
              aria-expanded={photoTrayOpen}
              title="Attach photo"
            >
              <Icon name="image" size={16} />
            </button>
            <button
              type="button"
              className={`icon-button attach-button ${pendingFile ? 'attach-button-active' : ''}`}
              onClick={() => attachmentFileInputRef.current?.click()}
              disabled={isRecording}
              aria-label="Attach file"
              title="Attach file"
            >
              <Icon name="paperclip" size={16} />
            </button>
            <button
              type="button"
              className={`icon-button attach-button ${
                isRecording ? 'mic-button-recording' : pendingVoiceNote ? 'attach-button-active' : ''
              }`}
              onClick={isRecording ? onFinishRecording : onStartRecording}
              aria-label={isRecording ? 'Stop recording voice note' : 'Record voice note'}
              aria-pressed={isRecording}
              title={isRecording ? 'Stop recording' : 'Record voice note'}
            >
              <Icon name={isRecording ? 'stop' : 'mic'} size={16} />
            </button>
            <button
              type="button"
              className="icon-button attach-button"
              onClick={onOpenPollModal}
              disabled={isRecording}
              aria-label="Create poll"
              title="Create poll"
            >
              <Icon name="barChart" size={16} />
            </button>
            <button
              type="button"
              data-schedule-scope
              className={`icon-button attach-button ${schedulePopoverOpen || scheduledFor ? 'attach-button-active' : ''}`}
              onClick={onToggleSchedulePopover}
              disabled={isRecording}
              aria-label="Schedule message"
              aria-expanded={schedulePopoverOpen}
              title="Schedule message"
            >
              <Icon name="clock" size={16} />
            </button>
            <span className="composer-hint">
              {isRecording
                ? recordingIsReal
                  ? 'Recording from microphone…'
                  : 'Recording simulated voice note…'
                : scheduledFor
                  ? 'Enter to schedule · Shift + Enter for a new line'
                  : 'Enter to send · ↑ to edit last'}
            </span>
          </div>
          <button
            className={`send-button ${scheduledFor ? 'send-button-scheduled' : ''}`}
            type="submit"
            disabled={!draft.trim() && !pendingPhoto && !pendingFile && !pendingVoiceNote && !isRecording}
            aria-label={scheduledFor ? 'Schedule message' : 'Send message'}
            title={scheduledFor ? `Schedule for ${formatScheduledTime(scheduledFor)}` : 'Send message'}
          >
            <Icon name={scheduledFor ? 'clock' : 'send'} size={16} />
          </button>
        </div>
      </div>
      <p className="privacy-note">Messages are stored locally in this browser. Media is saved in IndexedDB.</p>
    </form>
  );
}
