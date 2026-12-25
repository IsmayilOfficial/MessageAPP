import { ChangeEvent, ClipboardEvent, FormEvent, KeyboardEvent, RefObject } from 'react';
import { samplePhotos } from '../data/samplePhotos';
import {
  Conversation,
  FileAttachment,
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
}

export function ChatComposer({
  conversation,
  displayName,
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
}: ChatComposerProps) {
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
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(event) => {
              onChangeDraft(event.target.value);
              event.target.style.height = 'auto';
              event.target.style.height = `${Math.min(event.target.scrollHeight, 132)}px`;
            }}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            placeholder={
              pendingPhoto || pendingFile || pendingVoiceNote
                ? 'Add a caption...'
                : 'Write a message... (*italic* **bold** `code`)'
            }
            aria-label="Write a message"
          />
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
