import { FileAttachment } from '../types/messages';
import { getMediaBlob, saveMediaBlob } from './mediaStore';

export const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB per file in IndexedDB

export type FilePreviewKind = 'text' | 'pdf' | 'audio' | 'video' | 'image' | 'none';

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'log', 'xml', 'yaml', 'yml',
  'js', 'jsx', 'ts', 'tsx', 'css', 'html', 'htm', 'svg', 'py', 'sh', 'sql', 'env',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  txt: 'text/plain',
  md: 'text/markdown',
  json: 'application/json',
  csv: 'text/csv',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
  mp4: 'video/mp4',
  zip: 'application/zip',
};

export function getFileExtension(filename: string): string {
  const clean = filename.trim().split('?')[0];
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return '';
  return clean.slice(dotIdx + 1).toLowerCase();
}

export function inferMimeType(filename: string, providedType?: string): string {
  if (providedType && providedType.trim()) return providedType.trim();
  const ext = getFileExtension(filename);
  return EXTENSION_MIME_MAP[ext] ?? 'application/octet-stream';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFileBadgeLabel(filename: string, mimeType?: string): string {
  const ext = getFileExtension(filename);
  if (ext) return ext.slice(0, 4).toUpperCase();
  if (mimeType?.includes('pdf')) return 'PDF';
  if (mimeType?.startsWith('text/')) return 'TXT';
  if (mimeType?.startsWith('audio/')) return 'AUD';
  if (mimeType?.startsWith('video/')) return 'VID';
  return 'FILE';
}

export function getFilePreviewKind(file: Pick<FileAttachment, 'name' | 'mimeType'>): FilePreviewKind {
  const mime = (file.mimeType || '').toLowerCase();
  const ext = getFileExtension(file.name);
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (mime.startsWith('image/') && ext !== 'svg') return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return 'none';
}

export function isPreviewableFile(file: Pick<FileAttachment, 'name' | 'mimeType'>): boolean {
  return getFilePreviewKind(file) !== 'none';
}

export async function createFileAttachmentFromFile(file: File): Promise<FileAttachment> {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error(`File exceeds the ${formatFileSize(MAX_ATTACHMENT_BYTES)} limit.`);
  }
  const url = await saveMediaBlob(file);
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `file-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: file.name || 'attachment',
    size: file.size,
    mimeType: inferMimeType(file.name, file.type),
    url,
  };
}

export async function downloadFileAttachment(file: FileAttachment): Promise<void> {
  const blob = await getMediaBlob(file.url);
  if (blob) {
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = file.name || 'download';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return;
  }
  const anchor = document.createElement('a');
  anchor.href = file.url;
  anchor.download = file.name || 'download';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
