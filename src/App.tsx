import { ChangeEvent, ClipboardEvent, DragEvent, FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ChatComposer } from './components/ChatComposer';
import { ChatHeader } from './components/ChatHeader';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ContactManagerDialog } from './components/ContactManagerDialog';
import { FilePreviewModal } from './components/FilePreviewModal';
import { FoldersModal } from './components/FoldersModal';
import { ForwardMessageDialog } from './components/ForwardMessageDialog';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { GroupChatDialog } from './components/GroupChatDialog';
import { Icon } from './components/Icon';
import { MessageList } from './components/MessageList';
import { NewContactDialog, NewContactInput } from './components/NewContactDialog';
import { PasscodeLockScreen } from './components/PasscodeLockScreen';
import { LightboxPhotoItem, PhotoLightbox } from './components/PhotoLightbox';
import { PollCreatorModal } from './components/PollCreatorModal';
import { OfflineBanner } from './components/PWAInstallBanner';
import { QuickSwitcherModal } from './components/QuickSwitcherModal';
import { RemindMeModal } from './components/RemindMeModal';
import { ScheduledManagerModal } from './components/ScheduledManagerModal';
import { SettingsDialog } from './components/SettingsDialog';
import { SharedMediaDrawer } from './components/SharedMediaDrawer';
import { Sidebar } from './components/Sidebar';
import { StarredMessagesDialog } from './components/StarredMessagesDialog';
import { TemplatesModal } from './components/TemplatesModal';
import { AccentColor, MessageDensity } from './data/accents';
import { currentUser, initialConversations } from './data/initialMessages';
import {
  collectReferencedMediaRefs,
  DEFAULT_FOLDERS,
  DEFAULT_TEMPLATES,
  formatDisappearingShort,
} from './data/productivity';
import { ChatWallpaperId, isValidWallpaperId } from './data/wallpapers';
import { useMediaUrl } from './hooks/useMediaUrl';
import { useVoiceRecorderAndPlayer } from './hooks/useVoiceRecorderAndPlayer';
import {
  ChatFolder,
  ChatMessage,
  Conversation,
  ConversationFilter,
  DisappearingDurationSec,
  FileAttachment,
  GroupMember,
  MessageReminder,
  MessageTemplate,
  PasscodeConfig,
  PhotoAttachment,
  PollAttachment,
  ReplyReference,
  ScheduledMessage,
  UserProfile,
} from './types/messages';
import { getContactDisplayName, getContactProfile } from './utils/contacts';
import { parseLocalDateTimeInput, toLocalDateTimeInputValue } from './utils/dateFormatting';
import { downloadFullBackup, FullBackupPayload } from './utils/exportConversation';
import { createFileAttachmentFromFile } from './utils/fileAttachments';
import {
  clearAllMediaBlobs,
  exportMediaAwareData,
  readImageAsOptimizedBlob,
  restoreMediaToIdb,
  saveMediaBlob,
} from './utils/mediaStore';
import { playMessageChime } from './utils/sound';
import {
  ACCENT_KEY,
  CUSTOM_WALLPAPER_KEY,
  DENSITY_KEY,
  DRAFTS_STORAGE_KEY,
  FOLDERS_STORAGE_KEY,
  HIDE_PREVIEWS_KEY,
  PASSCODE_KEY,
  PROFILE_STORAGE_KEY,
  READ_RECEIPTS_KEY,
  readAccent,
  readConversations,
  readCustomWallpaperUrl,
  readDensity,
  readDrafts,
  readFolders,
  readHidePreviews,
  readPasscodeConfig,
  readProfile,
  readReadReceipts,
  readReminders,
  readScheduledMessages,
  readSoundEnabled,
  readTemplates,
  readTheme,
  readWallpaper,
  REMINDERS_STORAGE_KEY,
  SCHEDULED_STORAGE_KEY,
  SOUND_KEY,
  STORAGE_KEY,
  TEMPLATES_STORAGE_KEY,
  THEME_KEY,
  WALLPAPER_KEY,
} from './utils/storage';

