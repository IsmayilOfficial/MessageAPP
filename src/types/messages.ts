export interface Sender {
  senderId: string;
  displayName: string;
}

export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface PhotoAttachment {
  url: string;
  alt: string;
}

export interface VoiceNoteAttachment {
  durationSec: number;
  waveform: number[];
  audioDataUrl?: string;
}

export interface PollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface PollAttachment {
  id: string;
  question: string;
  options: PollOption[];
  allowMultiple?: boolean;
  createdAt: string;
}

export interface GroupMember {
  senderId: string;
  displayName: string;
  role?: 'admin' | 'member';
}

export interface FileAttachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  url: string;
}

export interface ReplyReference {
  messageId: string;
  senderId: string;
  senderName: string;
  text: string;
  hasPhoto?: boolean;
  hasVoiceNote?: boolean;
  hasPoll?: boolean;
  hasFile?: boolean;
}

export interface ChatMessage {
  sender: Sender;
  messageId: string;
  sentDate: string;
  text: string;
  photo?: PhotoAttachment;
  file?: FileAttachment;
  voiceNote?: VoiceNoteAttachment;
  poll?: PollAttachment;
  reactions?: Record<string, string[]>;
  status?: MessageStatus;
  pinned?: boolean;
  pinnedAt?: string;
  starred?: boolean;
  replyTo?: ReplyReference;
  editedAt?: string;
  forwarded?: boolean;
}

export interface ScheduledMessage {
  id: string;
  conversationId: string;
  scheduledFor: string;
  text: string;
  photo?: PhotoAttachment;
  file?: FileAttachment;
  voiceNote?: VoiceNoteAttachment;
  createdAt: string;
}

export type ConversationFilter = 'all' | 'unread' | 'pinned' | 'archived';

export interface UserProfile {
  displayName: string;
  handle: string;
  statusText: string;
}

export interface Conversation {
  id: string;
  contactName: string;
  nickname?: string;
  blocked?: boolean;
  contactHandle?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactLocation?: string;
  contactBio?: string;
  privateNotes?: string;
  title: string;
  messages: ChatMessage[];
  unreadCount?: number;
  pinned?: boolean;
  archived?: boolean;
  muted?: boolean;
  readReceipts?: boolean;
  wallpaper?: string;
  isGroup?: boolean;
  members?: GroupMember[];
}
