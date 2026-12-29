import test from 'node:test';
import assert from 'node:assert/strict';
import { Conversation } from '../types/messages.ts';
import {
  buildConversationHtmlExport,
  buildConversationJsonExport,
  buildConversationMarkdownExport,
  buildConversationTextExport,
  parseFullBackupJson,
} from './exportConversation.ts';

const sampleConversation: Conversation = {
  id: 'weekend-crew',
  contactName: 'Weekend Crew',
  title: 'Weekend Crew',
  isGroup: true,
  members: [
    { senderId: 'self', displayName: 'Alex Morgan', role: 'admin' },
    { senderId: 'maya', displayName: 'Maya Lin', role: 'member' },
  ],
  messages: [
    {
      sender: { senderId: 'maya', displayName: 'Maya Lin' },
      messageId: 'm1',
      sentDate: '2026-05-01T10:00:00.000Z',
      text: 'Attached the checklist',
      starred: true,
      file: {
        id: 'file-1',
        name: 'checklist.md',
        size: 120,
        mimeType: 'text/markdown',
        url: 'data:text/markdown,hi',
      },
    },
    {
      sender: { senderId: 'self', displayName: 'Alex Morgan' },
      messageId: 'm2',
      sentDate: '2026-05-01T10:02:00.000Z',
      text: '',
      status: 'read',
      poll: {
        id: 'p1',
        question: 'Time?',
        createdAt: '2026-05-01T10:02:00.000Z',
        options: [
          { id: 'o1', label: '10 AM', voterIds: ['self'] },
          { id: 'o2', label: '11 AM', voterIds: [] },
        ],
      },
    },
  ],
};

test('conversation text and json exports include file attachments, polls, and group senders', () => {
  const txt = buildConversationTextExport(sampleConversation, 'self', 'Alex Morgan');
  assert.match(txt, /Maya Lin \[Starred\]/);
  assert.match(txt, /\[File attachment: checklist\.md \(text\/markdown\)\]/);
  assert.match(txt, /\[Poll: Time\?\]/);

  const json = JSON.parse(buildConversationJsonExport(sampleConversation, 'self', 'Alex Morgan'));
  assert.equal(json.conversation.isGroup, true);
  assert.equal(json.messages[0].file.name, 'checklist.md');
  assert.equal(json.messages[1].poll.question, 'Time?');
});

test('parseFullBackupJson validates malformed inputs and normalizes valid backups', () => {
  const bad = parseFullBackupJson('{not json');
  assert.equal(bad.ok, false);

  const missing = parseFullBackupJson('{"conversations":"nope"}');
  assert.equal(missing.ok, false);

  const valid = parseFullBackupJson(
    JSON.stringify({
      conversations: [sampleConversation],
      profile: { displayName: '  Sam  ', handle: '@sam', statusText: 'Online' },
      settings: { theme: 'dark', wallpaper: 'meadow', readReceiptsEnabled: false },
      drafts: { 'weekend-crew': 'draft text', empty: '   ' },
    }),
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.profile.displayName, 'Sam');
    assert.equal(valid.data.settings.theme, 'dark');
    assert.equal(valid.data.settings.readReceiptsEnabled, false);
    assert.deepEqual(valid.data.drafts, { 'weekend-crew': 'draft text' });
  }
});

test('parseFullBackupJson preserves Round 5 preferences, avatar, folders, templates, and reminders', () => {
  const result = parseFullBackupJson(
    JSON.stringify({
      conversations: [sampleConversation],
      profile: {
        displayName: 'Alex Morgan',
        handle: '@alexmorgan',
        statusText: 'Available',
        avatarUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
      settings: {
        theme: 'light',
        wallpaper: 'default',
        readReceiptsEnabled: true,
        accent: 'ocean',
        density: 'compact',
        soundEnabled: false,
      },
      folders: [{ id: 'work', name: 'Work', color: '#0f82b8' }],
      templates: [{ id: 'tpl-1', title: 'Ack', body: 'Got it!' }],
      reminders: [
        {
          id: 'rem-1',
          conversationId: 'weekend-crew',
          messageId: 'm1',
          remindAt: '2026-06-01T15:00:00.000Z',
          note: 'Follow up',
          createdAt: '2026-06-01T12:00:00.000Z',
        },
      ],
    }),
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.profile.avatarUrl, 'data:image/png;base64,iVBORw0KGgo=');
    assert.equal(result.data.settings.accent, 'ocean');
    assert.equal(result.data.settings.density, 'compact');
    assert.equal(result.data.settings.soundEnabled, false);
    assert.equal(result.data.folders?.length, 1);
    assert.equal(result.data.templates?.length, 1);
    assert.equal(result.data.reminders?.length, 1);
  }
});

test('markdown and printable html exports format rich content and escape untrusted html', () => {
  const md = buildConversationMarkdownExport(sampleConversation, 'self', 'Alex Morgan');
  assert.match(md, /^# Weekend Crew/m);
  assert.match(md, /`checklist\.md`/);
  assert.match(md, /\*\*Poll:\*\* Time\?/);

  const xssConv: Conversation = {
    ...sampleConversation,
    messages: [
      {
        sender: { senderId: 'maya', displayName: 'Maya <script>' },
        messageId: 'mx1',
        sentDate: '2026-05-01T10:00:00.000Z',
        text: '<img src=x onerror=alert(1)> & "hello"',
      },
    ],
  };
  const html = buildConversationHtmlExport(xssConv, 'self', 'Alex Morgan');
  assert.match(html, /@media print/);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;hello&quot;/);
});

test('parseFullBackupJson preserves customWallpaperUrl and hidePreviews settings', () => {
  const result = parseFullBackupJson(
    JSON.stringify({
      conversations: [sampleConversation],
      settings: {
        theme: 'dark',
        wallpaper: 'default',
        customWallpaperUrl: 'data:image/jpeg;base64,abc123',
        readReceiptsEnabled: true,
        hidePreviews: true,
      },
    }),
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.settings.customWallpaperUrl, 'data:image/jpeg;base64,abc123');
    assert.equal(result.data.settings.hidePreviews, true);
  }
});