function createContactReply(
  userText: string,
  hasPhoto: boolean,
  hasVoiceNote: boolean,
  hasFile: boolean,
): string {
  const lower = userText.trim().toLowerCase();
  if (hasFile && !lower) {
    return 'Got the file — I will take a look at it shortly!';
  }
  if (hasFile) {
    return 'Thanks for sending that file along with your note!';
  }
  if (hasVoiceNote && !lower) {
    const voiceReplies = [
      'Got your voice note — loud and clear!',
      'Just listened to your voice message, thanks!',
      'Heard you! Totally makes sense.',
    ];
    return voiceReplies[Math.floor(Date.now() / 1000) % voiceReplies.length];
  }
  if (hasVoiceNote) {
    return 'Thanks for the voice note and message!';
  }
  if (hasPhoto && !lower) {
    const photoReplies = [
      'Great shot! Looks awesome.',
      'Love that photo — thanks for sharing!',
      'Whoa, really nice view!',
    ];
    return photoReplies[Math.floor(Date.now() / 1000) % photoReplies.length];
  }
  if (hasPhoto) {
    return 'Nice photo! Thanks for sending that over.';
  }
  if (/\b(hi|hello|hey|yo|hiya)\b/.test(lower)) {
    return 'Hey! Good to hear from you — how are things going?';
  }
  if (/\b(bye|see ya|later|goodnight|gn)\b/.test(lower)) {
    return 'Talk soon! Take care.';
  }
  if (/\b(thanks|thank you|thx)\b/.test(lower)) {
    return 'Anytime! Let me know if you need anything else.';
  }
  if (lower.includes('?')) {
    return 'Good question — let me check on that and get right back to you.';
  }
  const replies = [
    'Got it, makes total sense!',
    'Sounds good to me 👍',
    'Nice — thanks for the update!',
    'Totally agree with that.',
  ];
  return replies[userText.length % replies.length];
}

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>(readConversations);
  const [scheduledMessages, setScheduledMessages] = useState<ScheduledMessage[]>(readScheduledMessages);
  const [folders, setFolders] = useState<ChatFolder[]>(readFolders);
  const [templates, setTemplates] = useState<MessageTemplate[]>(readTemplates);
  const [reminders, setReminders] = useState<MessageReminder[]>(readReminders);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(
    () => conversations.find((item) => !item.archived)?.id ?? conversations[0]?.id ?? null,
  );
  const [query, setQuery] = useState('');
  const [conversationFilter, setConversationFilter] = useState<ConversationFilter>('all');
  const [drafts, setDrafts] = useState<Record<string, string>>(readDrafts);
  const [draft, setDraft] = useState(() => {
    const initialDrafts = readDrafts();
    const initialActiveId = conversations.find((item) => !item.archived)?.id ?? conversations[0]?.id ?? null;
    return initialActiveId ? (initialDrafts[initialActiveId] ?? '') : '';
  });
  const [userProfile, setUserProfile] = useState<UserProfile>(readProfile);
  const [theme, setTheme] = useState<'light' | 'dark'>(readTheme);
  const [accent, setAccent] = useState<AccentColor>(readAccent);
  const [density, setDensity] = useState<MessageDensity>(readDensity);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(readSoundEnabled);
  const [wallpaper, setWallpaper] = useState<ChatWallpaperId>(readWallpaper);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | undefined>(readCustomWallpaperUrl);
  const [hidePreviews, setHidePreviews] = useState<boolean>(readHidePreviews);
  const [passcodeConfig, setPasscodeConfig] = useState<PasscodeConfig | null>(readPasscodeConfig);
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(readPasscodeConfig()));
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState<boolean>(readReadReceipts);

  const [wallpaperMenuOpen, setWallpaperMenuOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [foldersModalOpen, setFoldersModalOpen] = useState(false);
  const [scheduledManagerOpen, setScheduledManagerOpen] = useState(false);
  const [scheduledManagerTab, setScheduledManagerTab] = useState<'scheduled' | 'reminders'>('scheduled');
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [remindMessage, setRemindMessage] = useState<ChatMessage | null>(null);
  const [sharedDrawerOpen, setSharedDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [groupDialogMode, setGroupDialogMode] = useState<'create' | 'manage' | null>(null);
  const [starredOpen, setStarredOpen] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [bulkForwardingMessages, setBulkForwardingMessages] = useState<ChatMessage[]>([]);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [unreadWhileScrolled, setUnreadWhileScrolled] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false);
  const [contactsDialogOpen, setContactsDialogOpen] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [typingByConversation, setTypingByConversation] = useState<Record<string, boolean>>({});
  const [photoTrayOpen, setPhotoTrayOpen] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<PhotoAttachment | null>(null);
  const [pendingFile, setPendingFile] = useState<FileAttachment | null>(null);
  const [lightboxState, setLightboxState] = useState<{ items: LightboxPhotoItem[]; index: number } | null>(null);
  const [previewFile, setPreviewFile] = useState<FileAttachment | null>(null);
  const [schedulePopoverOpen, setSchedulePopoverOpen] = useState(false);
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [scheduleInputValue, setScheduleInputValue] = useState<string>(() => {
    const defaultDate = new Date(Date.now() + 15 * 60 * 1000);
    defaultDate.setSeconds(0, 0);
    return toLocalDateTimeInputValue(defaultDate);
  });
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [pinnedDrawerOpen, setPinnedDrawerOpen] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [openMessageMenuId, setOpenMessageMenuId] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<{ conversationId: string; ref: ReplyReference } | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ messageId: string; text: string } | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);
  const [newContactDialogOpen, setNewContactDialogOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'clear-all' | 'delete-chat' | 'reset-demo' | 'clear-chat-messages';
    conversationId?: string;
    contactName?: string;
  } | null>(null);
  const [unreadMarker, setUnreadMarker] = useState<{ conversationId: string; firstUnreadMessageId: string } | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const dragCounterRef = useRef(0);
  const messageScrollRef = useRef<HTMLElement>(null);
  const isNearBottomRef = useRef(true);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);
  const chatSearchInputRef = useRef<HTMLInputElement>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);
  const attachmentFileInputRef = useRef<HTMLInputElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const replyTimersRef = useRef<Record<string, number[]>>({});
  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;
  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;
  const readReceiptsRef = useRef(readReceiptsEnabled);
  readReceiptsRef.current = readReceiptsEnabled;

  const voice = useVoiceRecorderAndPlayer({
    onBeforeRecord: () => {
      setPhotoTrayOpen(false);
      setEmojiPickerOpen(false);
    },
  });

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      Object.values(replyTimersRef.current).forEach((ids) =>
        ids.forEach((timerId) => window.clearTimeout(timerId)),
      );
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); } catch { /* Storage is optional. */ }
  }, [conversations]);

  useEffect(() => {
    try { localStorage.setItem(SCHEDULED_STORAGE_KEY, JSON.stringify(scheduledMessages)); } catch { /* Storage is optional. */ }
  }, [scheduledMessages]);

  useEffect(() => {
    try { localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(folders)); } catch { /* Storage is optional. */ }
  }, [folders]);

  useEffect(() => {
    try { localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates)); } catch { /* Storage is optional. */ }
  }, [templates]);

  useEffect(() => {
    try { localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders)); } catch { /* Storage is optional. */ }
  }, [reminders]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Storage is optional. */ }
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem(WALLPAPER_KEY, wallpaper); } catch { /* Storage is optional. */ }
  }, [wallpaper]);

  useEffect(() => {
    try { localStorage.setItem(READ_RECEIPTS_KEY, String(readReceiptsEnabled)); } catch { /* Storage is optional. */ }
  }, [readReceiptsEnabled]);

  useEffect(() => {
    try { localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(userProfile)); } catch { /* Storage is optional. */ }
  }, [userProfile]);

  useEffect(() => {
    try { localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts)); } catch { /* Storage is optional. */ }
  }, [drafts]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try { localStorage.setItem(ACCENT_KEY, accent); } catch { /* Storage is optional. */ }
  }, [accent]);

  useEffect(() => {
    document.documentElement.dataset.density = density;
    try { localStorage.setItem(DENSITY_KEY, density); } catch { /* Storage is optional. */ }
  }, [density]);

  useEffect(() => {
    try { localStorage.setItem(SOUND_KEY, String(soundEnabled)); } catch { /* Storage is optional. */ }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      if (customWallpaperUrl) {
        localStorage.setItem(CUSTOM_WALLPAPER_KEY, customWallpaperUrl);
      } else {
        localStorage.removeItem(CUSTOM_WALLPAPER_KEY);
      }
    } catch { /* Storage is optional. */ }
  }, [customWallpaperUrl]);

  useEffect(() => {
    try { localStorage.setItem(HIDE_PREVIEWS_KEY, String(hidePreviews)); } catch { /* Storage is optional. */ }
  }, [hidePreviews]);

  useEffect(() => {
    try {
      if (passcodeConfig) {
        localStorage.setItem(PASSCODE_KEY, JSON.stringify(passcodeConfig));
      } else {
        localStorage.removeItem(PASSCODE_KEY);
      }
    } catch { /* Storage is optional. */ }
  }, [passcodeConfig]);

  useEffect(() => {
    if (!passcodeConfig || passcodeConfig.autoLockMinutes === 0 || isLocked) return;
    let idleTimer: number | null = null;
    const timeoutMs = passcodeConfig.autoLockMinutes * 60 * 1000;
    const resetTimer = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => setIsLocked(true), timeoutMs);
    };
    resetTimer();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'mousemove', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [passcodeConfig, isLocked]);

  const filteredConversationsRef = useRef<Conversation[]>([]);
  const selectConversationRef = useRef<(id: string) => void>(() => {});

  useEffect(() => {
    const handleGlobalShortcuts = (event: globalThis.KeyboardEvent) => {
      if (isLocked) return;
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'l') {
        if (passcodeConfig) {
          event.preventDefault();
          setIsLocked(true);
        }
        return;
      }
      if (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        const list = filteredConversationsRef.current;
        if (list.length === 0) return;
        event.preventDefault();
        const currentIdx = list.findIndex((c) => c.id === activeIdRef.current);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = currentIdx === -1
          ? 0
          : (currentIdx + step + list.length) % list.length;
        selectConversationRef.current(list[nextIdx].id);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setHeaderMenuOpen(false);
        setSidebarMenuOpen(false);
        setWallpaperMenuOpen(false);
        setEmojiPickerOpen(false);
        setQuickSwitcherOpen((open) => !open);
      } else if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setHeaderMenuOpen(false);
        setSidebarMenuOpen(false);
        setWallpaperMenuOpen(false);
        setEmojiPickerOpen(false);
        setQuickSwitcherOpen(false);
        setGlobalSearchOpen((open) => !open);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        if (activeIdRef.current && !contactsDialogOpen && !settingsOpen && !quickSwitcherOpen && !globalSearchOpen) {
          event.preventDefault();
          setChatSearchOpen(true);
          window.requestAnimationFrame(() => chatSearchInputRef.current?.focus());
        }
      }
    };
    document.addEventListener('keydown', handleGlobalShortcuts);
    return () => document.removeEventListener('keydown', handleGlobalShortcuts);
  }, [contactsDialogOpen, settingsOpen, quickSwitcherOpen, globalSearchOpen, isLocked, passcodeConfig]);

  const showToast = (message: string, actionLabel?: string, onAction?: () => void) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, actionLabel, onAction });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, actionLabel ? 6500 : 2800);
  };

  useEffect(() => {
    if (
      !openPickerId &&
      !openMessageMenuId &&
      !photoTrayOpen &&
      !emojiPickerOpen &&
      !schedulePopoverOpen &&
      !headerMenuOpen &&
      !sidebarMenuOpen &&
      !contactsDialogOpen &&
      !pinnedDrawerOpen &&
      !wallpaperMenuOpen
    ) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (openPickerId && !target?.closest('[data-reaction-scope]')) setOpenPickerId(null);
      if (openMessageMenuId && !target?.closest('[data-message-menu-scope]')) setOpenMessageMenuId(null);
      if (photoTrayOpen && !target?.closest('[data-photo-tray-scope]')) setPhotoTrayOpen(false);
      if (emojiPickerOpen && !target?.closest('[data-emoji-scope]')) setEmojiPickerOpen(false);
      if (schedulePopoverOpen && !target?.closest('[data-schedule-scope]')) setSchedulePopoverOpen(false);
      if (headerMenuOpen && !target?.closest('[data-header-menu-scope]')) setHeaderMenuOpen(false);
      if (wallpaperMenuOpen && !target?.closest('[data-wallpaper-scope]')) setWallpaperMenuOpen(false);
      if (sidebarMenuOpen && !target?.closest('[data-sidebar-menu-scope]')) setSidebarMenuOpen(false);
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenPickerId(null);
        setOpenMessageMenuId(null);
        setPhotoTrayOpen(false);
        setEmojiPickerOpen(false);
        setSchedulePopoverOpen(false);
        setHeaderMenuOpen(false);
        setWallpaperMenuOpen(false);
        setSidebarMenuOpen(false);
        setContactsDialogOpen(false);
        setPinnedDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    openPickerId,
    openMessageMenuId,
    photoTrayOpen,
    emojiPickerOpen,
    schedulePopoverOpen,
    headerMenuOpen,
    sidebarMenuOpen,
    contactsDialogOpen,
    pinnedDrawerOpen,
    wallpaperMenuOpen,
  ]);

  useEffect(() => {
    if (chatSearchOpen) {
      const frame = window.requestAnimationFrame(() => chatSearchInputRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }
  }, [chatSearchOpen]);

  useEffect(() => {
    if (editingMessage) {
      const frame = window.requestAnimationFrame(() => {
        const el = editInputRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [editingMessage?.messageId]);

  const activeConversation = conversations.find((item) => item.id === activeId) ?? null;
  const activeDisplayName = activeConversation ? getContactDisplayName(activeConversation) : '';
  const activeProfile = activeConversation ? getContactProfile(activeConversation) : null;
  const activeReadReceiptsEnabled = activeConversation
    ? (activeConversation.readReceipts ?? readReceiptsEnabled)
    : readReceiptsEnabled;
  const activeHasCustomWallpaper = Boolean(
    activeConversation?.customWallpaperUrl ||
      (activeConversation?.wallpaper && isValidWallpaperId(activeConversation.wallpaper)),
  );
  const activeWallpaper: ChatWallpaperId =
    activeConversation?.wallpaper && isValidWallpaperId(activeConversation.wallpaper)
      ? activeConversation.wallpaper
      : wallpaper;
  const activeCustomWallpaperRaw = activeConversation?.customWallpaperUrl ?? customWallpaperUrl;
  const resolvedCustomWallpaperUrl = useMediaUrl(activeCustomWallpaperRaw);
  const activePhotoGallery = useMemo<LightboxPhotoItem[]>(() => {
    if (!activeConversation) return [];
    return activeConversation.messages
      .filter((msg): msg is ChatMessage & { photo: PhotoAttachment } => Boolean(msg.photo))
      .map((msg) => ({
        messageId: msg.messageId,
        photo: msg.photo,
        senderName:
          msg.sender.senderId === currentUser.senderId
            ? `${userProfile.displayName} (You)`
            : activeConversation.isGroup
              ? msg.sender.displayName
              : activeDisplayName,
        sentDate: msg.sentDate,
      }));
  }, [activeConversation, activeDisplayName, userProfile.displayName]);

  const openPhotoInLightbox = (photo: PhotoAttachment) => {
    const idx = activePhotoGallery.findIndex((item) => item.photo.url === photo.url && item.photo.alt === photo.alt);
    if (idx !== -1) {
      setLightboxState({ items: activePhotoGallery, index: idx });
      return;
    }
    setLightboxState({
      items: [{ messageId: '', photo, senderName: activeDisplayName || 'Photo', sentDate: new Date().toISOString() }],
      index: 0,
    });
  };
  const totalMessageCount = useMemo(
    () => conversations.reduce((sum, conv) => sum + conv.messages.length, 0),
    [conversations],
  );
  const referencedMediaRefs = useMemo(
    () => collectReferencedMediaRefs(conversations, scheduledMessages, userProfile, customWallpaperUrl),
    [conversations, scheduledMessages, userProfile, customWallpaperUrl],
  );
  const activeReplyTarget = replyTarget && replyTarget.conversationId === activeId ? replyTarget.ref : null;
  const activeUnreadMarkerId = unreadMarker && unreadMarker.conversationId === activeId
    ? unreadMarker.firstUnreadMessageId
    : null;
  const chatSearchMatches = useMemo(() => {
    const q = chatSearchQuery.trim().toLowerCase();
    if (!chatSearchOpen || !q || !activeConversation) return [];
    return activeConversation.messages
      .filter((message) =>
        message.text.toLowerCase().includes(q) ||
        Boolean(message.file?.name.toLowerCase().includes(q)),
      )
      .map((message) => message.messageId);
  }, [chatSearchOpen, chatSearchQuery, activeConversation]);
  const safeSearchMatchIdx = chatSearchMatches.length > 0
    ? activeSearchMatchIdx % chatSearchMatches.length
    : 0;
  const activeSearchMatchId = chatSearchMatches[safeSearchMatchIdx] ?? null;
  const activeScheduledMessages = useMemo(() => {
    if (!activeId) return [];
    return scheduledMessages
      .filter((item) => item.conversationId === activeId)
      .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());
  }, [scheduledMessages, activeId]);
  const isActiveContactTyping = activeConversation && !activeConversation.blocked
    ? Boolean(typingByConversation[activeConversation.id])
    : false;
  const filteredConversations = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const byTab = conversations.filter((conversation) => {
      if (conversationFilter === 'archived') return Boolean(conversation.archived);
      if (conversation.archived) return false;
      if (conversationFilter === 'unread') return (conversation.unreadCount ?? 0) > 0;
      if (conversationFilter === 'pinned') return Boolean(conversation.pinned);
      return true;
    });
    const byFolder = activeFolderId
      ? byTab.filter((conversation) => (conversation.folderIds ?? []).includes(activeFolderId))
      : byTab;
    const sorted = [...byFolder].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    if (!normalized) return sorted;
    return sorted.filter((conversation) => {
      const profile = getContactProfile(conversation);
      return (
        profile.displayName.toLowerCase().includes(normalized) ||
        profile.originalName.toLowerCase().includes(normalized) ||
        profile.handle.toLowerCase().includes(normalized) ||
        conversation.messages.some((message) =>
          message.text.toLowerCase().includes(normalized) ||
          Boolean(message.file?.name.toLowerCase().includes(normalized)),
        )
      );
    });
  }, [conversations, conversationFilter, activeFolderId, query]);
  filteredConversationsRef.current = filteredConversations;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeId, activeConversation?.messages.length, isActiveContactTyping]);

  useEffect(() => {
    if (chatSearchOpen && chatSearchQuery.trim() && chatSearchMatches.length > 0) {
      const targetId = chatSearchMatches[safeSearchMatchIdx];
      const node = messageRefs.current[targetId];
      node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [chatSearchOpen, chatSearchQuery, chatSearchMatches.length]);

  const selectConversation = (id: string) => {
    const target = conversations.find((item) => item.id === id);
    if (target && (target.unreadCount ?? 0) > 0) {
      const incomingMessages = target.messages.filter((msg) => msg.sender.senderId !== currentUser.senderId);
      const count = Math.min(target.unreadCount ?? 0, incomingMessages.length);
      const firstUnread = count > 0 ? incomingMessages[incomingMessages.length - count] : null;
      setUnreadMarker(firstUnread ? { conversationId: id, firstUnreadMessageId: firstUnread.messageId } : null);
    } else {
      setUnreadMarker(null);
    }
    setActiveId(id);
    setDraft(drafts[id] ?? '');
    setMobileChatOpen(true);
    setOpenPickerId(null);
    setOpenMessageMenuId(null);
    setEditingMessage(null);
    setReplyTarget((prev) => (prev?.conversationId === id ? prev : null));
    setChatSearchOpen(false);
    setChatSearchQuery('');
    setActiveSearchMatchIdx(0);
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setSchedulePopoverOpen(false);
    setScheduleError(null);
    setHeaderMenuOpen(false);
    setWallpaperMenuOpen(false);
    setPinnedDrawerOpen(false);
    setHighlightedMessageId(null);
    setSelectedMessageIds([]);
    setBulkForwardingMessages([]);
    setShowScrollBottom(false);
    setUnreadWhileScrolled(0);
    isNearBottomRef.current = true;
    voice.cancelRecording();
    voice.stopPlayback();
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id && (conversation.unreadCount ?? 0) > 0
          ? { ...conversation, unreadCount: 0 }
          : conversation,
      ),
    );
  };
  selectConversationRef.current = selectConversation;

  const updateDraftText = (nextText: string) => {
    setDraft(nextText);
    if (!activeId) return;
    setDrafts((prev) => {
      if (!nextText.trim()) {
        if (!(activeId in prev)) return prev;
        const copy = { ...prev };
        delete copy[activeId];
        return copy;
      }
      return { ...prev, [activeId]: nextText };
    });
  };

  const insertEmojiAtCursor = (emoji: string) => {
    const el = inputRef.current;
    if (!el) {
      updateDraftText(`${draft}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const nextValue = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    updateDraftText(nextValue);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = start + emoji.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const setConversationWallpaper = (id: string, nextWallpaper: ChatWallpaperId | null) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? {
              ...conversation,
              wallpaper: nextWallpaper ?? undefined,
              ...(nextWallpaper ? { customWallpaperUrl: undefined } : {}),
            }
          : conversation,
      ),
    );
  };

  const setConversationCustomWallpaper = (id: string, url: string | null) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, customWallpaperUrl: url ?? undefined }
          : conversation,
      ),
    );
    showToast(url ? 'Custom wallpaper applied' : 'Custom wallpaper removed');
  };

  const copyMessageText = async (text: string) => {
    setOpenMessageMenuId(null);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement('textarea');
        helper.value = text;
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      showToast('Message copied');
    } catch {
      showToast('Could not copy message');
    }
  };

  const handleChatDragEnter = (event: DragEvent<HTMLElement>) => {
    if (!activeConversation || activeConversation.blocked) return;
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingFile(true);
  };

  const handleChatDragOver = (event: DragEvent<HTMLElement>) => {
    if (!activeConversation || activeConversation.blocked) return;
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleChatDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!isDraggingFile) return;
    event.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDraggingFile(false);
    }
  };

  const handleChatDrop = async (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingFile(false);
    if (!activeConversation || activeConversation.blocked) return;
    const files = Array.from(event.dataTransfer.files);
    const firstFile = files[0];
    if (!firstFile) return;

    if (firstFile.type.startsWith('image/')) {
      try {
        const blob = await readImageAsOptimizedBlob(firstFile);
        const url = await saveMediaBlob(blob);
        const label = firstFile.name.replace(/\.[^.]+$/, '') || 'Shared photo';
        setPendingPhoto({ url, alt: label });
        showToast('Photo ready to send');
      } catch {
        showToast('Could not load dropped image');
      }
      return;
    }

    try {
      const attachment = await createFileAttachmentFromFile(firstFile);
      setPendingFile(attachment);
      showToast('File ready to send');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not attach dropped file');
    }
  };

  const handleExportBackup = async () => {
    try {
      const hydrated = await exportMediaAwareData(
        conversations,
        scheduledMessages,
        userProfile.avatarUrl,
        customWallpaperUrl,
      );
      downloadFullBackup({
        profile: { ...userProfile, avatarUrl: hydrated.profileAvatarUrl },
        settings: {
          theme,
          wallpaper,
          ...(hydrated.customWallpaperUrl ? { customWallpaperUrl: hydrated.customWallpaperUrl } : {}),
          readReceiptsEnabled,
          accent,
          density,
          soundEnabled,
          hidePreviews,
        },
        conversations: hydrated.conversations,
        scheduledMessages: hydrated.scheduledMessages,
        drafts,
        folders,
        templates,
        reminders,
      });
      showToast('Backup downloaded');
    } catch {
      showToast('Could not prepare backup');
    }
  };

  const handleRestoreBackup = async (payload: FullBackupPayload, mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      clearAsyncActivity();
      await clearAllMediaBlobs();
      const restored = await restoreMediaToIdb(
        payload.conversations,
        payload.scheduledMessages,
        payload.profile.avatarUrl,
        payload.settings.customWallpaperUrl,
      );
      setConversations(restored.conversations);
      setScheduledMessages(restored.scheduledMessages);
      setDrafts(payload.drafts);
      setUserProfile({ ...payload.profile, avatarUrl: restored.profileAvatarUrl });
      setTheme(payload.settings.theme);
      setWallpaper(payload.settings.wallpaper);
      setCustomWallpaperUrl(restored.customWallpaperUrl);
      setReadReceiptsEnabled(payload.settings.readReceiptsEnabled);
      if (payload.settings.accent) setAccent(payload.settings.accent);
      if (payload.settings.density) setDensity(payload.settings.density);
      if (typeof payload.settings.soundEnabled === 'boolean') setSoundEnabled(payload.settings.soundEnabled);
      if (typeof payload.settings.hidePreviews === 'boolean') setHidePreviews(payload.settings.hidePreviews);
      if (payload.folders) setFolders(payload.folders);
      if (payload.templates) setTemplates(payload.templates);
      if (payload.reminders) setReminders(payload.reminders);
      setActiveFolderId(null);
      const firstId = restored.conversations.find((c) => !c.archived)?.id ?? restored.conversations[0]?.id ?? null;
      setActiveId(firstId);
      setDraft(firstId ? (payload.drafts[firstId] ?? '') : '');
      setSettingsOpen(false);
      showToast('Backup restored');
    } else {
      const restored = await restoreMediaToIdb(
        payload.conversations,
        payload.scheduledMessages,
        payload.profile.avatarUrl,
        payload.settings.customWallpaperUrl,
      );
      setConversations((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const missing = restored.conversations.filter((c) => !existingIds.has(c.id));
        return [...prev, ...missing];
      });
      setScheduledMessages((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const missing = restored.scheduledMessages.filter((s) => !existingIds.has(s.id));
        return [...prev, ...missing];
      });
      setDrafts((prev) => ({ ...payload.drafts, ...prev }));
      if (payload.folders) {
        setFolders((prev) => {
          const ids = new Set(prev.map((f) => f.id));
          return [...prev, ...payload.folders!.filter((f) => !ids.has(f.id))];
        });
      }
      if (payload.templates) {
        setTemplates((prev) => {
          const ids = new Set(prev.map((t) => t.id));
          return [...prev, ...payload.templates!.filter((t) => !ids.has(t.id))];
        });
      }
      if (payload.reminders) {
        setReminders((prev) => {
          const ids = new Set(prev.map((r) => r.id));
          return [...prev, ...payload.reminders!.filter((r) => !ids.has(r.id))];
        });
      }
      setSettingsOpen(false);
      showToast('Missing conversations merged');
    }
  };

  const toggleConversationPin = (id: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id ? { ...conversation, pinned: !conversation.pinned } : conversation,
      ),
    );
    setHeaderMenuOpen(false);
  };

  const toggleConversationUnread = (id: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, unreadCount: (conversation.unreadCount ?? 0) > 0 ? 0 : 1 }
          : conversation,
      ),
    );
    setHeaderMenuOpen(false);
  };

  const toggleConversationArchive = (id: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, archived: !conversation.archived, pinned: conversation.archived ? conversation.pinned : false }
          : conversation,
      ),
    );
    setHeaderMenuOpen(false);
  };

  const toggleConversationMute = (id: string) => {
    const target = conversations.find((item) => item.id === id);
    const nextMuted = !target?.muted;
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id ? { ...conversation, muted: nextMuted } : conversation,
      ),
    );
    setHeaderMenuOpen(false);
    showToast(nextMuted ? 'Notifications muted for this chat' : 'Notifications unmuted');
  };

  const toggleConversationReadReceipts = (id: string) => {
    setConversations((items) =>
      items.map((conversation) => {
        if (conversation.id !== id) return conversation;
        const current = conversation.readReceipts ?? readReceiptsEnabled;
        return { ...conversation, readReceipts: !current };
      }),
    );
  };

  const updateConversationDisappearing = (id: string, duration: DisappearingDurationSec) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, disappearingDurationSec: duration || undefined }
          : conversation,
      ),
    );
    showToast(
      duration > 0
        ? `Disappearing messages set to ${formatDisappearingShort(duration)}`
        : 'Disappearing messages turned off',
    );
  };

  const handleCreateFolder = (name: string, color: string) => {
    const id = `folder-${Date.now()}`;
    setFolders((prev) => [...prev, { id, name, color }]);
    showToast(`Created folder "${name}"`);
  };

  const handleUpdateFolder = (id: string, name: string, color: string) => {
    setFolders((prev) => prev.map((folder) => (folder.id === id ? { ...folder, name, color } : folder)));
    showToast('Folder updated');
  };

  const handleDeleteFolder = (id: string) => {
    setFolders((prev) => prev.filter((folder) => folder.id !== id));
    setConversations((items) =>
      items.map((conv) =>
        conv.folderIds?.includes(id)
          ? { ...conv, folderIds: conv.folderIds.filter((fid) => fid !== id) }
          : conv,
      ),
    );
    if (activeFolderId === id) setActiveFolderId(null);
    showToast('Folder deleted');
  };

  const toggleConversationFolder = (conversationId: string, folderId: string) => {
    setConversations((items) =>
      items.map((conv) => {
        if (conv.id !== conversationId) return conv;
        const existing = conv.folderIds ?? [];
        const has = existing.includes(folderId);
        const next = has ? existing.filter((fid) => fid !== folderId) : [...existing, folderId];
        return { ...conv, folderIds: next.length > 0 ? next : undefined };
      }),
    );
  };

  const handleSaveTemplate = (input: Omit<MessageTemplate, 'id'> & { id?: string }) => {
    if (input.id) {
      setTemplates((prev) =>
        prev.map((tpl) => (tpl.id === input.id ? { id: tpl.id, title: input.title, body: input.body } : tpl)),
      );
      showToast('Template updated');
    } else {
      setTemplates((prev) => [
        ...prev,
        { id: `tpl-${Date.now()}`, title: input.title, body: input.body },
      ]);
      showToast('Template saved');
    }
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates((prev) => prev.filter((tpl) => tpl.id !== id));
    showToast('Template deleted');
  };

  const handleSaveReminder = (remindAtIso: string, note: string) => {
    if (!remindMessage || !activeId) return;
    const next: MessageReminder = {
      id: `rem-${Date.now()}`,
      conversationId: activeId,
      messageId: remindMessage.messageId,
      remindAt: remindAtIso,
      note: note || undefined,
      createdAt: new Date().toISOString(),
    };
    setReminders((prev) => [
      ...prev.filter((r) => !(r.conversationId === activeId && r.messageId === remindMessage.messageId)),
      next,
    ]);
    setRemindMessage(null);
    showToast('Reminder set');
  };

  const handleDismissReminder = (id: string) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRescheduleMessage = (id: string, offsetMinutes: number) => {
    setScheduledMessages((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const base = Math.max(Date.now(), new Date(item.scheduledFor).getTime());
        return { ...item, scheduledFor: new Date(base + offsetMinutes * 60 * 1000).toISOString() };
      }),
    );
    showToast(`Rescheduled +${offsetMinutes}m`);
  };

  const handleSaveProfile = (nextProfile: UserProfile) => {
    const nameChanged = nextProfile.displayName !== userProfile.displayName;
    setUserProfile(nextProfile);
    if (nameChanged) {
      setConversations((items) =>
        items.map((conv) => ({
          ...conv,
          messages: conv.messages.map((msg) =>
            msg.sender.senderId === currentUser.senderId
              ? { ...msg, sender: { ...msg.sender, displayName: nextProfile.displayName } }
              : msg,
          ),
          members: conv.members?.map((member) =>
            member.senderId === currentUser.senderId
              ? { ...member, displayName: nextProfile.displayName }
              : member,
          ),
        })),
      );
    }
  };

  const deleteConversation = (id: string) => {
    const removedIdx = conversations.findIndex((item) => item.id === id);
    const removedConv = removedIdx >= 0 ? conversations[removedIdx] : null;
    const removedScheduled = scheduledMessages.filter((item) => item.conversationId === id);
    const removedReminders = reminders.filter((item) => item.conversationId === id);
    const prevActiveId = activeId;
    const remaining = conversations.filter((item) => item.id !== id);
    const pendingTimers = replyTimersRef.current[id] ?? [];
    pendingTimers.forEach((timerId) => window.clearTimeout(timerId));
    delete replyTimersRef.current[id];
    setConversations(remaining);
    setScheduledMessages((prev) => prev.filter((item) => item.conversationId !== id));
    setReminders((prev) => prev.filter((item) => item.conversationId !== id));
    if (activeId === id) {
      setActiveId(remaining.find((item) => !item.archived)?.id ?? remaining[0]?.id ?? null);
      setMobileChatOpen(false);
      setUnreadMarker(null);
      setReplyTarget(null);
      setEditingMessage(null);
      setChatSearchOpen(false);
      setChatSearchQuery('');
    }
    setHeaderMenuOpen(false);
    setConfirmAction(null);
    if (removedConv) {
      showToast(`Deleted "${getContactDisplayName(removedConv)}"`, 'Undo', () => {
        setConversations((items) => {
          if (items.some((item) => item.id === removedConv.id)) return items;
          const next = [...items];
          next.splice(Math.min(removedIdx, next.length), 0, removedConv);
          return next;
        });
        if (removedScheduled.length > 0) {
          setScheduledMessages((prev) => {
            const ids = new Set(prev.map((s) => s.id));
            return [...prev, ...removedScheduled.filter((s) => !ids.has(s.id))];
          });
        }
        if (removedReminders.length > 0) {
          setReminders((prev) => {
            const ids = new Set(prev.map((r) => r.id));
            return [...prev, ...removedReminders.filter((r) => !ids.has(r.id))];
          });
        }
        if (prevActiveId === removedConv.id) {
          setActiveId(removedConv.id);
        }
        setToast(null);
      });
    } else {
      showToast('Conversation deleted');
    }
  };

  const handleSelectPhoto = (photo: PhotoAttachment) => {
    setPendingPhoto(photo);
    setPhotoTrayOpen(false);
    inputRef.current?.focus();
  };

  const handlePhotoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const blob = await readImageAsOptimizedBlob(file);
      const url = await saveMediaBlob(blob);
      const cleanName = file.name.replace(/\.[^/.]+$/, '') || 'Uploaded photo';
      handleSelectPhoto({ url, alt: cleanName });
    } catch {
      showToast('Could not attach photo');
    }
  };

  const handleAttachmentFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const attachment = await createFileAttachmentFromFile(file);
      setPendingFile(attachment);
      setPhotoTrayOpen(false);
      setEmojiPickerOpen(false);
      inputRef.current?.focus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not attach file');
    }
  };

  const toggleReaction = (messageId: string, emoji: string) => {
    if (!activeId) return;
    setConversations((items) =>
      items.map((conversation) => {
        if (conversation.id !== activeId) return conversation;
        return {
          ...conversation,
          messages: conversation.messages.map((message) => {
            if (message.messageId !== messageId) return message;
            const currentReactions = { ...(message.reactions ?? {}) };
            const existingUsers = currentReactions[emoji] ?? [];
            const hasReacted = existingUsers.includes(currentUser.senderId);
            const nextUsers = hasReacted
              ? existingUsers.filter((id) => id !== currentUser.senderId)
              : [...existingUsers, currentUser.senderId];
            if (nextUsers.length > 0) {
              currentReactions[emoji] = nextUsers;
            } else {
              delete currentReactions[emoji];
            }
            return {
              ...message,
              reactions: Object.keys(currentReactions).length > 0 ? currentReactions : undefined,
            };
          }),
        };
      }),
    );
    setOpenPickerId(null);
  };

  const toggleMessagePin = (messageId: string) => {
    if (!activeId) return;
    setConversations((items) =>
      items.map((conversation) => {
        if (conversation.id !== activeId) return conversation;
        return {
          ...conversation,
          messages: conversation.messages.map((message) => {
            if (message.messageId !== messageId) return message;
            const nextPinned = !message.pinned;
            return {
              ...message,
              pinned: nextPinned || undefined,
              pinnedAt: nextPinned ? new Date().toISOString() : undefined,
            };
          }),
        };
      }),
    );
  };

  const jumpToMessage = (messageId: string, warnIfMissing = false) => {
    const node = messageRefs.current[messageId];
    if (!node) {
      if (warnIfMissing) {
        showToast('Original message is no longer available');
      }
      return;
    }
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setPinnedDrawerOpen(false);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedMessageId(messageId);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMessageId(null);
    }, 1800);
  };

  const navigateSearchMatch = (direction: 1 | -1) => {
    if (chatSearchMatches.length === 0) return;
    const nextIndex = (safeSearchMatchIdx + direction + chatSearchMatches.length) % chatSearchMatches.length;
    setActiveSearchMatchIdx(nextIndex);
    jumpToMessage(chatSearchMatches[nextIndex]);
  };

  const startReply = (message: ChatMessage) => {
    if (!activeId || !activeConversation) return;
    const senderName = message.sender.senderId === currentUser.senderId
      ? 'You'
      : (activeConversation.isGroup ? message.sender.displayName : getContactDisplayName(activeConversation));
    setReplyTarget({
      conversationId: activeId,
      ref: {
        messageId: message.messageId,
        senderId: message.sender.senderId,
        senderName,
        text: message.text,
        hasPhoto: Boolean(message.photo),
        hasFile: Boolean(message.file),
        hasVoiceNote: Boolean(message.voiceNote),
        hasPoll: Boolean(message.poll),
      },
    });
    setOpenMessageMenuId(null);
    setEditingMessage(null);
    inputRef.current?.focus();
  };

  const startEditMessage = (message: ChatMessage) => {
    setEditingMessage({ messageId: message.messageId, text: message.text });
    setOpenMessageMenuId(null);
    setOpenPickerId(null);
  };

  const saveEditedMessage = () => {
    if (!editingMessage || !activeId) return;
    const trimmed = editingMessage.text.trim();
    if (!trimmed) return;
    const targetId = editingMessage.messageId;
    const editedAt = new Date().toISOString();
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === activeId
          ? {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.messageId === targetId
                  ? { ...message, text: trimmed, editedAt }
                  : message,
              ),
            }
          : conversation,
      ),
    );
    setEditingMessage(null);
    showToast('Message updated');
  };

  const deleteMessage = (messageId: string) => {
    if (!activeId) return;
    const conversationId = activeId;
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    const removedIndex = conversation.messages.findIndex((item) => item.messageId === messageId);
    if (removedIndex === -1) return;
    const removedMessage = conversation.messages[removedIndex];

    setOpenMessageMenuId(null);
    setOpenPickerId(null);
    if (editingMessage?.messageId === messageId) setEditingMessage(null);
    if (replyTarget?.ref.messageId === messageId) setReplyTarget(null);
    if (voice.playingVoiceId === messageId) voice.stopPlayback();

    setConversations((items) =>
      items.map((item) =>
        item.id === conversationId
          ? { ...item, messages: item.messages.filter((msg) => msg.messageId !== messageId) }
          : item,
      ),
    );

    showToast('Message deleted', 'Undo', () => {
      setConversations((items) =>
        items.map((item) => {
          if (item.id !== conversationId) return item;
          if (item.messages.some((msg) => msg.messageId === removedMessage.messageId)) return item;
          const nextMessages = [...item.messages];
          nextMessages.splice(Math.min(removedIndex, nextMessages.length), 0, removedMessage);
          return { ...item, messages: nextMessages };
        }),
      );
      setToast(null);
    });
  };

  const toggleMessageStar = (conversationId: string, messageId: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((msg) =>
                msg.messageId === messageId ? { ...msg, starred: !msg.starred } : msg,
              ),
            }
          : conversation,
      ),
    );
  };

  const toggleSelectMessage = (messageId: string) => {
    setSelectedMessageIds((prev) =>
      prev.includes(messageId) ? prev.filter((id) => id !== messageId) : [...prev, messageId],
    );
  };

  const handleBulkDelete = () => {
    if (!activeId || selectedMessageIds.length === 0) return;
    const convId = activeId;
    const conv = conversations.find((item) => item.id === convId);
    if (!conv) return;
    const idSet = new Set(selectedMessageIds);
    const snapshot = conv.messages
      .map((msg, idx) => (idSet.has(msg.messageId) ? { msg, idx } : null))
      .filter((entry): entry is { msg: ChatMessage; idx: number } => entry !== null);
    const count = snapshot.length;
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === convId
          ? { ...conversation, messages: conversation.messages.filter((msg) => !idSet.has(msg.messageId)) }
          : conversation,
      ),
    );
    setSelectedMessageIds([]);
    showToast(`Deleted ${count} ${count === 1 ? 'message' : 'messages'}`, 'Undo', () => {
      setConversations((items) =>
        items.map((conversation) => {
          if (conversation.id !== convId) return conversation;
          const existingIds = new Set(conversation.messages.map((m) => m.messageId));
          const nextMessages = [...conversation.messages];
          snapshot.forEach(({ msg, idx }) => {
            if (!existingIds.has(msg.messageId)) {
              nextMessages.splice(Math.min(idx, nextMessages.length), 0, msg);
            }
          });
          return { ...conversation, messages: nextMessages };
        }),
      );
      setToast(null);
    });
  };

  const handleBulkForwardStart = () => {
    if (!activeConversation || selectedMessageIds.length === 0) return;
    const idSet = new Set(selectedMessageIds);
    const selectedMsgs = activeConversation.messages.filter((msg) => idSet.has(msg.messageId));
    if (selectedMsgs.length === 0) return;
    setBulkForwardingMessages(selectedMsgs);
    setForwardingMessage(selectedMsgs[0]);
  };

  const handleSendPoll = (poll: PollAttachment) => {
    if (!activeId || activeConversation?.blocked) return;
    setPollModalOpen(false);
    deliverMessage(activeId, { text: '', poll });
  };

  const handleVotePoll = (conversationId: string, messageId: string, optionId: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((msg) => {
                if (msg.messageId !== messageId || !msg.poll) return msg;
                const { allowMultiple, options } = msg.poll;
                const nextOptions = options.map((opt) => {
                  const hasMe = opt.voterIds.includes(currentUser.senderId);
                  if (opt.id === optionId) {
                    return {
                      ...opt,
                      voterIds: hasMe
                        ? opt.voterIds.filter((id) => id !== currentUser.senderId)
                        : [...opt.voterIds, currentUser.senderId],
                    };
                  }
                  if (!allowMultiple && hasMe) {
                    return {
                      ...opt,
                      voterIds: opt.voterIds.filter((id) => id !== currentUser.senderId),
                    };
                  }
                  return opt;
                });
                return { ...msg, poll: { ...msg.poll, options: nextOptions } };
              }),
            }
          : conversation,
      ),
    );
  };

  const handleCreateGroup = (
    name: string,
    members: GroupMember[],
    avatarUrl?: string,
    folderIds?: string[],
  ) => {
    const id = `group-${Date.now()}`;
    const next: Conversation = {
      id,
      contactName: name,
      contactHandle: `${members.length} members`,
      title: name,
      avatarUrl,
      folderIds,
      isGroup: true,
      members,
      messages: [],
      unreadCount: 0,
    };
    setConversations((items) => [next, ...items]);
    setGroupDialogMode(null);
    setActiveId(id);
    setMobileChatOpen(true);
    setQuery('');
    showToast(`Created group "${name}"`);
  };

  const handleUpdateGroup = (
    conversationId: string,
    name: string,
    members: GroupMember[],
    avatarUrl?: string,
    folderIds?: string[],
  ) => {
    setConversations((items) =>
      items.map((conv) =>
        conv.id === conversationId
          ? {
              ...conv,
              contactName: name,
              title: name,
              contactHandle: `${members.length} members`,
              avatarUrl,
              folderIds,
              members,
            }
          : conv,
      ),
    );
    setGroupDialogMode(null);
    showToast('Group details updated');
  };

  const clearChatMessages = (conversationId: string) => {
    const target = conversations.find((conv) => conv.id === conversationId);
    const prevMessages = target ? [...target.messages] : [];
    const prevUnread = target?.unreadCount ?? 0;
    setConversations((items) =>
      items.map((conv) =>
        conv.id === conversationId ? { ...conv, messages: [], unreadCount: 0 } : conv,
      ),
    );
    setSelectedMessageIds([]);
    setConfirmAction(null);
    if (prevMessages.length > 0) {
      showToast('Conversation messages cleared', 'Undo', () => {
        setConversations((items) =>
          items.map((conv) =>
            conv.id === conversationId && conv.messages.length === 0
              ? { ...conv, messages: prevMessages, unreadCount: prevUnread }
              : conv,
          ),
        );
        setToast(null);
      });
    } else {
      showToast('Conversation messages cleared');
    }
  };

  const handleComposerPaste = async (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (!activeConversation || activeConversation.blocked) return;
    const items = Array.from(event.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    event.preventDefault();
    try {
      const blob = await readImageAsOptimizedBlob(file);
      const url = await saveMediaBlob(blob);
      setPendingPhoto({ url, alt: 'Pasted screenshot' });
      showToast('Screenshot attached');
    } catch {
      showToast('Could not read pasted image');
    }
  };

  const handleMessageScroll = () => {
    const el = messageScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
    if (nearBottom) {
      setUnreadWhileScrolled(0);
    }
  };

  const scrollToLatestMessage = () => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    setUnreadWhileScrolled(0);
    setShowScrollBottom(false);
  };

  const handleForwardSubmit = (targetConversationId: string, note: string) => {
    const sourceMessages = bulkForwardingMessages.length > 0
      ? bulkForwardingMessages
      : forwardingMessage
        ? [forwardingMessage]
        : [];
    if (sourceMessages.length === 0) return;
    const targetConv = conversations.find((item) => item.id === targetConversationId);
    if (!targetConv || targetConv.blocked) {
      setForwardingMessage(null);
      setBulkForwardingMessages([]);
      return;
    }
    const baseTime = Date.now();
    const selfSender = { senderId: currentUser.senderId, displayName: userProfile.displayName };
    const expiresAt = targetConv.disappearingDurationSec
      ? new Date(baseTime + targetConv.disappearingDurationSec * 1000).toISOString()
      : undefined;
    const newMessages: ChatMessage[] = [];
    if (note) {
      newMessages.push({
        sender: selfSender,
        messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${baseTime}-note-${Math.random().toString(36).slice(2)}`,
        sentDate: new Date(baseTime).toISOString(),
        text: note,
        status: 'sent',
        expiresAt,
      });
    }
    sourceMessages.forEach((src, idx) => {
      newMessages.push({
        sender: selfSender,
        messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${baseTime + idx + 1}-fwd-${Math.random().toString(36).slice(2)}`,
        sentDate: new Date(baseTime + idx + 1).toISOString(),
        text: src.text,
        photo: src.photo,
        file: src.file,
        voiceNote: src.voiceNote,
        poll: src.poll,
        status: 'sent',
        forwarded: true,
        expiresAt,
      });
    });
    const targetName = getContactDisplayName(targetConv);

    setConversations((items) =>
      items.map((item) =>
        item.id === targetConversationId
          ? { ...item, messages: [...item.messages, ...newMessages] }
          : item,
      ),
    );
    setForwardingMessage(null);
    setBulkForwardingMessages([]);
    setSelectedMessageIds([]);

    const idsToUpdate = new Set(newMessages.map((msg) => msg.messageId));
    timersRef.current.push(
      window.setTimeout(() => {
        setConversations((items) =>
          items.map((conv) =>
            conv.id === targetConversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((msg) =>
                    idsToUpdate.has(msg.messageId) ? { ...msg, status: 'delivered' } : msg,
                  ),
                }
              : conv,
          ),
        );
      }, 600),
      window.setTimeout(() => {
        const latestConv = conversationsRef.current.find((c) => c.id === targetConversationId);
        const receiptsOn = latestConv ? (latestConv.readReceipts ?? readReceiptsRef.current) : readReceiptsRef.current;
        if (!receiptsOn) return;
        setConversations((items) =>
          items.map((conv) =>
            conv.id === targetConversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((msg) =>
                    idsToUpdate.has(msg.messageId) ? { ...msg, status: 'read' } : msg,
                  ),
                }
              : conv,
          ),
        );
      }, 1600),
    );

    showToast(
      sourceMessages.length > 1
        ? `Forwarded ${sourceMessages.length} messages to ${targetName}`
        : `Forwarded to ${targetName}`,
      'Open chat',
      () => {
        selectConversation(targetConversationId);
        setToast(null);
      },
    );
  };

  function deliverMessage(
    conversationId: string,
    payload: {
      text: string;
      photo?: PhotoAttachment;
      file?: FileAttachment;
      voiceNote?: ReturnType<typeof voice.finalizeActiveRecording> extends infer T ? Exclude<T, null> : never;
      poll?: PollAttachment;
      replyTo?: ReplyReference;
      forwarded?: boolean;
    },
  ) {
    const targetConversation = conversationsRef.current.find((item) => item.id === conversationId);
    if (!targetConversation || targetConversation.blocked) return;
    const messageId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const nowMs = Date.now();
    const expiresAt = targetConversation.disappearingDurationSec
      ? new Date(nowMs + targetConversation.disappearingDurationSec * 1000).toISOString()
      : undefined;
    const message: ChatMessage = {
      sender: { senderId: currentUser.senderId, displayName: userProfile.displayName },
      messageId,
      sentDate: new Date(nowMs).toISOString(),
      text: payload.text,
      photo: payload.photo,
      file: payload.file,
      voiceNote: payload.voiceNote,
      poll: payload.poll,
      replyTo: payload.replyTo,
      forwarded: payload.forwarded,
      status: 'sent',
      expiresAt,
    };
    setConversations((items) => items.map((conversation) =>
      conversation.id === conversationId
        ? { ...conversation, messages: [...conversation.messages, message] }
        : conversation,
    ));

    const updateStatus = (nextStatus: 'delivered' | 'read') => {
      setConversations((items) =>
        items.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: conversation.messages.map((item) =>
                  item.messageId === messageId ? { ...item, status: nextStatus } : item,
                ),
              }
            : conversation,
        ),
      );
    };

    timersRef.current.push(
      window.setTimeout(() => updateStatus('delivered'), 600),
      window.setTimeout(() => {
        const latestConv = conversationsRef.current.find((c) => c.id === conversationId);
        const receiptsOn = latestConv ? (latestConv.readReceipts ?? readReceiptsRef.current) : readReceiptsRef.current;
        if (receiptsOn) {
          updateStatus('read');
        }
      }, 1600),
    );

    const existingReplyTimers = replyTimersRef.current[conversationId] ?? [];
    existingReplyTimers.forEach((timerId) => window.clearTimeout(timerId));

    const replyText = payload.poll
      ? `Nice poll! I'll cast my vote on "${payload.poll.question}".`
      : createContactReply(
          payload.text,
          Boolean(payload.photo),
          Boolean(payload.voiceNote),
          Boolean(payload.file),
        );
    const otherGroupMembers = (targetConversation.members ?? []).filter((m) => m.senderId !== currentUser.senderId);
    const chosenGroupSender = targetConversation.isGroup && otherGroupMembers.length > 0
      ? otherGroupMembers[Math.floor(Date.now() / 1000) % otherGroupMembers.length]
      : null;
    const contactName = chosenGroupSender?.displayName ?? (getContactDisplayName(targetConversation) || 'Contact');
    const senderId = chosenGroupSender?.senderId ?? (conversationId === 'john-smith' ? 'other' : `contact-${conversationId}`);
    const typingStartDelay = 1900;
    const typingDuration = Math.min(2400, 1200 + replyText.length * 18);

    const startTypingTimer = window.setTimeout(() => {
      setTypingByConversation((prev) => ({ ...prev, [conversationId]: true }));
    }, typingStartDelay);

    const finishReplyTimer = window.setTimeout(() => {
      const latestConv = conversationsRef.current.find((c) => c.id === conversationId);
      const replyMessage: ChatMessage = {
        sender: { senderId, displayName: contactName },
        messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        sentDate: new Date().toISOString(),
        text: replyText,
      };
      setTypingByConversation((prev) => ({ ...prev, [conversationId]: false }));
      if (soundEnabledRef.current && latestConv && !latestConv.muted) {
        playMessageChime();
      }
      if (activeIdRef.current === conversationId && !isNearBottomRef.current) {
        setUnreadWhileScrolled((prev) => prev + 1);
      }
      setConversations((items) =>
        items.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: [...conversation.messages, replyMessage],
                unreadCount:
                  activeIdRef.current === conversationId
                    ? 0
                    : (conversation.unreadCount ?? 0) + 1,
              }
            : conversation,
        ),
      );
    }, typingStartDelay + typingDuration);

    replyTimersRef.current[conversationId] = [startTypingTimer, finishReplyTimer];
  }

  const flushDueScheduledMessagesRef = useRef<() => void>(() => {});
  flushDueScheduledMessagesRef.current = () => {
    const nowMs = Date.now();
    const due = scheduledMessages.filter((item) => {
      const targetTime = new Date(item.scheduledFor).getTime();
      if (Number.isNaN(targetTime) || targetTime > nowMs) return false;
      const conv = conversations.find((c) => c.id === item.conversationId);
      return Boolean(conv && !conv.blocked);
    });
    if (due.length === 0) return;
    const dueIds = new Set(due.map((item) => item.id));
    setScheduledMessages((prev) => prev.filter((item) => !dueIds.has(item.id)));
    due.forEach((item) => {
      deliverMessage(item.conversationId, {
        text: item.text,
        photo: item.photo,
        file: item.file,
        voiceNote: item.voiceNote,
      });
    });
  };

  useEffect(() => {
    if (scheduledMessages.length === 0) return;
    flushDueScheduledMessagesRef.current();
    const intervalId = window.setInterval(() => flushDueScheduledMessagesRef.current(), 1000);
    return () => window.clearInterval(intervalId);
  }, [scheduledMessages.length]);

  const checkDueHousekeepingRef = useRef<() => void>(() => {});
  checkDueHousekeepingRef.current = () => {
    const nowMs = Date.now();
    const hasExpired = conversations.some((conv) =>
      conv.messages.some((msg) => msg.expiresAt && new Date(msg.expiresAt).getTime() <= nowMs),
    );
    if (hasExpired) {
      setConversations((items) =>
        items.map((conv) => {
          const kept = conv.messages.filter(
            (msg) => !msg.expiresAt || new Date(msg.expiresAt).getTime() > nowMs,
          );
          return kept.length === conv.messages.length ? conv : { ...conv, messages: kept };
        }),
      );
    }

    const dueReminders = reminders.filter((item) => {
      const time = new Date(item.remindAt).getTime();
      return !Number.isNaN(time) && time <= nowMs;
    });
    if (dueReminders.length > 0) {
      const dueIds = new Set(dueReminders.map((r) => r.id));
      setReminders((prev) => prev.filter((r) => !dueIds.has(r.id)));
      const first = dueReminders[0];
      const conv = conversations.find((c) => c.id === first.conversationId);
      const label = conv ? getContactDisplayName(conv) : 'Conversation';
      if (soundEnabledRef.current && conv && !conv.muted) {
        playMessageChime();
      }
      showToast(
        first.note ? `Reminder (${label}): ${first.note}` : `Reminder from ${label}`,
        'View',
        () => {
          selectConversation(first.conversationId);
          window.setTimeout(() => jumpToMessage(first.messageId, true), 120);
          setToast(null);
        },
      );
    }
  };

  useEffect(() => {
    checkDueHousekeepingRef.current();
    const intervalId = window.setInterval(() => checkDueHousekeepingRef.current(), 2000);
    return () => window.clearInterval(intervalId);
  }, [reminders.length, conversations]);

  const openSchedulePopover = () => {
    setPhotoTrayOpen(false);
    setScheduleError(null);
    const seedDate = scheduledFor
      ? new Date(scheduledFor)
      : new Date(Date.now() + 15 * 60 * 1000);
    if (!scheduledFor) seedDate.setSeconds(0, 0);
    setScheduleInputValue(toLocalDateTimeInputValue(seedDate));
    setSchedulePopoverOpen((open) => !open);
  };

  const applySchedulePreset = (offsetMinutes: number | 'tomorrow-9am') => {
    const target = new Date();
    if (offsetMinutes === 'tomorrow-9am') {
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
    } else {
      target.setTime(target.getTime() + offsetMinutes * 60 * 1000);
      target.setSeconds(0, 0);
    }
    setScheduledFor(target.toISOString());
    setScheduleInputValue(toLocalDateTimeInputValue(target));
    setScheduleError(null);
    setSchedulePopoverOpen(false);
    inputRef.current?.focus();
  };

  const applyCustomSchedule = () => {
    const parsed = parseLocalDateTimeInput(scheduleInputValue);
    if (!parsed) {
      setScheduleError('Choose a valid date and time.');
      return;
    }
    if (parsed.getTime() <= Date.now()) {
      setScheduleError('Pick a time in the future.');
      return;
    }
    setScheduledFor(parsed.toISOString());
    setScheduleError(null);
    setSchedulePopoverOpen(false);
    inputRef.current?.focus();
  };

  const clearScheduledDraft = () => {
    setScheduledFor(null);
    setScheduleError(null);
    setSchedulePopoverOpen(false);
  };

  const cancelScheduledMessage = (id: string) => {
    setScheduledMessages((prev) => prev.filter((item) => item.id !== id));
  };

  const sendScheduledMessageNow = (item: ScheduledMessage) => {
    setScheduledMessages((prev) => prev.filter((entry) => entry.id !== item.id));
    deliverMessage(item.conversationId, {
      text: item.text,
      photo: item.photo,
      file: item.file,
      voiceNote: item.voiceNote,
    });
  };

  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault();
    const text = draft.trim();
    const photo = pendingPhoto;
    const file = pendingFile;
    let voiceNote = voice.pendingVoiceNote;
    if (voice.isRecording) {
      voiceNote = voice.finalizeActiveRecording();
    }
    if ((!text && !photo && !file && !voiceNote) || !activeId || activeConversation?.blocked) return;
    const conversationId = activeId;

    if (scheduledFor) {
      const targetTime = new Date(scheduledFor).getTime();
      if (Number.isNaN(targetTime) || targetTime <= Date.now()) {
        setScheduleError('Scheduled time must be in the future.');
        setSchedulePopoverOpen(true);
        return;
      }
      const scheduledItem: ScheduledMessage = {
        id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        conversationId,
        scheduledFor,
        text,
        photo: photo ?? undefined,
        file: file ?? undefined,
        voiceNote: voiceNote ?? undefined,
        createdAt: new Date().toISOString(),
      };
      setScheduledMessages((prev) => [...prev, scheduledItem]);
      updateDraftText('');
      setPendingPhoto(null);
      setPendingFile(null);
      voice.setPendingVoiceNote(null);
      setPhotoTrayOpen(false);
      setEmojiPickerOpen(false);
      setSchedulePopoverOpen(false);
      setScheduledFor(null);
      setScheduleError(null);
      voice.stopPlayback();
      if (inputRef.current) inputRef.current.style.height = 'auto';
      return;
    }

    const replyTo = activeReplyTarget ?? undefined;
    updateDraftText('');
    setPendingPhoto(null);
    setPendingFile(null);
    voice.setPendingVoiceNote(null);
    setReplyTarget(null);
    setUnreadMarker((prev) => (prev?.conversationId === conversationId ? null : prev));
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setSchedulePopoverOpen(false);
    voice.stopPlayback();
    if (inputRef.current) inputRef.current.style.height = 'auto';
    deliverMessage(conversationId, {
      text,
      photo: photo ?? undefined,
      file: file ?? undefined,
      voiceNote: voiceNote ?? undefined,
      replyTo,
    });
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    } else if (event.key === 'ArrowUp' && !draft && !editingMessage && !voice.isRecording && activeConversation) {
      const lastOutgoing = [...activeConversation.messages]
        .reverse()
        .find((m) => m.sender.senderId === currentUser.senderId && Boolean(m.text));
      if (lastOutgoing) {
        event.preventDefault();
        startEditMessage(lastOutgoing);
      }
    }
  };

  function clearAsyncActivity() {
    timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    timersRef.current = [];
    Object.values(replyTimersRef.current).forEach((ids) =>
      ids.forEach((timerId) => window.clearTimeout(timerId)),
    );
    replyTimersRef.current = {};
    setTypingByConversation({});
    voice.cancelRecording();
    voice.stopPlayback();
    setPendingPhoto(null);
    setPendingFile(null);
    voice.setPendingVoiceNote(null);
    setScheduledFor(null);
    setScheduleError(null);
    setSchedulePopoverOpen(false);
    setDraft('');
    setReplyTarget(null);
    setEditingMessage(null);
    setForwardingMessage(null);
    setChatSearchOpen(false);
    setChatSearchQuery('');
    setActiveSearchMatchIdx(0);
    setUnreadMarker(null);
    setOpenPickerId(null);
    setOpenMessageMenuId(null);
    setPhotoTrayOpen(false);
    setEmojiPickerOpen(false);
    setHeaderMenuOpen(false);
    setWallpaperMenuOpen(false);
    setSidebarMenuOpen(false);
    setContactsDialogOpen(false);
    setSharedDrawerOpen(false);
    setPinnedDrawerOpen(false);
    setHighlightedMessageId(null);
    setSelectedMessageIds([]);
    setBulkForwardingMessages([]);
    setShowScrollBottom(false);
    setUnreadWhileScrolled(0);
    isNearBottomRef.current = true;
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    setLightboxState(null);
    setPreviewFile(null);
    if (inputRef.current) inputRef.current.style.height = 'auto';
  }

  const openContactsDialog = (contactId?: string | null) => {
    setOpenPickerId(null);
    setPhotoTrayOpen(false);
    setHeaderMenuOpen(false);
    setSidebarMenuOpen(false);
    setSelectedContactId(contactId ?? activeId ?? conversations[0]?.id ?? null);
    setContactsDialogOpen(true);
  };

  const updateContactNickname = (id: string, nickname: string) => {
    const cleaned = nickname.trim();
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, nickname: cleaned || undefined }
          : conversation,
      ),
    );
  };

  const updateContactNotes = (id: string, notes: string) => {
    const cleaned = notes.trim();
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, privateNotes: cleaned || undefined }
          : conversation,
      ),
    );
  };

  const updateContactAvatar = (id: string, avatarUrl?: string) => {
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, avatarUrl: avatarUrl || undefined }
          : conversation,
      ),
    );
  };

  const toggleContactBlock = (id: string) => {
    const target = conversations.find((item) => item.id === id);
    const willBlock = !target?.blocked;
    if (willBlock) {
      const pendingReplyTimers = replyTimersRef.current[id] ?? [];
      pendingReplyTimers.forEach((timerId) => window.clearTimeout(timerId));
      delete replyTimersRef.current[id];
      setTypingByConversation((prev) => ({ ...prev, [id]: false }));
      if (id === activeId) {
        voice.cancelRecording();
        setPhotoTrayOpen(false);
      }
    }
    setConversations((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? { ...conversation, blocked: willBlock }
          : conversation,
      ),
    );
  };

  const openChatFromContacts = (id: string) => {
    selectConversation(id);
    setContactsDialogOpen(false);
  };

  const resetDemoData = () => {
    clearAsyncActivity();
    void clearAllMediaBlobs();
    setConversations(initialConversations);
    setScheduledMessages([]);
    setFolders(DEFAULT_FOLDERS);
    setTemplates(DEFAULT_TEMPLATES);
    setReminders([]);
    setActiveFolderId(null);
    setDrafts({});
    setActiveId(initialConversations[0]?.id ?? null);
    setConversationFilter('all');
    setQuery('');
    setMobileChatOpen(false);
    setConfirmAction(null);
    showToast('Demo data restored');
  };

  const clearAllHistory = () => {
    clearAsyncActivity();
    void clearAllMediaBlobs();
    setConversations([]);
    setScheduledMessages([]);
    setReminders([]);
    setDrafts({});
    setActiveFolderId(null);
    setActiveId(null);
    setConversationFilter('all');
    setQuery('');
    setMobileChatOpen(false);
    setConfirmAction(null);
    showToast('All conversation history cleared');
  };

  const openNewContactDialog = () => {
    setSidebarMenuOpen(false);
    setHeaderMenuOpen(false);
    setNewContactDialogOpen(true);
  };

  const handleCreateConversation = (input: NewContactInput) => {
    const id = `contact-${Date.now()}`;
    const next: Conversation = {
      id,
      contactName: input.contactName,
      contactHandle: input.contactHandle,
      contactEmail: input.contactEmail,
      contactLocation: input.contactLocation,
      contactBio: input.contactBio,
      title: input.contactName,
      blocked: false,
      messages: [],
    };
    setConversations((items) => [next, ...items]);
    setSelectedContactId(id);
    setNewContactDialogOpen(false);
    if (!contactsDialogOpen) {
      setActiveId(id);
      setMobileChatOpen(true);
    }
    setQuery('');
    showToast(`Started chat with ${input.contactName}`);
  };

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        filteredConversations={filteredConversations}
        activeId={activeId}
        drafts={drafts}
        typingByConversation={typingByConversation}
        query={query}
        conversationFilter={conversationFilter}
        folders={folders}
        activeFolderId={activeFolderId}
        scheduledCount={scheduledMessages.length}
        reminderCount={reminders.length}
        theme={theme}
        hidePreviews={hidePreviews}
        hasPasscode={Boolean(passcodeConfig)}
        userProfile={userProfile}
        mobileChatOpen={mobileChatOpen}
        contactsDialogOpen={contactsDialogOpen}
        sidebarMenuOpen={sidebarMenuOpen}
        onSelectConversation={selectConversation}
        onChangeQuery={setQuery}
        onChangeFilter={setConversationFilter}
        onSelectFolder={setActiveFolderId}
        onOpenFolders={() => setFoldersModalOpen(true)}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        onOpenScheduledManager={() => {
          setScheduledManagerTab('scheduled');
          setScheduledManagerOpen(true);
        }}
        onOpenTemplates={() => setTemplatesModalOpen(true)}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenContacts={() => openContactsDialog(activeId)}
        onToggleSidebarMenu={() => setSidebarMenuOpen((open) => !open)}
        onCloseSidebarMenu={() => setSidebarMenuOpen(false)}
        onOpenNewContact={openNewContactDialog}
        onOpenNewGroup={() => setGroupDialogMode('create')}
        onOpenStarred={() => setStarredOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenQuickSwitcher={() => setQuickSwitcherOpen(true)}
        onToggleHidePreviews={() => setHidePreviews((prev) => !prev)}
        onLockNow={() => setIsLocked(true)}
        onRequestConfirm={(kind) => setConfirmAction({ kind })}
      />

      <main
        className={`chat-panel ${mobileChatOpen ? 'chat-mobile-active' : ''}`}
        onDragEnter={handleChatDragEnter}
        onDragOver={handleChatDragOver}
        onDragLeave={handleChatDragLeave}
        onDrop={handleChatDrop}
      >
        {activeConversation ? (
          <>
            <ChatHeader
              conversation={activeConversation}
              displayName={activeDisplayName}
              profile={activeProfile}
              selfSenderId={currentUser.senderId}
              selfDisplayName={userProfile.displayName}
              isTyping={isActiveContactTyping}
              readReceiptsEnabled={activeReadReceiptsEnabled}
              wallpaper={activeWallpaper}
              customWallpaperUrl={activeConversation.customWallpaperUrl}
              hasCustomWallpaper={activeHasCustomWallpaper}
              globalWallpaper={wallpaper}
              chatSearchOpen={chatSearchOpen}
              sharedDrawerOpen={sharedDrawerOpen}
              wallpaperMenuOpen={wallpaperMenuOpen}
              headerMenuOpen={headerMenuOpen}
              onMobileBack={() => setMobileChatOpen(false)}
              onOpenIdentity={() => {
                if (activeConversation.isGroup) {
                  setGroupDialogMode('manage');
                } else {
                  openContactsDialog(activeConversation.id);
                }
              }}
              onToggleSearch={() => {
                setHeaderMenuOpen(false);
                setWallpaperMenuOpen(false);
                setChatSearchOpen((open) => !open);
                setActiveSearchMatchIdx(0);
              }}
              onToggleSharedDrawer={() => {
                setHeaderMenuOpen(false);
                setWallpaperMenuOpen(false);
                setSharedDrawerOpen((open) => !open);
              }}
              onToggleWallpaperMenu={() => {
                setHeaderMenuOpen(false);
                setWallpaperMenuOpen((open) => !open);
              }}
              onToggleHeaderMenu={() => {
                setWallpaperMenuOpen(false);
                setHeaderMenuOpen((open) => !open);
              }}
              onCloseHeaderMenu={() => setHeaderMenuOpen(false)}
              onSetConversationWallpaper={(wp) => setConversationWallpaper(activeConversation.id, wp)}
              onSetConversationCustomWallpaper={(url) => setConversationCustomWallpaper(activeConversation.id, url)}
              onResetGlobalWallpaper={() => setWallpaper('default')}
              onApplyWallpaperToAll={(wp) => {
                setWallpaper(wp);
                setConversations((items) =>
                  items.map((item) => (item.wallpaper ? { ...item, wallpaper: undefined } : item)),
                );
                setWallpaperMenuOpen(false);
                showToast('Wallpaper applied to all chats');
              }}
              onOpenContacts={() => {
                if (activeConversation.isGroup) {
                  setHeaderMenuOpen(false);
                  setGroupDialogMode('manage');
                } else {
                  openContactsDialog(activeConversation.id);
                }
              }}
              onTogglePin={() => toggleConversationPin(activeConversation.id)}
              onToggleUnread={() => toggleConversationUnread(activeConversation.id)}
              onOpenSearch={() => {
                setChatSearchOpen(true);
                setActiveSearchMatchIdx(0);
              }}
              onToggleMute={() => toggleConversationMute(activeConversation.id)}
              onToggleArchive={() => toggleConversationArchive(activeConversation.id)}
              onToggleReadReceipts={() => toggleConversationReadReceipts(activeConversation.id)}
              onToggleBlock={() => toggleContactBlock(activeConversation.id)}
              onClearMessages={() =>
                setConfirmAction({
                  kind: 'clear-chat-messages',
                  conversationId: activeConversation.id,
                  contactName: activeDisplayName,
                })
              }
              onDeleteChat={() =>
                setConfirmAction({
                  kind: 'delete-chat',
                  conversationId: activeConversation.id,
                  contactName: activeDisplayName,
                })
              }
              onChangeDisappearingDuration={(duration) =>
                updateConversationDisappearing(activeConversation.id, duration)
              }
              onOpenFolders={() => setFoldersModalOpen(true)}
              onOpenScheduledManager={() => {
                setScheduledManagerTab('scheduled');
                setScheduledManagerOpen(true);
              }}
            />

            <div className="chat-body-layout">
              <div
                className={`chat-wallpaper-surface ${resolvedCustomWallpaperUrl ? 'chat-wallpaper-custom' : ''}`}
                data-wallpaper={resolvedCustomWallpaperUrl ? 'default' : activeWallpaper}
                style={resolvedCustomWallpaperUrl ? { backgroundImage: `url("${resolvedCustomWallpaperUrl}")` } : undefined}
              >
                <MessageList
                  conversation={activeConversation}
                  displayName={activeDisplayName}
                  originalName={activeProfile?.originalName}
                  hasNickname={activeProfile?.hasNickname}
                  selfSenderId={currentUser.senderId}
                  selfDisplayName={userProfile.displayName}
                  selfAvatarUrl={userProfile.avatarUrl}
                  reminders={reminders}
                  readReceiptsEnabled={activeReadReceiptsEnabled}
                  isTyping={isActiveContactTyping}
                  unreadMarkerId={activeUnreadMarkerId}
                  chatSearchOpen={chatSearchOpen}
                  chatSearchQuery={chatSearchQuery}
                  chatSearchMatches={chatSearchMatches}
                  safeSearchMatchIdx={safeSearchMatchIdx}
                  activeSearchMatchId={activeSearchMatchId}
                  pinnedDrawerOpen={pinnedDrawerOpen}
                  highlightedMessageId={highlightedMessageId}
                  openPickerId={openPickerId}
                  openMessageMenuId={openMessageMenuId}
                  editingMessage={editingMessage}
                  selectedMessageIds={selectedMessageIds}
                  playingVoiceId={voice.playingVoiceId}
                  voiceProgress={voice.voiceProgress}
                  playbackSpeed={voice.playbackSpeed}
                  showScrollBottom={showScrollBottom}
                  unreadWhileScrolled={unreadWhileScrolled}
                  messageScrollRef={messageScrollRef}
                  endRef={endRef}
                  chatSearchInputRef={chatSearchInputRef}
                  editInputRef={editInputRef}
                  messageRefs={messageRefs}
                  onChangeSearchQuery={(val) => {
                    setChatSearchQuery(val);
                    setActiveSearchMatchIdx(0);
                  }}
                  onCloseSearch={() => {
                    setChatSearchOpen(false);
                    setChatSearchQuery('');
                    setActiveSearchMatchIdx(0);
                  }}
                  onNavigateSearchMatch={navigateSearchMatch}
                  onTogglePinnedDrawer={() => setPinnedDrawerOpen((open) => !open)}
                  onJumpToMessage={jumpToMessage}
                  onTogglePinMessage={toggleMessagePin}
                  onToggleStarMessage={(messageId) => toggleMessageStar(activeConversation.id, messageId)}
                  onToggleSelectMessage={toggleSelectMessage}
                  onClearSelection={() => setSelectedMessageIds([])}
                  onBulkForward={handleBulkForwardStart}
                  onBulkDelete={handleBulkDelete}
                  onOpenPhoto={openPhotoInLightbox}
                  onOpenFile={setPreviewFile}
                  onToggleVoicePlayback={voice.toggleVoicePlayback}
                  onSeekVoice={voice.seekVoice}
                  onCyclePlaybackSpeed={voice.cyclePlaybackSpeed}
                  onVotePoll={(messageId, optionId) => handleVotePoll(activeConversation.id, messageId, optionId)}
                  onChangeEditingText={(messageId, text) => setEditingMessage({ messageId, text })}
                  onSaveEdit={saveEditedMessage}
                  onCancelEdit={() => setEditingMessage(null)}
                  onTogglePicker={setOpenPickerId}
                  onToggleMenu={setOpenMessageMenuId}
                  onToggleReaction={toggleReaction}
                  onStartReply={startReply}
                  onStartForward={setForwardingMessage}
                  onCopyText={(text) => { void copyMessageText(text); }}
                  onStartEdit={startEditMessage}
                  onDeleteMessage={deleteMessage}
                  onOpenRemindMe={setRemindMessage}
                  onScrollMessages={handleMessageScroll}
                  onScrollToLatest={scrollToLatestMessage}
                />

                <ChatComposer
                  conversation={activeConversation}
                  displayName={activeDisplayName}
                  selfSenderId={currentUser.senderId}
                  templates={templates}
                  draft={draft}
                  activeReplyTarget={activeReplyTarget}
                  pendingPhoto={pendingPhoto}
                  pendingFile={pendingFile}
                  pendingVoiceNote={voice.pendingVoiceNote}
                  scheduledFor={scheduledFor}
                  scheduleInputValue={scheduleInputValue}
                  scheduleError={scheduleError}
                  activeScheduledMessages={activeScheduledMessages}
                  emojiPickerOpen={emojiPickerOpen}
                  photoTrayOpen={photoTrayOpen}
                  schedulePopoverOpen={schedulePopoverOpen}
                  isRecording={voice.isRecording}
                  recordingIsReal={voice.recordingIsReal}
                  recordingElapsedMs={voice.recordingElapsedMs}
                  recordingBars={voice.recordingBars}
                  playingVoiceId={voice.playingVoiceId}
                  voiceProgress={voice.voiceProgress}
                  playbackSpeed={voice.playbackSpeed}
                  inputRef={inputRef}
                  photoFileInputRef={photoFileInputRef}
                  attachmentFileInputRef={attachmentFileInputRef}
                  onOpenContacts={() => openContactsDialog(activeConversation.id)}
                  onToggleBlock={() => toggleContactBlock(activeConversation.id)}
                  onSubmit={sendMessage}
                  onChangeDraft={updateDraftText}
                  onKeyDown={handleComposerKeyDown}
                  onPaste={handleComposerPaste}
                  onClearReply={() => setReplyTarget(null)}
                  onInsertEmoji={insertEmojiAtCursor}
                  onToggleEmojiPicker={() => {
                    setPhotoTrayOpen(false);
                    setSchedulePopoverOpen(false);
                    setEmojiPickerOpen((open) => !open);
                  }}
                  onCloseEmojiPicker={() => setEmojiPickerOpen(false)}
                  onTogglePhotoTray={() => {
                    setEmojiPickerOpen(false);
                    setSchedulePopoverOpen(false);
                    setPhotoTrayOpen((open) => !open);
                  }}
                  onSelectPhoto={handleSelectPhoto}
                  onClearPendingPhoto={() => setPendingPhoto(null)}
                  onClearPendingFile={() => setPendingFile(null)}
                  onClearPendingVoice={() => {
                    if (voice.playingVoiceId === 'staged-voice') voice.stopPlayback();
                    voice.setPendingVoiceNote(null);
                  }}
                  onPhotoFileChange={handlePhotoFileChange}
                  onAttachmentFileChange={handleAttachmentFileChange}
                  onOpenPollModal={() => {
                    setEmojiPickerOpen(false);
                    setPhotoTrayOpen(false);
                    setSchedulePopoverOpen(false);
                    setPollModalOpen(true);
                  }}
                  onToggleSchedulePopover={() => {
                    setEmojiPickerOpen(false);
                    openSchedulePopover();
                  }}
                  onApplySchedulePreset={applySchedulePreset}
                  onChangeScheduleInput={(val) => {
                    setScheduleInputValue(val);
                    setScheduleError(null);
                  }}
                  onApplyCustomSchedule={applyCustomSchedule}
                  onClearScheduledDraft={clearScheduledDraft}
                  onSendScheduledNow={sendScheduledMessageNow}
                  onCancelScheduledMessage={cancelScheduledMessage}
                  onStartRecording={() => { void voice.startRecording(); }}
                  onCancelRecording={voice.cancelRecording}
                  onFinishRecording={voice.finishRecordingToStage}
                  onToggleVoicePlayback={voice.toggleVoicePlayback}
                  onCyclePlaybackSpeed={voice.cyclePlaybackSpeed}
                  onOpenTemplatesManager={() => setTemplatesModalOpen(true)}
                />
              </div>

              {sharedDrawerOpen && (
                <SharedMediaDrawer
                  conversation={activeConversation}
                  selfSenderId={currentUser.senderId}
                  contactDisplayName={activeDisplayName}
                  playingVoiceId={voice.playingVoiceId}
                  onClose={() => setSharedDrawerOpen(false)}
                  onOpenPhoto={openPhotoInLightbox}
                  onOpenFile={setPreviewFile}
                  onPlayVoice={voice.toggleVoicePlayback}
                  onJumpToMessage={(messageId) => jumpToMessage(messageId, true)}
                />
              )}
            </div>

            {isDraggingFile && !activeConversation.blocked && (
              <div className="chat-drop-overlay" aria-hidden="true">
                <div className="chat-drop-card">
                  <Icon name="paperclip" size={28} />
                  <strong>Drop photo or file to attach</strong>
                  <span>Your attachment will be staged in the composer</span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="welcome-state">
            <div className="welcome-icon"><Icon name="message" size={30} /></div>
            <h1>Your conversations, in one place.</h1>
            <p>Select a conversation to pick up where you left off, or start a new one.</p>
            <button type="button" className="new-message-button" onClick={openNewContactDialog}>
              <Icon name="plus" size={17} /> New message
            </button>
          </div>
        )}
      </main>

      <ContactManagerDialog
        isOpen={contactsDialogOpen}
        conversations={conversations}
        folders={folders}
        selectedContactId={selectedContactId}
        onSelectContact={setSelectedContactId}
        onClose={() => setContactsDialogOpen(false)}
        onUpdateNickname={updateContactNickname}
        onUpdatePrivateNotes={updateContactNotes}
        onUpdateAvatar={updateContactAvatar}
        onToggleFolder={toggleConversationFolder}
        onToggleBlock={toggleContactBlock}
        onOpenChat={openChatFromContacts}
        onCreateContact={openNewContactDialog}
      />

      <NewContactDialog
        isOpen={newContactDialogOpen}
        onClose={() => setNewContactDialogOpen(false)}
        onCreate={handleCreateConversation}
      />

      <ForwardMessageDialog
        message={forwardingMessage}
        bulkCount={bulkForwardingMessages.length || 1}
        sourceConversationId={activeId}
        conversations={conversations}
        onClose={() => {
          setForwardingMessage(null);
          setBulkForwardingMessages([]);
        }}
        onForward={handleForwardSubmit}
      />

      <QuickSwitcherModal
        isOpen={quickSwitcherOpen}
        conversations={conversations}
        activeConversationId={activeId}
        drafts={drafts}
        onClose={() => setQuickSwitcherOpen(false)}
        onSelectConversation={(conversationId, messageId) => {
          selectConversation(conversationId);
          if (messageId) {
            window.setTimeout(() => jumpToMessage(messageId, true), 120);
          }
        }}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
      />

      <GlobalSearchModal
        isOpen={globalSearchOpen}
        conversations={conversations}
        onClose={() => setGlobalSearchOpen(false)}
        onJumpToMessage={(conversationId, messageId) => {
          selectConversation(conversationId);
          if (messageId) {
            window.setTimeout(() => jumpToMessage(messageId, true), 120);
          }
        }}
        onOpenFile={setPreviewFile}
      />

      <FoldersModal
        isOpen={foldersModalOpen}
        folders={folders}
        conversations={conversations}
        onClose={() => setFoldersModalOpen(false)}
        onCreateFolder={handleCreateFolder}
        onUpdateFolder={handleUpdateFolder}
        onDeleteFolder={handleDeleteFolder}
        onToggleConversationFolder={toggleConversationFolder}
      />

      <ScheduledManagerModal
        isOpen={scheduledManagerOpen}
        initialTab={scheduledManagerTab}
        conversations={conversations}
        scheduledMessages={scheduledMessages}
        reminders={reminders}
        onClose={() => setScheduledManagerOpen(false)}
        onSendScheduledNow={sendScheduledMessageNow}
        onReschedule={handleRescheduleMessage}
        onCancelScheduled={cancelScheduledMessage}
        onJumpToConversation={(conversationId, messageId) => {
          selectConversation(conversationId);
          if (messageId) {
            window.setTimeout(() => jumpToMessage(messageId, true), 120);
          }
        }}
        onDismissReminder={handleDismissReminder}
      />

      <TemplatesModal
        isOpen={templatesModalOpen}
        templates={templates}
        canInsert={Boolean(activeConversation && !activeConversation.blocked)}
        onClose={() => setTemplatesModalOpen(false)}
        onSaveTemplate={handleSaveTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onInsertTemplate={(body) => {
          const next = draft.trim() ? `${draft.trimEnd()} ${body}` : body;
          updateDraftText(next);
          window.requestAnimationFrame(() => inputRef.current?.focus());
        }}
      />

      <RemindMeModal
        message={remindMessage}
        conversationName={activeDisplayName || 'Conversation'}
        onClose={() => setRemindMessage(null)}
        onSaveReminder={handleSaveReminder}
      />

      <PollCreatorModal
        isOpen={pollModalOpen}
        onClose={() => setPollModalOpen(false)}
        onCreate={handleSendPoll}
      />

      <GroupChatDialog
        mode={groupDialogMode}
        groupConversation={activeConversation?.isGroup ? activeConversation : null}
        conversations={conversations}
        folders={folders}
        selfSenderId={currentUser.senderId}
        selfDisplayName={userProfile.displayName}
        onClose={() => setGroupDialogMode(null)}
        onCreateGroup={handleCreateGroup}
        onUpdateGroup={handleUpdateGroup}
      />

      <StarredMessagesDialog
        isOpen={starredOpen}
        conversations={conversations}
        selfSenderId={currentUser.senderId}
        onClose={() => setStarredOpen(false)}
        onJump={(conversationId, messageId) => {
          selectConversation(conversationId);
          window.setTimeout(() => jumpToMessage(messageId, true), 120);
        }}
        onUnstar={(conversationId, messageId) => toggleMessageStar(conversationId, messageId)}
      />

      <SettingsDialog
        isOpen={settingsOpen}
        profile={userProfile}
        theme={theme}
        accent={accent}
        density={density}
        soundEnabled={soundEnabled}
        defaultWallpaper={wallpaper}
        customWallpaperUrl={customWallpaperUrl}
        defaultReadReceipts={readReceiptsEnabled}
        hidePreviews={hidePreviews}
        passcodeConfig={passcodeConfig}
        conversationCount={conversations.length}
        messageCount={totalMessageCount}
        referencedMediaRefs={referencedMediaRefs}
        onClose={() => setSettingsOpen(false)}
        onSaveProfile={handleSaveProfile}
        onChangeTheme={setTheme}
        onChangeAccent={setAccent}
        onChangeDensity={setDensity}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onChangeDefaultWallpaper={setWallpaper}
        onChangeCustomWallpaper={(url) => {
          setCustomWallpaperUrl(url);
          showToast(url ? 'Custom wallpaper saved' : 'Custom wallpaper removed');
        }}
        onToggleDefaultReadReceipts={() => setReadReceiptsEnabled((prev) => !prev)}
        onToggleHidePreviews={() => setHidePreviews((prev) => !prev)}
        onSavePasscode={(config) => {
          setPasscodeConfig(config);
          if (!config) setIsLocked(false);
        }}
        onLockNow={() => setIsLocked(true)}
        onExportBackup={() => { void handleExportBackup(); }}
        onRestoreBackup={(payload, mode) => { void handleRestoreBackup(payload, mode); }}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'clear-all'
            ? 'Clear all conversation history?'
            : confirmAction?.kind === 'clear-chat-messages'
              ? `Clear messages with ${confirmAction.contactName ?? 'this contact'}?`
              : confirmAction?.kind === 'delete-chat'
                ? `Delete chat with ${confirmAction.contactName ?? 'this contact'}?`
                : 'Reset demo data?'
        }
        description={
          confirmAction?.kind === 'clear-all'
            ? 'This permanently removes all conversations, messages, and scheduled messages stored in this browser.'
            : confirmAction?.kind === 'clear-chat-messages'
              ? 'This removes all messages in this thread while keeping the contact and your notes.'
              : confirmAction?.kind === 'delete-chat'
                ? 'This permanently deletes this conversation, its message history, and any scheduled messages in it.'
                : 'This replaces your current conversations and scheduled messages with the original demo workspace.'
        }
        confirmLabel={
          confirmAction?.kind === 'clear-all'
            ? 'Clear all history'
            : confirmAction?.kind === 'clear-chat-messages'
              ? 'Clear messages'
              : confirmAction?.kind === 'delete-chat'
                ? 'Delete chat'
                : 'Reset demo data'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.kind === 'clear-all') {
            clearAllHistory();
          } else if (confirmAction.kind === 'clear-chat-messages' && confirmAction.conversationId) {
            clearChatMessages(confirmAction.conversationId);
          } else if (confirmAction.kind === 'delete-chat' && confirmAction.conversationId) {
            deleteConversation(confirmAction.conversationId);
          } else if (confirmAction.kind === 'reset-demo') {
            resetDemoData();
          }
        }}
      />

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      <OfflineBanner />

      {toast && (
        <div
          key={toast.id}
          className={`app-toast ${toast.actionLabel ? 'app-toast-undo' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button type="button" className="app-toast-action" onClick={toast.onAction}>
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            className="app-toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <Icon name="close" size={13} />
          </button>
          {toast.actionLabel && <span className="app-toast-progress" aria-hidden="true" />}
        </div>
      )}

      {lightboxState && (
        <PhotoLightbox
          items={lightboxState.items}
          activeIndex={lightboxState.index}
          onChangeIndex={(nextIdx) =>
            setLightboxState((prev) => (prev ? { ...prev, index: nextIdx } : null))
          }
          onJumpToMessage={(messageId) => jumpToMessage(messageId, true)}
          onClose={() => setLightboxState(null)}
        />
      )}

      {isLocked && passcodeConfig && (
        <PasscodeLockScreen
          config={passcodeConfig}
          userName={userProfile.displayName}
          onUnlock={() => setIsLocked(false)}
        />
      )}
    </div>
  );
}

export default App;
