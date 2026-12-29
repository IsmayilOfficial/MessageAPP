import { ChatFolder, Conversation, ConversationFilter, UserProfile } from '../types/messages';
import { getContactDisplayName } from '../utils/contacts';
import { formatListTime } from '../utils/dateFormatting';
import { formatDurationLabel, getMessageSummary } from '../utils/messageFormatting';
import { Avatar, Icon } from './Icon';
import { PWAInstallButton } from './PWAInstallBanner';

const FILTER_OPTIONS: { id: ConversationFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'archived', label: 'Archived' },
];

interface SidebarProps {
  conversations: Conversation[];
  filteredConversations: Conversation[];
  activeId: string | null;
  drafts: Record<string, string>;
  typingByConversation: Record<string, boolean>;
  query: string;
  conversationFilter: ConversationFilter;
  folders: ChatFolder[];
  activeFolderId: string | null;
  scheduledCount: number;
  reminderCount: number;
  theme: 'light' | 'dark';
  hidePreviews: boolean;
  hasPasscode: boolean;
  userProfile: UserProfile;
  mobileChatOpen: boolean;
  contactsDialogOpen: boolean;
  sidebarMenuOpen: boolean;
  onSelectConversation: (id: string) => void;
  onChangeQuery: (query: string) => void;
  onChangeFilter: (filter: ConversationFilter) => void;
  onSelectFolder: (folderId: string | null) => void;
  onOpenFolders: () => void;
  onOpenGlobalSearch: () => void;
  onOpenScheduledManager: () => void;
  onOpenTemplates: () => void;
  onToggleTheme: () => void;
  onOpenContacts: () => void;
  onToggleSidebarMenu: () => void;
  onCloseSidebarMenu: () => void;
  onOpenNewContact: () => void;
  onOpenNewGroup: () => void;
  onOpenStarred: () => void;
  onOpenSettings: () => void;
  onOpenQuickSwitcher: () => void;
  onToggleHidePreviews: () => void;
  onLockNow: () => void;
  onRequestConfirm: (kind: 'reset-demo' | 'clear-all') => void;
}

