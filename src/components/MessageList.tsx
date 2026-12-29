import { RefObject, useState } from 'react';
import { formatRemainingTime } from '../data/productivity';
import {
  ChatMessage,
  Conversation,
  FileAttachment,
  MessageReminder,
  MessageStatus,
  PhotoAttachment,
} from '../types/messages';
import { formatListTime, formatTime } from '../utils/dateFormatting';
import {
  formatDateDivider,
  getCalendarDayKey,
  getMessageSummary,
  getReplySummary,
} from '../utils/messageFormatting';
import { extractLinksFromText, renderRichMessageText } from '../utils/richText';
import { PlaybackSpeed } from '../utils/storage';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { FileAttachmentCard } from './FileAttachmentCard';
import { Avatar, Icon } from './Icon';
import { LinkPreviewCard } from './LinkPreviewCard';
import { PhotoImage } from './MediaImage';
import { PollCard } from './PollCard';
import { VoiceNotePlayer } from './VoiceNotePlayer';

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🎉'] as const;

interface MessageListProps {
  conversation: Conversation;
  displayName: string;
  originalName?: string;
  hasNickname?: boolean;
  selfSenderId: string;
  selfDisplayName: string;
  selfAvatarUrl?: string;
  reminders: MessageReminder[];
  readReceiptsEnabled: boolean;
  isTyping: boolean;
  unreadMarkerId: string | null;
  chatSearchOpen: boolean;
  chatSearchQuery: string;
  chatSearchMatches: string[];
  safeSearchMatchIdx: number;
  activeSearchMatchId: string | null;
  pinnedDrawerOpen: boolean;
  highlightedMessageId: string | null;
  openPickerId: string | null;
  openMessageMenuId: string | null;
  editingMessage: { messageId: string; text: string } | null;
  selectedMessageIds: string[];
  playingVoiceId: string | null;
  voiceProgress: number;
  playbackSpeed: PlaybackSpeed;
  showScrollBottom: boolean;
  unreadWhileScrolled: number;
  messageScrollRef: RefObject<HTMLElement | null>;
  endRef: RefObject<HTMLDivElement | null>;
  chatSearchInputRef: RefObject<HTMLInputElement | null>;
  editInputRef: RefObject<HTMLTextAreaElement | null>;
  messageRefs: RefObject<Record<string, HTMLDivElement | null>>;
  onChangeSearchQuery: (query: string) => void;
  onCloseSearch: () => void;
  onNavigateSearchMatch: (direction: 1 | -1) => void;
  onTogglePinnedDrawer: () => void;
  onJumpToMessage: (messageId: string, warnIfMissing?: boolean) => void;
  onTogglePinMessage: (messageId: string) => void;
  onToggleStarMessage: (messageId: string) => void;
  onToggleSelectMessage: (messageId: string) => void;
  onClearSelection: () => void;
  onBulkForward: () => void;
  onBulkDelete: () => void;
  onOpenPhoto: (photo: PhotoAttachment) => void;
  onOpenFile: (file: FileAttachment) => void;
  onToggleVoicePlayback: (voiceId: string, durationSec: number, audioDataUrl?: string) => void;
  onSeekVoice?: (voiceId: string, ratio: number, durationSec: number, audioDataUrl?: string) => void;
  onCyclePlaybackSpeed: () => void;
  onVotePoll: (messageId: string, optionId: string) => void;
  onChangeEditingText: (messageId: string, text: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onTogglePicker: (messageId: string | null) => void;
  onToggleMenu: (messageId: string | null) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onStartReply: (message: ChatMessage) => void;
  onStartForward: (message: ChatMessage) => void;
  onCopyText: (text: string) => void;
  onStartEdit: (message: ChatMessage) => void;
  onDeleteMessage: (messageId: string) => void;
  onOpenRemindMe: (message: ChatMessage) => void;
  onScrollMessages: () => void;
  onScrollToLatest: () => void;
}

export function MessageList({
  conversation,
  displayName,
  originalName,
  hasNickname,
  selfSenderId,
  selfDisplayName,
  selfAvatarUrl,
  reminders,
  readReceiptsEnabled,
  isTyping,
  unreadMarkerId,
  chatSearchOpen,
  chatSearchQuery,
  chatSearchMatches,
  safeSearchMatchIdx,
  activeSearchMatchId,
  pinnedDrawerOpen,
  highlightedMessageId,
  openPickerId,
  openMessageMenuId,
  editingMessage,
  selectedMessageIds,
  playingVoiceId,
  voiceProgress,
  playbackSpeed,
  showScrollBottom,
  unreadWhileScrolled,
  messageScrollRef,
  endRef,
  chatSearchInputRef,
  editInputRef,
  messageRefs,
  onChangeSearchQuery,
  onCloseSearch,
  onNavigateSearchMatch,
  onTogglePinnedDrawer,
  onJumpToMessage,
  onTogglePinMessage,
  onToggleStarMessage,
  onToggleSelectMessage,
  onClearSelection,
  onBulkForward,
  onBulkDelete,
  onOpenPhoto,
  onOpenFile,
  onToggleVoicePlayback,
  onSeekVoice,
  onCyclePlaybackSpeed,
  onVotePoll,
  onChangeEditingText,
  onSaveEdit,
  onCancelEdit,
  onTogglePicker,
  onToggleMenu,
  onToggleReaction,
  onStartReply,
  onStartForward,
  onCopyText,
  onStartEdit,
  onDeleteMessage,
  onOpenRemindMe,
  onScrollMessages,
  onScrollToLatest,
}: MessageListProps) {
  const pinnedMessages = conversation.messages.filter((message) => Boolean(message.pinned));
  const featuredPinnedMessage = pinnedMessages.length > 0 ? pinnedMessages[pinnedMessages.length - 1] : null;
  const selectionMode = selectedMessageIds.length > 0;
  const mentionNames = conversation.isGroup
    ? (conversation.members ?? []).map((member) => member.displayName)
    : undefined;
  const [expandedEmojiPickerMsgId, setExpandedEmojiPickerMsgId] = useState<string | null>(null);
  const [reactionDetailsMsgId, setReactionDetailsMsgId] = useState<string | null>(null);

  const resolveReactorName = (reactorId: string): string => {
    if (reactorId === selfSenderId) return `${selfDisplayName} (You)`;
    if (conversation.isGroup) {
      const match = (conversation.members ?? []).find((member) => member.senderId === reactorId);
      if (match) return match.displayName;
    }
    return displayName;
  };

  const reminderByMsgId = new Map<string, MessageReminder>();
  for (const reminder of reminders) {
    if (reminder.conversationId === conversation.id) {
      reminderByMsgId.set(reminder.messageId, reminder);
    }
  }

  return (
    <>
      {chatSearchOpen && (
        <div className="chat-search-bar" role="search" aria-label="Search messages in conversation">
          <Icon name="search" size={15} />
          <input
            ref={chatSearchInputRef}
            type="text"
            value={chatSearchQuery}
            onChange={(event) => onChangeSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                onNavigateSearchMatch(event.shiftKey ? -1 : 1);
              } else if (event.key === 'Escape') {
                onCloseSearch();
              }
            }}
            placeholder={`Search in chat with ${displayName}...`}
            aria-label="Search in conversation"
          />
          {chatSearchQuery.trim() && (
            <span className="chat-search-count tabular-nums" aria-live="polite">
              {chatSearchMatches.length > 0
                ? `${safeSearchMatchIdx + 1} of ${chatSearchMatches.length}`
                : 'No matches'}
            </span>
          )}
          <div className="chat-search-nav">
            <button
              type="button"
              className="icon-button chat-search-btn"
              onClick={() => onNavigateSearchMatch(-1)}
              disabled={chatSearchMatches.length === 0}
              aria-label="Previous match"
              title="Previous match"
            >
              <Icon name="chevronUp" size={15} />
            </button>
            <button
              type="button"
              className="icon-button chat-search-btn"
              onClick={() => onNavigateSearchMatch(1)}
              disabled={chatSearchMatches.length === 0}
              aria-label="Next match"
              title="Next match"
            >
              <Icon name="chevronDown" size={15} />
            </button>
            <button
              type="button"
              className="icon-button chat-search-btn"
              onClick={onCloseSearch}
              aria-label="Close in-chat search"
              title="Close search"
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        </div>
      )}

