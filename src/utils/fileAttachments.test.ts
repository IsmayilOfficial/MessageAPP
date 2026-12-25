import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dataUrlToBlob,
  isIdbRef,
} from './mediaStore.ts';
import {
  formatFileSize,
  getFileBadgeLabel,
  getFileExtension,
  getFilePreviewKind,
  inferMimeType,
  isPreviewableFile,
} from './fileAttachments.ts';

test('getFileExtension extracts lowercase extensions cleanly', () => {
  assert.equal(getFileExtension('report.PDF'), 'pdf');
  assert.equal(getFileExtension('archive.tar.gz?v=1'), 'gz');
  assert.equal(getFileExtension('.gitignore'), '');
  assert.equal(getFileExtension('README'), '');
});

test('inferMimeType uses provided type or falls back to known extensions', () => {
  assert.equal(inferMimeType('notes.md'), 'text/markdown');
  assert.equal(inferMimeType('photo.jpg', 'image/jpeg'), 'image/jpeg');
  assert.equal(inferMimeType('blob.bin'), 'application/octet-stream');
});

test('formatFileSize formats bytes, kilobytes, and megabytes', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(24 * 1024), '24 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');
});

test('getFileBadgeLabel caps at 4 chars and falls back to mime family', () => {
  assert.equal(getFileBadgeLabel('saturday-brunch-notes.md'), 'MD');
  assert.equal(getFileBadgeLabel('notes.markdown'), 'MARK');
  assert.equal(getFileBadgeLabel('unnamed', 'application/pdf'), 'PDF');
  assert.equal(getFileBadgeLabel('unknown'), 'FILE');
});

test('getFilePreviewKind classifies text, pdf, media, and binary files', () => {
  assert.equal(getFilePreviewKind({ name: 'notes.md', mimeType: 'text/markdown' }), 'text');
  assert.equal(getFilePreviewKind({ name: 'config.json', mimeType: 'application/json' }), 'text');
  assert.equal(getFilePreviewKind({ name: 'doc.pdf', mimeType: 'application/pdf' }), 'pdf');
  assert.equal(getFilePreviewKind({ name: 'clip.mp3', mimeType: 'audio/mpeg' }), 'audio');
  assert.equal(getFilePreviewKind({ name: 'demo.mp4', mimeType: 'video/mp4' }), 'video');
  assert.equal(getFilePreviewKind({ name: 'pic.png', mimeType: 'image/png' }), 'image');
  assert.equal(getFilePreviewKind({ name: 'archive.zip', mimeType: 'application/zip' }), 'none');
  assert.equal(isPreviewableFile({ name: 'archive.zip', mimeType: 'application/zip' }), false);
  assert.equal(isPreviewableFile({ name: 'script.ts', mimeType: 'application/octet-stream' }), true);
});

test('dataUrlToBlob decodes charset=utf-8 and base64 data URLs and isIdbRef validates refs', async () => {
  assert.equal(isIdbRef('idb://123'), true);
  assert.equal(isIdbRef('data:text/plain,hi'), false);

  const utf8Blob = dataUrlToBlob(`data:text/markdown;charset=utf-8,${encodeURIComponent('# Hello Brunch')}`);
  assert.ok(utf8Blob);
  assert.equal(utf8Blob.type, 'text/markdown');
  assert.equal(await utf8Blob.text(), '# Hello Brunch');

  const b64Blob = dataUrlToBlob(`data:application/json;base64,${btoa('{"ok":true}')}`);
  assert.ok(b64Blob);
  assert.equal(b64Blob.type, 'application/json');
  assert.equal(await b64Blob.text(), '{"ok":true}');
});
