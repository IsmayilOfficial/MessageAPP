import { ChangeEvent, useRef } from 'react';
import { DISAPPEARING_OPTIONS, formatDisappearingShort } from '../data/productivity';
import { CHAT_WALLPAPERS, ChatWallpaperId } from '../data/wallpapers';
import { Conversation, DisappearingDurationSec } from '../types/messages';
import { ContactProfile } from '../utils/contacts';
import { downloadConversationExport } from '../utils/exportConversation';
import { readImageAsOptimizedBlob, saveMediaBlob } from '../utils/mediaStore';
import { Avatar, Icon } from './Icon';

interface ChatHeaderProps {
  conversation: Conversation;
  displayName: string;
  profile: ContactProfile | null;
  selfSenderId: string;
  selfDisplayName: string;
  isTyping: boolean;
  readReceiptsEnabled: boolean;
  wallpaper: ChatWallpaperId;
  customWallpaperUrl?: string;
  hasCustomWallpaper: boolean;
  globalWallpaper: ChatWallpaperId;
  chatSearchOpen: boolean;
  sharedDrawerOpen: boolean;
  wallpaperMenuOpen: boolean;
  headerMenuOpen: boolean;
  onMobileBack: () => void;
  onOpenIdentity: () => void;
  onToggleSearch: () => void;
  onToggleSharedDrawer: () => void;
  onToggleWallpaperMenu: () => void;
  onToggleHeaderMenu: () => void;
  onCloseHeaderMenu: () => void;
  onSetConversationWallpaper: (wallpaper: ChatWallpaperId | null) => void;
  onSetConversationCustomWallpaper: (url: string | null) => void;
  onResetGlobalWallpaper: () => void;
  onApplyWallpaperToAll: (wallpaper: ChatWallpaperId) => void;
  onOpenContacts: () => void;
  onTogglePin: () => void;
  onToggleUnread: () => void;
  onOpenSearch: () => void;
  onToggleMute: () => void;
  onToggleArchive: () => void;
  onToggleReadReceipts: () => void;
  onToggleBlock: () => void;
  onClearMessages: () => void;
  onDeleteChat: () => void;
  onChangeDisappearingDuration: (duration: DisappearingDurationSec) => void;
  onOpenFolders: () => void;
  onOpenScheduledManager: () => void;
}

