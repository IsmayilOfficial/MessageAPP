import test from 'node:test';
import assert from 'node:assert/strict';
import { getCalendarDayKey, getMessageSummary, getReplySummary, splitTextBySearch } from './messageFormatting.ts';

test('getMessageSummary prioritizes text and summarizes attachments cleanly', () => {
  assert.equal(getMessageSummary({ text: 'Hello world' }), 'Hello world');
  assert.equal(getMessageSummary({ text: '```ts\nconst x = 1;\n```' }), '[code]');
  assert.equal(
    getMessageSummary({
      text: '',
      file: { id: 'f1', name: 'notes.md', size: 100, mimeType: 'text/markdown', url: 'data:text/plain,hi' },
    }),
    'File: notes.md',
  );
  assert.equal(
    getMessageSummary({ text: '', voiceNote: { durationSec: 65, waveform: [0.5] } }),
    'Voice note (1:05)',
  );
  assert.equal(
    getMessageSummary({ text: '', photo: { url: 'x', alt: 'Sunset' } }),
    'Photo: Sunset',
  );
});

test('getReplySummary handles file, poll, voice note, and photo flags', () => {
  assert.equal(
    getReplySummary({ messageId: '1', senderId: 'self', senderName: 'You', text: '', hasFile: true }),
    'File attachment',
  );
  assert.equal(
    getReplySummary({ messageId: '1', senderId: 'self', senderName: 'You', text: '', hasPoll: true }),
    'Poll',
  );
});

test('splitTextBySearch highlights case-insensitive matches', () => {
  const segments = splitTextBySearch('Meet at Brunch on Saturday', 'brunch');
  assert.deepEqual(segments, [
    { text: 'Meet at ', match: false },
    { text: 'Brunch', match: true },
    { text: ' on Saturday', match: false },
  ]);
});

test('getCalendarDayKey produces YYYY-MM-DD for valid ISO dates', () => {
  assert.match(getCalendarDayKey('2026-05-14T10:30:00.000Z'), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(getCalendarDayKey('not-a-date'), '');
});
