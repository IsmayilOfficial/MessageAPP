import { Conversation } from '../types/messages';

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function getContactDisplayName(conversation: Pick<Conversation, 'contactName' | 'nickname'>): string {
  const nick = conversation.nickname?.trim();
  return nick ? nick : conversation.contactName;
}

export interface ContactProfile {
  displayName: string;
  originalName: string;
  hasNickname: boolean;
  handle: string;
  email: string;
  phone: string;
  location: string;
  bio: string;
}

export function getContactProfile(conversation: Conversation): ContactProfile {
  const originalName = conversation.contactName.trim() || 'Contact';
  const nick = conversation.nickname?.trim() ?? '';
  const slug = originalName.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const dotSlug = originalName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');

  return {
    displayName: nick || originalName,
    originalName,
    hasNickname: Boolean(nick && nick !== originalName),
    handle: conversation.contactHandle?.trim() || `@${slug || 'contact'}`,
    email: conversation.contactEmail?.trim() || `${dotSlug || 'contact'}@example.com`,
    phone: conversation.contactPhone?.trim() || 'Not provided',
    location: conversation.contactLocation?.trim() || 'Personal workspace',
    bio: conversation.contactBio?.trim() || 'Direct messaging contact.',
  };
}