export function ChatHeader({
  conversation,
  displayName,
  profile,
  selfSenderId,
  selfDisplayName,
  isTyping,
  readReceiptsEnabled,
  wallpaper,
  customWallpaperUrl,
  hasCustomWallpaper,
  globalWallpaper,
  chatSearchOpen,
  sharedDrawerOpen,
  wallpaperMenuOpen,
  headerMenuOpen,
  onMobileBack,
  onOpenIdentity,
  onToggleSearch,
  onToggleSharedDrawer,
  onToggleWallpaperMenu,
  onToggleHeaderMenu,
  onCloseHeaderMenu,
  onSetConversationWallpaper,
  onSetConversationCustomWallpaper,
  onResetGlobalWallpaper,
  onApplyWallpaperToAll,
  onOpenContacts,
  onTogglePin,
  onToggleUnread,
  onOpenSearch,
  onToggleMute,
  onToggleArchive,
  onToggleReadReceipts,
  onToggleBlock,
  onClearMessages,
  onDeleteChat,
  onChangeDisappearingDuration,
  onOpenFolders,
  onOpenScheduledManager,
}: ChatHeaderProps) {
  const timerShort = formatDisappearingShort(conversation.disappearingDurationSec);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  const handleWallpaperUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const blob = await readImageAsOptimizedBlob(file, 1600);
    const url = await saveMediaBlob(blob);
    onSetConversationCustomWallpaper(url);
  };

  return (
    <header className="chat-header">
      <button
        type="button"
        className="icon-button mobile-back"
        onClick={onMobileBack}
        aria-label="Back to conversations"
      >
        <Icon name="back" />
      </button>
      <button
        type="button"
        className="chat-header-identity"
        onClick={onOpenIdentity}
        aria-label={
          conversation.isGroup
            ? `Manage group ${displayName}`
            : `View contact details for ${displayName}`
        }
        title={conversation.isGroup ? 'Manage group & members' : 'View contact details'}
      >
        <Avatar name={displayName} avatarUrl={conversation.avatarUrl} />
        <div className="chat-header-copy">
          <h1>{displayName}</h1>
          <p>
            <span className={`status-dot ${conversation.blocked ? 'status-dot-blocked' : ''}`} />
            <span>
              {conversation.blocked
                ? 'Blocked user'
                : isTyping
                  ? 'Typing...'
                  : conversation.isGroup
                    ? `${conversation.members?.length ?? 0} members${conversation.muted ? ' · Muted' : ''}`
                    : conversation.muted
                      ? 'Muted · Conversation'
                      : conversation.archived
                        ? 'Archived conversation'
                        : profile?.hasNickname
                          ? `${profile.originalName} · Conversation`
                          : 'Conversation'}
              {!conversation.blocked && timerShort ? ` · ${timerShort} timer` : ''}
            </span>
          </p>
        </div>
      </button>
      <div className="chat-header-actions" data-header-menu-scope>
        {timerShort && (
          <span className="header-timer-badge" title={`Disappearing messages: ${timerShort}`}>
            <Icon name="timer" size={12} />
            <span>{timerShort}</span>
          </span>
        )}
        <span className="local-badge">LOCAL CHAT</span>
        <button
          type="button"
          className={`icon-button ${chatSearchOpen ? 'attach-button-active' : ''}`}
          onClick={onToggleSearch}
          aria-label="Search in conversation"
          aria-expanded={chatSearchOpen}
          title="Search in conversation"
        >
          <Icon name="search" size={17} />
        </button>
        <button
          type="button"
          className={`icon-button ${sharedDrawerOpen ? 'attach-button-active' : ''}`}
          onClick={onToggleSharedDrawer}
          aria-label="Toggle shared media panel"
          aria-expanded={sharedDrawerOpen}
          title="Shared photos, files, voice, links & pinned"
        >
          <Icon name="layoutPanel" size={17} />
        </button>
        <div className="wallpaper-scope" data-wallpaper-scope>
          <button
            type="button"
            className={`icon-button ${wallpaperMenuOpen ? 'attach-button-active' : ''}`}
            onClick={onToggleWallpaperMenu}
            aria-label="Customize chat wallpaper"
            aria-expanded={wallpaperMenuOpen}
            title="Chat wallpaper"
          >
            <Icon name="palette" size={17} />
          </button>
          {wallpaperMenuOpen && (
            <div className="wallpaper-popover" role="dialog" aria-label="Chat wallpaper">
              <div className="wallpaper-popover-header">
                <span>{hasCustomWallpaper ? 'This chat wallpaper' : 'Chat wallpaper'}</span>
                {(hasCustomWallpaper || globalWallpaper !== 'default') && (
                  <button
                    type="button"
                    className="wallpaper-reset-btn"
                    onClick={() => {
                      if (hasCustomWallpaper) {
                        onSetConversationWallpaper(null);
                      } else {
                        onResetGlobalWallpaper();
                      }
                    }}
                  >
                    {hasCustomWallpaper ? 'Use default' : 'Reset'}
                  </button>
                )}
              </div>
              <div className="wallpaper-section">
                <span className="wallpaper-section-title">Colors</span>
                <div className="wallpaper-grid">
                  {CHAT_WALLPAPERS.filter((item) => item.kind === 'color').map((preset) => {
                    const active = wallpaper === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`wallpaper-option ${active ? 'wallpaper-option-active' : ''}`}
                        onClick={() => onSetConversationWallpaper(preset.id)}
                        aria-pressed={active}
                      >
                        <span className="wallpaper-swatch" data-wallpaper={preset.id}>
                          {active && <Icon name="check" size={13} />}
                        </span>
                        <span className="wallpaper-label">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="wallpaper-section">
                <span className="wallpaper-section-title">Patterns</span>
                <div className="wallpaper-grid wallpaper-grid-patterns">
                  {CHAT_WALLPAPERS.filter((item) => item.kind === 'pattern').map((preset) => {
                    const active = wallpaper === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`wallpaper-option ${active ? 'wallpaper-option-active' : ''}`}
                        onClick={() => onSetConversationWallpaper(preset.id)}
                        aria-pressed={active}
                      >
                        <span className="wallpaper-swatch" data-wallpaper={preset.id}>
                          {active && <Icon name="check" size={13} />}
                        </span>
                        <span className="wallpaper-label">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="wallpaper-section">
                <span className="wallpaper-section-title">Custom photo</span>
                <div className="wallpaper-custom-actions">
                  <button
                    type="button"
                    className="wallpaper-apply-all-btn"
                    onClick={() => wallpaperInputRef.current?.click()}
                  >
                    {customWallpaperUrl ? 'Change wallpaper photo' : 'Upload wallpaper photo'}
                  </button>
                  {customWallpaperUrl && (
                    <button
                      type="button"
                      className="wallpaper-reset-btn"
                      onClick={() => onSetConversationCustomWallpaper(null)}
                    >
                      Remove
                    </button>
                  )}
                  <input
                    ref={wallpaperInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => { void handleWallpaperUpload(event); }}
                    tabIndex={-1}
                  />
                </div>
              </div>
              {hasCustomWallpaper && !customWallpaperUrl && (
                <div className="wallpaper-footer-action">
                  <button
                    type="button"
                    className="wallpaper-apply-all-btn"
                    onClick={() => onApplyWallpaperToAll(wallpaper)}
                  >
                    Apply to all chats
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          className={`icon-button ${headerMenuOpen ? 'attach-button-active' : ''}`}
          onClick={onToggleHeaderMenu}
          aria-label="Conversation options"
          aria-expanded={headerMenuOpen}
          title="Conversation options"
        >
          <Icon name="more" />
        </button>
        {headerMenuOpen && (
          <div className="header-menu" role="menu" aria-label="Conversation options">
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={onOpenContacts}
            >
              <Icon name="users" size={14} />
              <span>{conversation.isGroup ? 'Group & members' : 'Contact details'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                onCloseHeaderMenu();
                onToggleSharedDrawer();
              }}
            >
              <Icon name="layoutPanel" size={14} />
              <span>{sharedDrawerOpen ? 'Hide shared media' : 'Shared media & links'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                onCloseHeaderMenu();
                onToggleWallpaperMenu();
              }}
            >
              <Icon name="palette" size={14} />
              <span>Chat wallpaper</span>
            </button>
            {!conversation.archived && (
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={onTogglePin}
              >
                <Icon name="pin" size={14} />
                <span>{conversation.pinned ? 'Unpin chat' : 'Pin chat'}</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={onToggleUnread}
            >
              <Icon name="mail" size={14} />
              <span>{(conversation.unreadCount ?? 0) > 0 ? 'Mark as read' : 'Mark as unread'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                onCloseHeaderMenu();
                onOpenSearch();
              }}
            >
              <Icon name="search" size={14} />
              <span>Search in chat</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={onToggleMute}
            >
              <Icon name={conversation.muted ? 'bell' : 'bellOff'} size={14} />
              <span>{conversation.muted ? 'Unmute notifications' : 'Mute notifications'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={onToggleArchive}
            >
              <Icon name="archive" size={14} />
              <span>{conversation.archived ? 'Unarchive chat' : 'Archive chat'}</span>
            </button>
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={readReceiptsEnabled}
              className="header-menu-item header-menu-toggle"
              onClick={onToggleReadReceipts}
            >
              <span className="header-menu-item-label">
                <Icon name="checkDouble" size={14} />
                <span>Read receipts</span>
              </span>
              <span className={`menu-switch ${readReceiptsEnabled ? 'menu-switch-on' : ''}`} aria-hidden="true">
                <span className="menu-switch-thumb" />
              </span>
            </button>
            <div className="header-menu-timer-section" role="group" aria-label="Disappearing messages">
              <div className="header-menu-timer-head">
                <Icon name="timer" size={13} />
                <span>Disappearing messages</span>
              </div>
              <div className="header-menu-timer-grid">
                {DISAPPEARING_OPTIONS.map((opt) => {
                  const selected = (conversation.disappearingDurationSec ?? 0) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`header-timer-chip ${selected ? 'header-timer-chip-active' : ''}`}
                      onClick={() => onChangeDisappearingDuration(opt.value)}
                      aria-pressed={selected}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                onCloseHeaderMenu();
                onOpenFolders();
              }}
            >
              <Icon name="folder" size={14} />
              <span>Folders</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                onCloseHeaderMenu();
                onOpenScheduledManager();
              }}
            >
              <Icon name="clock" size={14} />
              <span>Scheduled &amp; reminders</span>
            </button>
            <div className="header-menu-divider" role="separator" />
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                downloadConversationExport(conversation, 'txt', selfSenderId, selfDisplayName);
                onCloseHeaderMenu();
              }}
            >
              <Icon name="fileText" size={14} />
              <span>Export as text (.txt)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                downloadConversationExport(conversation, 'md', selfSenderId, selfDisplayName);
                onCloseHeaderMenu();
              }}
            >
              <Icon name="fileText" size={14} />
              <span>Export as Markdown (.md)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                downloadConversationExport(conversation, 'html', selfSenderId, selfDisplayName);
                onCloseHeaderMenu();
              }}
            >
              <Icon name="printer" size={14} />
              <span>Printable transcript (.html)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              onClick={() => {
                downloadConversationExport(conversation, 'json', selfSenderId, selfDisplayName);
                onCloseHeaderMenu();
              }}
            >
              <Icon name="download" size={14} />
              <span>Export as JSON (.json)</span>
            </button>
            <div className="header-menu-divider" role="separator" />
            {!conversation.isGroup && (
              <button
                type="button"
                role="menuitem"
                className={`header-menu-item ${!conversation.blocked ? 'header-menu-item-danger' : ''}`}
                onClick={() => {
                  onToggleBlock();
                  onCloseHeaderMenu();
                }}
              >
                <Icon name={conversation.blocked ? 'check' : 'ban'} size={14} />
                <span>{conversation.blocked ? 'Unblock user' : 'Block user'}</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              disabled={conversation.messages.length === 0}
              onClick={() => {
                onCloseHeaderMenu();
                onClearMessages();
              }}
            >
              <Icon name="rotateCcw" size={14} />
              <span>Clear messages</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item header-menu-item-danger"
              onClick={() => {
                onCloseHeaderMenu();
                onDeleteChat();
              }}
            >
              <Icon name="trash" size={14} />
              <span>{conversation.isGroup ? 'Delete group' : 'Delete chat'}</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
