import { ChatMessage, Conversation, Sender } from '../types/messages';

export const currentUser: Sender = {
  senderId: 'self',
  displayName: 'Alex Morgan',
};

export const otherUser: Sender = {
  senderId: 'other',
  displayName: 'John Smith',
};

const dayAgo = new Date(Date.now() - 86400 * 1000).toISOString();

export const initialMessages: ChatMessage[] = [
  {
    sender: currentUser,
    messageId: '1',
    sentDate: dayAgo,
    text: 'Hello from Tartu! How is the sprint wrap-up going?',
    status: 'read',
  },
  {
    sender: otherUser,
    messageId: '4',
    sentDate: dayAgo,
    text: 'Pretty smooth — I just pushed the release notes to https://docs.example.com/releases/q4-summary',
  },
  {
    sender: currentUser,
    messageId: '5',
    sentDate: dayAgo,
    text: 'Awesome, I will review those before our afternoon sync.',
    status: 'read',
  },
  {
    sender: otherUser,
    messageId: '6',
    sentDate: dayAgo,
    text: 'Sounds good, talk soon!',
  },
];

const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
const twoDaysAgo = new Date(Date.now() - 172800 * 1000).toISOString();

export const initialConversations: Conversation[] = [
  {
    id: 'john-smith',
    contactName: 'John Smith',
    contactHandle: '@johnsmith',
    contactEmail: 'john.smith@example.com',
    contactPhone: '+372 5550 1420',
    contactLocation: 'Tartu, Estonia',
    contactBio: 'Product engineering lead working on mobile messaging.',
    blocked: false,
    title: 'Chat',
    pinned: true,
    unreadCount: 0,
    archived: false,
    folderIds: ['work', 'projects'],
    messages: initialMessages,
  },
  {
    id: 'alex-rivera',
    contactName: 'Alex Rivera',
    contactHandle: '@arivera',
    contactEmail: 'alex.rivera@example.com',
    contactPhone: '+1 (415) 555-0194',
    contactLocation: 'San Francisco, CA',
    contactBio: 'Design systems & coffee enthusiast.',
    blocked: false,
    title: 'Alex Rivera',
    pinned: false,
    unreadCount: 2,
    archived: false,
    folderIds: ['friends'],
    messages: [
      {
        sender: currentUser,
        messageId: 'alex-1',
        sentDate: hourAgo,
        text: 'Hey Alex, let me know when you are free for coffee.',
        status: 'read',
      },
      {
        sender: { senderId: 'contact-alex-rivera', displayName: 'Alex Rivera' },
        messageId: 'alex-2',
        sentDate: hourAgo,
        text: 'Tomorrow morning at 10 works great for me!',
      },
      {
        sender: { senderId: 'contact-alex-rivera', displayName: 'Alex Rivera' },
        messageId: 'alex-3',
        sentDate: hourAgo,
        text: 'Want to meet at the cafe near the river?',
      },
    ],
  },
  {
    id: 'elena-kask',
    contactName: 'Elena Kask',
    contactHandle: '@elenakask',
    contactEmail: 'elena.kask@example.com',
    contactPhone: '+372 5550 8831',
    contactLocation: 'Tallinn, Estonia',
    contactBio: 'Research coordinator & operations.',
    blocked: false,
    title: 'Elena Kask',
    pinned: false,
    unreadCount: 0,
    archived: true,
    folderIds: ['work'],
    messages: [
      {
        sender: { senderId: 'contact-elena-kask', displayName: 'Elena Kask' },
        messageId: 'elena-1',
        sentDate: twoDaysAgo,
        text: 'Thanks for sending the notes from last week!',
      },
      {
        sender: currentUser,
        messageId: 'elena-2',
        sentDate: twoDaysAgo,
        text: 'Anytime! Reach out if you need anything else.',
        status: 'read',
      },
    ],
  },
  {
    id: 'weekend-crew',
    contactName: 'Weekend Crew',
    contactHandle: '4 members',
    contactBio: 'Coffee walks, lunch votes, and weekend plans.',
    title: 'Weekend Crew',
    isGroup: true,
    pinned: false,
    unreadCount: 0,
    archived: false,
    folderIds: ['friends'],
    members: [
      { senderId: 'self', displayName: 'Alex Morgan', role: 'admin' },
      { senderId: 'contact-alex-rivera', displayName: 'Alex Rivera', role: 'member' },
      { senderId: 'contact-elena-kask', displayName: 'Elena Kask', role: 'member' },
      { senderId: 'other', displayName: 'John Smith', role: 'member' },
    ],
    messages: [
      {
        sender: { senderId: 'contact-alex-rivera', displayName: 'Alex Rivera' },
        messageId: 'grp-1',
        sentDate: hourAgo,
        text: 'Quick vote for Saturday brunch?',
        poll: {
          id: 'poll-saturday-brunch',
          question: 'Where should we grab Saturday brunch?',
          allowMultiple: false,
          createdAt: hourAgo,
          options: [
            { id: 'opt-1', label: 'Riverfront Bakery', voterIds: ['contact-alex-rivera', 'contact-elena-kask'] },
            { id: 'opt-2', label: 'Corner Roasters', voterIds: ['other'] },
            { id: 'opt-3', label: 'Market Pancakes', voterIds: [] },
          ],
        },
      },
      {
        sender: { senderId: 'contact-elena-kask', displayName: 'Elena Kask' },
        messageId: 'grp-2',
        sentDate: hourAgo,
        text: 'Tagging @Alex Rivera — I dropped the directions snippet here too:\n```txt\nMeet at 10:30 AM\nTable under Alex\n```',
        mentions: ['Alex Rivera'],
        file: {
          id: 'sample-brunch-notes',
          name: 'saturday-brunch-notes.md',
          size: 248,
          mimeType: 'text/markdown',
          url: `data:text/markdown;charset=utf-8,${encodeURIComponent('# Saturday Brunch Plan\n\n- Time: 10:30 AM\n- Location: Riverfront Bakery (patio tables)\n- Reservation: Alex Rivera (4 seats)\n\nBring your camera for the river walk afterward!')}`,
        },
        starred: true,
      },
    ],
  },
];
