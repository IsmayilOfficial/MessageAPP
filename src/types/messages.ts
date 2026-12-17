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
}

export interface ChatMessage {
  sender: Sender;
  messageId: string;
  sentDate: string;
  text: string;
  photo?: PhotoAttachment;
  voiceNote?: VoiceNoteAttachment;
  reactions?: Record<string, string[]>;
  status?: MessageStatus;
  pinned?: boolean;
  pinnedAt?: string;
}

export interface ScheduledMessage {
  id: string;
  conversationId: string;
  scheduledFor: string;
  text: string;
  photo?: PhotoAttachment;
  voiceNote?: VoiceNoteAttachment;
  createdAt: string;
}

export type ConversationFilter = 'all' | 'unread' | 'pinned' | 'archived';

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
}

