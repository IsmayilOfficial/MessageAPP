import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLocalLinkPreview,
  collectReferencedMediaRefs,
  formatDisappearingShort,
  formatRemainingTime,
  getActiveMentionQuery,
} from './productivity.ts';
import { Conversation } from '../types/messages.ts';

test('buildLocalLinkPreview formats safe URLs and rejects unsafe protocols', () => {
  const preview = buildLocalLinkPreview('https://www.docs.example.com/releases/q4-summary/');
  assert.ok(preview);
  assert.equal(preview.hostname, 'docs.example.com');
  assert.equal(preview.title, 'Q4 summary');
  assert.equal(preview.subtitle, 'docs.example.com/releases/q4-summary');
  assert.equal(preview.monogram, 'DO');

  assert.equal(buildLocalLinkPreview('javascript:alert(1)'), null);
  assert.equal(buildLocalLinkPreview('not a url'), null);
});

test('getActiveMentionQuery detects @ mentions at word boundaries only', () => {
  assert.deepEqual(getActiveMentionQuery('Hey @ma', 7), { start: 4, query: 'ma' });
  assert.deepEqual(getActiveMentionQuery('@alex', 5), { start: 0, query: 'alex' });
  assert.equal(getActiveMentionQuery('email@example.com', 17), null);
  assert.equal(getActiveMentionQuery('no mention here', 15), null);
});

test('disappearing timer helpers format durations and remaining time', () => {
  assert.equal(formatDisappearingShort(0), '');
  assert.equal(formatDisappearingShort(60), '1m');
  assert.equal(formatDisappearingShort(3600), '1h');
  assert.equal(formatDisappearingShort(86400), '24h');

  const now = Date.parse('2026-06-01T12:00:00.000Z');
  assert.equal(formatRemainingTime('2026-06-01T12:00:30.000Z', now), '30s');
  assert.equal(formatRemainingTime('2026-06-01T12:04:10.000Z', now), '5m');
  assert.equal(formatRemainingTime('2026-06-01T11:59:59.000Z', now), 'Expiring');
});

test('collectReferencedMediaRefs captures profile, contact, message, and scheduled idb refs', () => {
  const convs: Conversation[] = [
    {
      id: 'c1',
      contactName: 'Alex',
      avatarUrl: 'idb://avatar-c1',
      messages: [
        {
          sender: { senderId: 'self', displayName: 'Me' },
          messageId: 'm1',
          sentDate: '2026-06-01T12:00:00.000Z',
          text: '',
          photo: { url: 'idb://photo-1', alt: 'Photo' },
          file: { id: 'f1', name: 'a.pdf', size: 100, mimeType: 'application/pdf', url: 'idb://file-1' },
          voiceNote: { id: 'v1', durationSec: 5, waveform: [0.5], audioDataUrl: 'idb://voice-1' },
        },
      ],
    },
  ];
  const refs = collectReferencedMediaRefs(
    convs,
    [
      {
        id: 's1',
        conversationId: 'c1',
        scheduledFor: '2026-06-02T12:00:00.000Z',
        createdAt: '2026-06-01T12:00:00.000Z',
        text: '',
        photo: { url: 'idb://sched-photo', alt: 'Sched' },
      },
    ],
    { displayName: 'Me', handle: '@me', statusText: 'Here', avatarUrl: 'idb://profile-avatar' },
  );

  assert.deepEqual(
    [...refs].sort(),
    [
      'idb://avatar-c1',
      'idb://file-1',
      'idb://photo-1',
      'idb://profile-avatar',
      'idb://sched-photo',
      'idb://voice-1',
    ],
  );
});