export function Sidebar({
  conversations,
  filteredConversations,
  activeId,
  drafts,
  typingByConversation,
  query,
  conversationFilter,
  folders,
  activeFolderId,
  scheduledCount,
  reminderCount,
  theme,
  hidePreviews,
  hasPasscode,
  userProfile,
  mobileChatOpen,
  contactsDialogOpen,
  sidebarMenuOpen,
  onSelectConversation,
  onChangeQuery,
  onChangeFilter,
  onSelectFolder,
  onOpenFolders,
  onOpenGlobalSearch,
  onOpenScheduledManager,
  onOpenTemplates,
  onToggleTheme,
  onOpenContacts,
  onToggleSidebarMenu,
  onCloseSidebarMenu,
  onOpenNewContact,
  onOpenNewGroup,
  onOpenStarred,
  onOpenSettings,
  onOpenQuickSwitcher,
  onToggleHidePreviews,
  onLockNow,
  onRequestConfirm,
}: SidebarProps) {
  const folderById = new Map(folders.map((folder) => [folder.id, folder]));
  const totalQueued = scheduledCount + reminderCount;
  return (
    <aside className={`sidebar ${mobileChatOpen ? 'sidebar-hidden-mobile' : ''}`}>
      <div className="brand-row">
        <div className="brand-mark"><Icon name="message" size={21} /></div>
        <span className="brand-name">mellow<span>.</span></span>
        <div className="brand-actions" data-sidebar-menu-scope>
          <button
            type="button"
            className={`icon-button ${contactsDialogOpen ? 'attach-button-active' : ''}`}
            onClick={onOpenContacts}
            aria-label="Search and manage contacts"
            title="Contacts"
          >
            <Icon name="users" size={17} />
          </button>
          <button
            type="button"
            className={`icon-button ${sidebarMenuOpen ? 'attach-button-active' : ''}`}
            onClick={onToggleSidebarMenu}
            aria-label="Workspace menu and options"
            aria-expanded={sidebarMenuOpen}
            title="Workspace menu"
          >
            <Icon name="rotateCcw" size={17} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title="Toggle theme"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          {sidebarMenuOpen && (
            <div className="header-menu sidebar-header-menu" role="menu" aria-label="Workspace options">
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenNewGroup();
                }}
              >
                <Icon name="users" size={14} />
                <span>New group chat</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenGlobalSearch();
                }}
              >
                <Icon name="search" size={14} />
                <span>Global search</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenFolders();
                }}
              >
                <Icon name="folder" size={14} />
                <span>Manage folders</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenScheduledManager();
                }}
              >
                <Icon name="clock" size={14} />
                <span className="menu-item-row">
                  <span>Scheduled &amp; reminders</span>
                  {totalQueued > 0 && <span className="menu-count-badge tabular-nums">{totalQueued}</span>}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenTemplates();
                }}
              >
                <Icon name="zap" size={14} />
                <span>Quick-reply templates</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenStarred();
                }}
              >
                <Icon name="star" size={14} />
                <span>Starred messages</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onOpenSettings();
                }}
              >
                <Icon name="settings" size={14} />
                <span>Profile &amp; settings</span>
              </button>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={hidePreviews}
                className="header-menu-item"
                onClick={() => {
                  onToggleHidePreviews();
                  onCloseSidebarMenu();
                }}
              >
                <Icon name={hidePreviews ? 'eye' : 'eyeOff'} size={14} />
                <span>{hidePreviews ? 'Show message previews' : 'Hide message previews'}</span>
              </button>
              {hasPasscode && (
                <button
                  type="button"
                  role="menuitem"
                  className="header-menu-item"
                  onClick={() => {
                    onCloseSidebarMenu();
                    onLockNow();
                  }}
                >
                  <Icon name="lock" size={14} />
                  <span>Lock app now</span>
                </button>
              )}
              <PWAInstallButton compact />
              <div className="header-menu-divider" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="header-menu-item"
                onClick={() => {
                  onCloseSidebarMenu();
                  onRequestConfirm('reset-demo');
                }}
              >
                <Icon name="rotateCcw" size={14} />
                <span>Reset demo data</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="header-menu-item header-menu-item-danger"
                onClick={() => {
                  onCloseSidebarMenu();
                  onRequestConfirm('clear-all');
                }}
                disabled={conversations.length === 0}
              >
                <Icon name="trash" size={14} />
                <span>Clear all history</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <button type="button" className="new-message-button" onClick={onOpenNewContact}>
        <Icon name="plus" size={17} /> New message
      </button>

      <div className="sidebar-section-heading">
        <span>MESSAGES</span>
        <span className="conversation-count">{filteredConversations.length}</span>
      </div>

      <label className="search-box">
        <Icon name="search" size={17} />
        <input
          value={query}
          onChange={(event) => onChangeQuery(event.target.value)}
          placeholder="Search messages..."
          aria-label="Search messages"
        />
        {query ? (
          <button type="button" className="clear-search" onClick={() => onChangeQuery('')} aria-label="Clear search">
            ×
          </button>
        ) : (
          <button
            type="button"
            className="search-kbd-trigger"
            onClick={(event) => {
              event.preventDefault();
              onOpenQuickSwitcher();
            }}
            aria-label="Open quick switcher"
            title="Quick switcher (Cmd/Ctrl + K)"
          >
            ⌘K
          </button>
        )}
      </label>

      <div className="conversation-filter-bar" role="tablist" aria-label="Filter conversations">
        {FILTER_OPTIONS.map((option) => {
          const active = conversationFilter === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`conversation-filter-tab ${active ? 'conversation-filter-tab-active' : ''}`}
              onClick={() => onChangeFilter(option.id)}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {folders.length > 0 && (
        <div className="folder-chip-bar" role="group" aria-label="Filter by folder">
          <button
            type="button"
            className={`folder-chip ${activeFolderId === null ? 'folder-chip-active' : ''}`}
            onClick={() => onSelectFolder(null)}
            aria-pressed={activeFolderId === null}
          >
            All
          </button>
          {folders.map((folder) => {
            const active = activeFolderId === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                className={`folder-chip ${active ? 'folder-chip-active' : ''}`}
                onClick={() => onSelectFolder(active ? null : folder.id)}
                aria-pressed={active}
              >
                <span className="folder-dot" style={{ backgroundColor: folder.color }} aria-hidden="true" />
                <span>{folder.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="folder-chip folder-chip-add"
            onClick={onOpenFolders}
            aria-label="Manage chat folders"
            title="Manage folders"
          >
            <Icon name="plus" size={12} />
          </button>
        </div>
      )}

      <div className="conversation-list">
        {filteredConversations.length ? (
          filteredConversations.map((conversation) => {
            const displayName = getContactDisplayName(conversation);
            const lastMessage = conversation.messages[conversation.messages.length - 1];
            const selected = conversation.id === activeId;
            const contactTyping = !conversation.blocked && Boolean(typingByConversation[conversation.id]);
            const unreadCount = conversation.unreadCount ?? 0;

            return (
              <button
                key={conversation.id}
                type="button"
                className={`conversation-item ${selected ? 'conversation-active' : ''}`}
                onClick={() => onSelectConversation(conversation.id)}
              >
                <Avatar name={displayName} avatarUrl={conversation.avatarUrl} />
                <span className="conversation-copy">
                  <span className="conversation-topline">
                    <span className="conversation-title-group">
                      <strong>{displayName}</strong>
                      {(conversation.folderIds ?? []).length > 0 && (
                        <span className="folder-dot-row" aria-hidden="true">
                          {(conversation.folderIds ?? []).slice(0, 3).map((fid) => {
                            const folder = folderById.get(fid);
                            if (!folder) return null;
                            return (
                              <span
                                key={fid}
                                className="folder-dot"
                                style={{ backgroundColor: folder.color }}
                                title={folder.name}
                              />
                            );
                          })}
                        </span>
                      )}
                      {conversation.pinned && (
                        <span className="conversation-pin-icon" title="Pinned" aria-label="Pinned">
                          <Icon name="pin" size={11} />
                        </span>
                      )}
                      {conversation.muted && (
                        <span className="conversation-muted-icon" title="Muted" aria-label="Muted">
                          <Icon name="bellOff" size={11} />
                        </span>
                      )}
                      {conversation.blocked && (
                        <span className="conversation-blocked-icon" title="Blocked user" aria-label="Blocked user">
                          <Icon name="ban" size={11} />
                        </span>
                      )}
                    </span>
                    <time>{formatListTime(lastMessage?.sentDate)}</time>
                  </span>
                  <span className="conversation-bottomline">
                    <span
                      className={`conversation-preview ${contactTyping ? 'conversation-preview-typing' : ''} ${
                        unreadCount > 0 ? 'conversation-preview-unread' : ''
                      }`}
                    >
                      {conversation.blocked ? (
                        'Blocked · Messages paused'
                      ) : contactTyping ? (
                        'Typing...'
                      ) : hidePreviews ? (
                        <span className="conversation-preview-hidden">
                          {drafts[conversation.id]?.trim() && !selected
                            ? 'Draft hidden'
                            : lastMessage
                              ? 'Message hidden'
                              : 'Start a conversation'}
                        </span>
                      ) : drafts[conversation.id]?.trim() && !selected ? (
                        <>
                          <span className="conversation-draft-prefix">Draft: </span>
                          {drafts[conversation.id].trim()}
                        </>
                      ) : lastMessage?.voiceNote ? (
                        lastMessage.text
                          ? `🎤 ${getMessageSummary(lastMessage)}`
                          : `🎤 Voice note (${formatDurationLabel(lastMessage.voiceNote.durationSec)})`
                      ) : lastMessage?.photo ? (
                        lastMessage.text ? `📷 ${getMessageSummary(lastMessage)}` : '📷 Photo'
                      ) : lastMessage?.file ? (
                        lastMessage.text
                          ? `📎 ${getMessageSummary(lastMessage)}`
                          : `📎 ${lastMessage.file.name}`
                      ) : lastMessage ? (
                        getMessageSummary(lastMessage)
                      ) : (
                        'Start a conversation'
                      )}
                    </span>
                    {unreadCount > 0 && (
                      <span
                        className={`conversation-unread-badge ${
                          conversation.muted ? 'conversation-unread-badge-muted' : ''
                        }`}
                        aria-label={`${unreadCount} unread${conversation.muted ? ' (muted)' : ''}`}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })
        ) : (
          <div className="empty-search">
            {query.trim()
              ? 'No conversations match your search.'
              : conversationFilter === 'unread'
                ? 'No unread conversations.'
                : conversationFilter === 'pinned'
                  ? 'No pinned conversations.'
                  : conversationFilter === 'archived'
                    ? 'No archived conversations.'
                    : 'No conversations found.'}
          </div>
        )}
      </div>

      <button
        type="button"
        className="sidebar-footer sidebar-footer-btn"
        onClick={onOpenSettings}
        aria-label="Open profile and settings"
        title="Profile & settings"
      >
        <Avatar name={userProfile.displayName} avatarUrl={userProfile.avatarUrl} />
        <div className="profile-copy">
          <strong>{userProfile.displayName}</strong>
          <span>{userProfile.statusText}</span>
        </div>
        <span className="profile-settings-icon" aria-hidden="true">
          <Icon name="settings" size={16} />
        </span>
      </button>
    </aside>
  );
}