      {pinnedMessages.length > 0 && featuredPinnedMessage && (
        <div className="pinned-bar" role="region" aria-label="Pinned messages">
          <div className="pinned-bar-row">
            <button
              type="button"
              className="pinned-bar-jump"
              onClick={() => onJumpToMessage(featuredPinnedMessage.messageId)}
              title="Jump to pinned message"
            >
              <span className="pinned-bar-icon">
                <Icon name="pin" size={14} />
              </span>
              <span className="pinned-bar-copy">
                <span className="pinned-bar-kicker">
                  {pinnedMessages.length === 1
                    ? 'Pinned message'
                    : `Pinned · ${pinnedMessages.length} messages`}
                </span>
                <span className="pinned-bar-snippet">
                  <strong>
                    {featuredPinnedMessage.sender.senderId === selfSenderId
                      ? 'You'
                      : (conversation.isGroup ? featuredPinnedMessage.sender.displayName : displayName)}
                    :
                  </strong>{' '}
                  {getMessageSummary(featuredPinnedMessage)}
                </span>
              </span>
            </button>
            <div className="pinned-bar-actions">
              {pinnedMessages.length > 1 && (
                <button
                  type="button"
                  className="pinned-bar-toggle"
                  onClick={onTogglePinnedDrawer}
                  aria-expanded={pinnedDrawerOpen}
                >
                  {pinnedDrawerOpen ? 'Hide all' : `View all (${pinnedMessages.length})`}
                </button>
              )}
              <button
                type="button"
                className="icon-button pinned-unpin-btn"
                onClick={() => onTogglePinMessage(featuredPinnedMessage.messageId)}
                aria-label="Unpin message"
                title="Unpin message"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          </div>
          {pinnedDrawerOpen && pinnedMessages.length > 1 && (
            <div className="pinned-drawer" role="list" aria-label="All pinned messages">
              {[...pinnedMessages].reverse().map((pinnedMsg) => {
                const fromSelf = pinnedMsg.sender.senderId === selfSenderId;
                const senderLabel = fromSelf
                  ? 'You'
                  : (conversation.isGroup ? pinnedMsg.sender.displayName : displayName);
                return (
                  <div key={pinnedMsg.messageId} className="pinned-drawer-item" role="listitem">
                    <button
                      type="button"
                      className="pinned-drawer-jump"
                      onClick={() => onJumpToMessage(pinnedMsg.messageId)}
                    >
                      <span className="pinned-drawer-meta">
                        <strong>{senderLabel}</strong>
                        <span aria-hidden="true">·</span>
                        <time>{formatListTime(pinnedMsg.sentDate)}</time>
                      </span>
                      <span className="pinned-drawer-text">{getMessageSummary(pinnedMsg)}</span>
                    </button>
                    <button
                      type="button"
                      className="icon-button pinned-unpin-btn"
                      onClick={() => onTogglePinMessage(pinnedMsg.messageId)}
                      aria-label="Unpin message"
                      title="Unpin message"
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selectionMode && (
        <div className="bulk-select-bar" role="toolbar" aria-label="Selected message actions">
          <span className="bulk-select-count">{selectedMessageIds.length} selected</span>
          <div className="bulk-select-actions">
            <button type="button" className="contact-secondary-button bulk-action-btn" onClick={onBulkForward}>
              <Icon name="forward" size={13} />
              <span>Forward</span>
            </button>
            <button type="button" className="contact-danger-button bulk-action-btn" onClick={onBulkDelete}>
              <Icon name="trash" size={13} />
              <span>Delete</span>
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={onClearSelection}
              aria-label="Cancel selection"
              title="Cancel"
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        </div>
      )}

      <section
        ref={messageScrollRef}
        onScroll={onScrollMessages}
        className="message-scroll"
        aria-label={`Messages with ${displayName}`}
      >
        <div className="conversation-intro">
          <Avatar name={displayName} avatarUrl={conversation.avatarUrl} large />
          <h2>{displayName}</h2>
          <p>
            {conversation.isGroup
              ? `${conversation.members?.length ?? 0} members · Group conversation`
              : hasNickname && originalName
                ? `${originalName} · This is the beginning of your conversation.`
                : 'This is the beginning of your conversation.'}
          </p>
        </div>

        {conversation.messages.length > 0 || isTyping ? (
          <div className="message-list">
            {conversation.messages.map((message, index) => {
              const outgoing = message.sender.senderId === selfSenderId;
              const previous = conversation.messages[index - 1];
              const currentDayKey = getCalendarDayKey(message.sentDate);
              const previousDayKey = previous ? getCalendarDayKey(previous.sentDate) : '';
              const showDateDivider = Boolean(currentDayKey && currentDayKey !== previousDayKey);
              const showUnreadDivider = unreadMarkerId === message.messageId;
              const showSender = !previous || previous.sender.senderId !== message.sender.senderId || showDateDivider || showUnreadDivider;
              const pickerOpen = openPickerId === message.messageId;
              const menuOpen = openMessageMenuId === message.messageId;
              const isEditing = editingMessage?.messageId === message.messageId;
              const isPinned = Boolean(message.pinned);
              const isStarred = Boolean(message.starred);
              const isSelected = selectedMessageIds.includes(message.messageId);
              const isHighlighted = highlightedMessageId === message.messageId;
              const isActiveSearchMatch = chatSearchOpen && activeSearchMatchId === message.messageId;
              const senderDisplayName = conversation.isGroup ? message.sender.displayName : displayName;
              const senderAvatar = outgoing
                ? selfAvatarUrl
                : conversation.isGroup
                  ? undefined
                  : conversation.avatarUrl;
              const firstLink = message.text ? extractLinksFromText(message.text)[0] : undefined;
              const activeReminder = reminderByMsgId.get(message.messageId);
              const reactionEntries = Object.entries(message.reactions ?? {}).filter(
                ([, users]) => users.length > 0,
              );

              return (
                <div key={message.messageId} className="message-group-item">
                  {showDateDivider && (
                    <div className="date-divider" role="separator" aria-label={formatDateDivider(message.sentDate)}>
                      <span>{formatDateDivider(message.sentDate)}</span>
                    </div>
                  )}
                  {showUnreadDivider && (
                    <div className="unread-divider" role="separator" aria-label="Unread messages">
                      <span>Unread messages</span>
                    </div>
                  )}
                  <div
                    ref={(el) => {
                      if (el) {
                        messageRefs.current[message.messageId] = el;
                      } else {
                        delete messageRefs.current[message.messageId];
                      }
                    }}
                    className={`message-row ${outgoing ? 'message-outgoing' : 'message-incoming'} ${
                      isHighlighted ? 'message-row-highlighted' : ''
                    } ${isSelected ? 'message-row-selected' : ''}`}
                    onClick={selectionMode ? () => onToggleSelectMessage(message.messageId) : undefined}
                  >
                    {selectionMode && (
                      <button
                        type="button"
                        className={`message-select-check ${isSelected ? 'message-select-check-active' : ''}`}
                        aria-label={isSelected ? 'Deselect message' : 'Select message'}
                        aria-pressed={isSelected}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleSelectMessage(message.messageId);
                        }}
                      >
                        {isSelected && <Icon name="check" size={11} />}
                      </button>
                    )}
                    {!outgoing && <div className="message-avatar-slot">{showSender && <Avatar name={senderDisplayName} avatarUrl={senderAvatar} />}</div>}
                    <div className="message-content">
                      {!outgoing && conversation.isGroup && showSender && (
                        <span className="group-sender-name">{senderDisplayName}</span>
                      )}
                      <div className="message-bubble-row" data-reaction-scope data-message-menu-scope>
                        <div
                          className={`message-bubble ${outgoing ? 'bubble-outgoing' : 'bubble-incoming'} ${
                            message.photo ? 'message-bubble-with-photo' : ''
                          } ${message.voiceNote ? 'message-bubble-with-voice' : ''} ${
                            message.file ? 'message-bubble-with-file' : ''
                          } ${message.poll ? 'message-bubble-with-poll' : ''} ${
                            isEditing ? 'message-bubble-editing' : ''
                          }`}
                        >
                          {message.forwarded && (
                            <span className="message-forwarded-label">
                              <Icon name="forward" size={11} />
                              <span>Forwarded</span>
                            </span>
                          )}
                          {message.replyTo && (
                            <button
                              type="button"
                              className="message-reply-quote"
                              onClick={() => onJumpToMessage(message.replyTo!.messageId, true)}
                              title="Jump to original message"
                            >
                              <span className="message-reply-author">{message.replyTo.senderName}</span>
                              <span className="message-reply-text">{getReplySummary(message.replyTo)}</span>
                            </button>
                          )}
                          {message.photo && (
                            <button
                              type="button"
                              className="message-photo-button"
                              onClick={() => onOpenPhoto(message.photo!)}
                              aria-label={`View photo: ${message.photo.alt}`}
                            >
                              <PhotoImage photo={message.photo} className="message-photo" />
                            </button>
                          )}
                          {message.file && (
                            <FileAttachmentCard
                              file={message.file}
                              variant={outgoing ? 'outgoing' : 'incoming'}
                              onPreview={onOpenFile}
                            />
                          )}
                          {message.voiceNote && (
                            <VoiceNotePlayer
                              voiceNote={message.voiceNote}
                              isPlaying={playingVoiceId === message.messageId}
                              progress={playingVoiceId === message.messageId ? voiceProgress : 0}
                              onToggle={() =>
                                onToggleVoicePlayback(
                                  message.messageId,
                                  message.voiceNote!.durationSec,
                                  message.voiceNote!.audioDataUrl,
                                )
                              }
                              onSeek={
                                onSeekVoice
                                  ? (ratio) =>
                                      onSeekVoice(
                                        message.messageId,
                                        ratio,
                                        message.voiceNote!.durationSec,
                                        message.voiceNote!.audioDataUrl,
                                      )
                                  : undefined
                              }
                              playbackSpeed={playbackSpeed}
                              onCycleSpeed={onCyclePlaybackSpeed}
                              variant={outgoing ? 'outgoing' : 'incoming'}
                              downloadLabel={`${displayName}-voice-${message.messageId.slice(0, 6)}`}
                            />
                          )}
                          {message.poll && (
                            <PollCard
                              poll={message.poll}
                              selfSenderId={selfSenderId}
                              outgoing={outgoing}
                              onVote={(optionId) => onVotePoll(message.messageId, optionId)}
                            />
                          )}
                          {isEditing && editingMessage ? (
                            <div className="message-edit-box">
                              <textarea
                                ref={editInputRef}
                                rows={2}
                                className="message-edit-textarea"
                                value={editingMessage.text}
                                onChange={(event) => onChangeEditingText(message.messageId, event.target.value)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' && !event.shiftKey) {
                                    event.preventDefault();
                                    onSaveEdit();
                                  } else if (event.key === 'Escape') {
                                    event.preventDefault();
                                    onCancelEdit();
                                  }
                                }}
                                aria-label="Edit message"
                              />
                              <div className="message-edit-actions">
                                <button type="button" className="message-edit-btn" onClick={onCancelEdit}>
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  className="message-edit-btn message-edit-save"
                                  onClick={onSaveEdit}
                                  disabled={!editingMessage.text.trim()}
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            message.text && (
                              <span
                                className={
                                  message.photo || message.voiceNote || message.file
                                    ? 'message-photo-caption'
                                    : undefined
                                }
                              >
                                {renderRichMessageText(
                                  message.text,
                                  chatSearchOpen ? chatSearchQuery : '',
                                  isActiveSearchMatch,
                                  mentionNames,
                                )}
                              </span>
                            )
                          )}
                          {!isEditing && firstLink && (
                            <LinkPreviewCard url={firstLink.url} outgoing={outgoing} />
                          )}
                        </div>
                        {!isEditing && (
                          <div className={`message-actions ${pickerOpen || menuOpen ? 'message-actions-visible' : ''}`}>
                            <button
                              type="button"
                              className={`react-trigger ${pickerOpen ? 'react-trigger-active' : ''}`}
                              onClick={() => {
                                onToggleMenu(null);
                                onTogglePicker(pickerOpen ? null : message.messageId);
                              }}
                              aria-label="Add reaction"
                              aria-expanded={pickerOpen}
                              title="Add reaction"
                            >
                              <Icon name="smile" size={15} />
                            </button>
                            <button
                              type="button"
                              className={`react-trigger ${menuOpen ? 'react-trigger-active' : ''}`}
                              onClick={() => {
                                onTogglePicker(null);
                                onToggleMenu(menuOpen ? null : message.messageId);
                              }}
                              aria-label="Message actions"
                              aria-expanded={menuOpen}
                              title="More actions"
                            >
                              <Icon name="more" size={15} />
                            </button>
                          </div>
                        )}
                        {pickerOpen && (
                          <div className="reaction-picker" role="toolbar" aria-label="Emoji reactions">
                            {REACTION_EMOJIS.map((emoji) => {
                              const active = (message.reactions?.[emoji] ?? []).includes(selfSenderId);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  className={`reaction-option ${active ? 'reaction-option-active' : ''}`}
                                  onClick={() => {
                                    setExpandedEmojiPickerMsgId(null);
                                    onToggleReaction(message.messageId, emoji);
                                  }}
                                  aria-label={`React with ${emoji}`}
                                  aria-pressed={active}
                                >
                                  {emoji}
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              className={`reaction-option reaction-option-more ${
                                expandedEmojiPickerMsgId === message.messageId ? 'reaction-option-active' : ''
                              }`}
                              onClick={() =>
                                setExpandedEmojiPickerMsgId((curr) =>
                                  curr === message.messageId ? null : message.messageId,
                                )
                              }
                              aria-label="More reaction emojis"
                              title="More emojis"
                            >
                              <Icon name="plus" size={14} />
                            </button>
                            {expandedEmojiPickerMsgId === message.messageId && (
                              <div className="reaction-full-emoji-popover">
                                <EmojiPickerPopover
                                  onSelect={(emoji) => {
                                    setExpandedEmojiPickerMsgId(null);
                                    onToggleReaction(message.messageId, emoji);
                                  }}
                                  onClose={() => setExpandedEmojiPickerMsgId(null)}
                                />
                              </div>
                            )}
                          </div>
                        )}
                        {menuOpen && (
                          <div className="message-action-menu" role="menu" aria-label="Message actions">
                            <button
                              type="button"
                              role="menuitem"
                              className="header-menu-item"
                              onClick={() => onStartReply(message)}
                            >
                              <Icon name="reply" size={14} />
                              <span>Reply</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="header-menu-item"
                              onClick={() => {
                                onToggleMenu(null);
                                onStartForward(message);
                              }}
                            >
                              <Icon name="forward" size={14} />
                              <span>Forward</span>
                            </button>
                            {message.text && (
                              <button
                                type="button"
                                role="menuitem"
                                className="header-menu-item"
                                onClick={() => onCopyText(message.text)}
                              >
                                <Icon name="copy" size={14} />
                                <span>Copy text</span>
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              className="header-menu-item"
                              onClick={() => {
                                onTogglePinMessage(message.messageId);
                                onToggleMenu(null);
                              }}
                            >
                              <Icon name="pin" size={14} />
                              <span>{isPinned ? 'Unpin' : 'Pin'}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="header-menu-item"
                              onClick={() => {
                                onToggleStarMessage(message.messageId);
                                onToggleMenu(null);
                              }}
                            >
                              <Icon name="star" size={14} />
                              <span>{isStarred ? 'Unstar' : 'Star'}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="header-menu-item"
                              onClick={() => {
                                onToggleSelectMessage(message.messageId);
                                onToggleMenu(null);
                              }}
                            >
                              <Icon name="checkSquare" size={14} />
                              <span>Select</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="header-menu-item"
                              onClick={() => {
                                onToggleMenu(null);
                                onOpenRemindMe(message);
                              }}
                            >
                              <Icon name="bellRing" size={14} />
                              <span>Remind me</span>
                            </button>
                            {outgoing && message.text && (
                              <button
                                type="button"
                                role="menuitem"
                                className="header-menu-item"
                                onClick={() => onStartEdit(message)}
                              >
                                <Icon name="edit" size={14} />
                                <span>Edit</span>
                              </button>
                            )}
                            {outgoing && (
                              <>
                                <div className="header-menu-divider" role="separator" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="header-menu-item header-menu-item-danger"
                                  onClick={() => onDeleteMessage(message.messageId)}
                                >
                                  <Icon name="trash" size={14} />
                                  <span>Delete</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      {reactionEntries.length > 0 && (
                        <div className="reaction-list-wrap">
                          <div className="reaction-list">
                            {reactionEntries.map(([emoji, users]) => {
                              const reactedByMe = users.includes(selfSenderId);
                              const reactorList = users.map(resolveReactorName).join(', ');
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  className={`reaction-chip ${reactedByMe ? 'reaction-chip-active' : ''}`}
                                  onClick={() => onToggleReaction(message.messageId, emoji)}
                                  aria-pressed={reactedByMe}
                                  aria-label={`Toggle ${emoji} reaction (${users.length}: ${reactorList})`}
                                  title={`${emoji} by ${reactorList}`}
                                >
                                  <span aria-hidden="true">{emoji}</span>
                                  <span className="reaction-count">{users.length}</span>
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              className="reaction-details-trigger"
                              onClick={() =>
                                setReactionDetailsMsgId((curr) =>
                                  curr === message.messageId ? null : message.messageId,
                                )
                              }
                              aria-label="View reaction details"
                              aria-expanded={reactionDetailsMsgId === message.messageId}
                              title="Who reacted"
                            >
                              Who reacted
                            </button>
                          </div>
                          {reactionDetailsMsgId === message.messageId && (
                            <div className="reaction-details-popover" role="dialog" aria-label="Reaction details">
                              <div className="reaction-details-head">
                                <strong>Reactions</strong>
                                <button
                                  type="button"
                                  className="icon-button emoji-close-btn"
                                  onClick={() => setReactionDetailsMsgId(null)}
                                  aria-label="Close reaction details"
                                >
                                  <Icon name="close" size={14} />
                                </button>
                              </div>
                              <div className="reaction-details-list">
                                {reactionEntries.map(([emoji, users]) => (
                                  <div key={emoji} className="reaction-details-group">
                                    <span className="reaction-details-emoji">{emoji}</span>
                                    <div className="reaction-details-users">
                                      {users.map((uid) => {
                                        const isMe = uid === selfSenderId;
                                        return (
                                          <div key={uid} className="reaction-details-user-row">
                                            <span>{resolveReactorName(uid)}</span>
                                            {isMe && (
                                              <button
                                                type="button"
                                                className="reaction-remove-btn"
                                                onClick={() => onToggleReaction(message.messageId, emoji)}
                                              >
                                                Remove
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="message-meta">
                        {isPinned && (
                          <span className="message-pinned-label" aria-label="Pinned message">
                            <Icon name="pin" size={10} />
                            <span>Pinned</span>
                          </span>
                        )}
                        {isStarred && (
                          <span className="message-starred-label" aria-label="Starred message" title="Starred">
                            <Icon name="star" size={10} />
                          </span>
                        )}
                        {activeReminder && (
                          <span
                            className="message-reminder-badge"
                            aria-label="Reminder set"
                            title={activeReminder.note || 'Reminder set'}
                          >
                            <Icon name="bellRing" size={10} />
                            <span>Reminder</span>
                          </span>
                        )}
                        {message.expiresAt && (
                          <span className="message-timer-badge" aria-label="Disappearing message timer" title="Disappearing message">
                            <Icon name="timer" size={10} />
                            <span>{formatRemainingTime(message.expiresAt)}</span>
                          </span>
                        )}
                        {message.editedAt && (
                          <span className="message-edited-label" aria-label="Message edited">Edited</span>
                        )}
                        <time className="message-time">{formatTime(message.sentDate)}</time>
                        {outgoing && (() => {
                          const rawStatus: MessageStatus = message.status ?? 'read';
                          const status: MessageStatus = !readReceiptsEnabled && rawStatus === 'read' ? 'delivered' : rawStatus;
                          const statusLabel = status === 'sent' ? 'Sent' : status === 'delivered' ? 'Delivered' : 'Read';
                          return (
                            <span
                              className={`message-status ${status === 'read' ? 'message-status-read' : ''}`}
                              aria-label={`Message ${statusLabel.toLowerCase()}`}
                            >
                              <Icon name={status === 'sent' ? 'check' : 'checkDouble'} size={12} />
                              <span>{statusLabel}</span>
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {isTyping && (
              <div
                className="message-row message-incoming typing-row"
                role="status"
                aria-live="polite"
                aria-label={`${displayName} is typing`}
              >
                <div className="message-avatar-slot">
                  <Avatar name={displayName} avatarUrl={conversation.avatarUrl} />
                </div>
                <div className="message-content">
                  <div className="message-bubble bubble-incoming typing-bubble">
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="empty-conversation">
            <div className="empty-icon">
              <Icon name="message" size={24} />
            </div>
            <strong>Say hello</strong>
            <span>Your messages will appear here.</span>
          </div>
        )}
        <div ref={endRef} />
      </section>

      {showScrollBottom && (
        <button
          type="button"
          className="scroll-bottom-fab"
          onClick={onScrollToLatest}
          aria-label="Scroll to latest message"
          title="Jump to latest"
        >
          {unreadWhileScrolled > 0 && (
            <span className="scroll-bottom-badge">{unreadWhileScrolled}</span>
          )}
          <Icon name="arrowDown" size={16} />
        </button>
      )}
    </>
  );
}
