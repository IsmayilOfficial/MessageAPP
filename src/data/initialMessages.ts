import { ChatMessage, Conversation, Sender } from '../types/messages';

export const currentUser: Sender = {
  senderId: 'self',
  displayName: 'FM corporation',
};

export const otherUser: Sender = {
  senderId: 'other',
  displayName: 'Ismayil Tahmazov',
};

const dayAgo = new Date(Date.now() - 86400 * 1000).toISOString();

export const initialMessages: ChatMessage[] = [
  {
    sender: currentUser,
    messageId: '1',
    sentDate: dayAgo,
    text: 'Hello from tartu',
  },
  {
    sender: currentUser,
    messageId: '3',
    sentDate: dayAgo,
    text: 'How are you ',
  },
  {
    sender: otherUser,
    messageId: '4',
    sentDate: dayAgo,
    text: 'like shit',
  },
  {
    sender: currentUser,
    messageId: '5',
    sentDate: dayAgo,
    text: 'yes',
  },
  {
    sender: otherUser,
    messageId: '6',
    sentDate: dayAgo,
    text: 'bye',
  },
];

export const initialConversations: Conversation[] = [
  {
    id: 'john-smith',
    contactName: 'John Smith',
    title: 'Chat',
    messages: initialMessages,
  },
];
