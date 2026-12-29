import { Conversation, ScheduledMessage } from '../types/messages';

export const IDB_REF_PREFIX = 'idb://';
const DB_NAME = 'mellow-media-db';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';

const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

export function isIdbRef(value?: string | null): value is `idb://${string}` {
  return Boolean(value && value.startsWith(IDB_REF_PREFIX));
}

export function extractIdbKey(ref: string): string {
  return ref.slice(IDB_REF_PREFIX.length);
}

function openMediaDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });
  return dbPromise;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not convert blob to data URL'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  if (!dataUrl.startsWith('data:')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const meta = dataUrl.slice(5, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  const parts = meta.split(';').map((part) => part.trim()).filter(Boolean);
  const isBase64 = parts.some((part) => part.toLowerCase() === 'base64');
  const mime = parts[0] && !parts[0].includes('=') && parts[0].toLowerCase() !== 'base64'
    ? parts[0]
    : 'application/octet-stream';
  try {
    if (!isBase64) {
      return new Blob([decodeURIComponent(payload)], { type: mime });
    }
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export async function saveMediaBlob(blob: Blob, preferredId?: string): Promise<string> {
  const id = preferredId || (
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const ref = `${IDB_REF_PREFIX}${id}`;

  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const existing = objectUrlCache.get(ref);
      if (existing) URL.revokeObjectURL(existing);
      objectUrlCache.set(ref, URL.createObjectURL(blob));
    }
    return ref;
  } catch {
    // Graceful fallback if IndexedDB is blocked in a private browser session.
    return blobToDataUrl(blob);
  }
}

export async function getMediaBlob(refOrUrl: string): Promise<Blob | null> {
  if (!refOrUrl) return null;
  if (isIdbRef(refOrUrl)) {
    try {
      const db = await openMediaDb();
      const key = extractIdbKey(refOrUrl);
      return await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
      });
    } catch {
      return null;
    }
  }
  if (refOrUrl.startsWith('data:')) {
    return dataUrlToBlob(refOrUrl);
  }
  try {
    const res = await fetch(refOrUrl);
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export async function resolveMediaUrl(refOrUrl?: string): Promise<string | undefined> {
  if (!refOrUrl) return undefined;
  if (!isIdbRef(refOrUrl)) return refOrUrl;
  const cached = objectUrlCache.get(refOrUrl);
  if (cached) return cached;
  const blob = await getMediaBlob(refOrUrl);
  if (!blob) return undefined;
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(blob);
    objectUrlCache.set(refOrUrl, url);
    return url;
  }
  return blobToDataUrl(blob);
}

export async function getMediaStorageStats(): Promise<{ count: number; totalBytes: number }> {
  try {
    const db = await openMediaDb();
    return await new Promise<{ count: number; totalBytes: number }>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.openCursor();
      let count = 0;
      let totalBytes = 0;
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          count += 1;
          if (cursor.value instanceof Blob) {
            totalBytes += cursor.value.size;
          }
          cursor.continue();
        } else {
          resolve({ count, totalBytes });
        }
      };
      request.onerror = () => reject(request.error ?? new Error('Failed to inspect media store'));
    });
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export async function cleanupOrphanedMediaBlobs(
  referencedRefs: Set<string>,
): Promise<{ removedCount: number; freedBytes: number }> {
  const keepKeys = new Set<string>();
  for (const ref of referencedRefs) {
    if (isIdbRef(ref)) keepKeys.add(extractIdbKey(ref));
  }

  try {
    const db = await openMediaDb();
    return await new Promise<{ removedCount: number; freedBytes: number }>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.openCursor();
      let removedCount = 0;
      let freedBytes = 0;
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          const key = String(cursor.key);
          if (!keepKeys.has(key)) {
            removedCount += 1;
            if (cursor.value instanceof Blob) {
              freedBytes += cursor.value.size;
            }
            const ref = `${IDB_REF_PREFIX}${key}`;
            const cachedUrl = objectUrlCache.get(ref);
            if (cachedUrl) {
              try { URL.revokeObjectURL(cachedUrl); } catch { /* ignore */ }
              objectUrlCache.delete(ref);
            }
            cursor.delete();
          }
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve({ removedCount, freedBytes });
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clean up media store'));
    });
  } catch {
    return { removedCount: 0, freedBytes: 0 };
  }
}

export async function clearAllMediaBlobs(): Promise<void> {
  for (const url of objectUrlCache.values()) {
    try { URL.revokeObjectURL(url); } catch { /* ignore */ }
  }
  objectUrlCache.clear();
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'));
    });
  } catch {
    // Ignore when IndexedDB is unavailable.
  }
}

export async function readImageAsOptimizedBlob(file: File, maxDim = 1280): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  });

  return new Promise<Blob>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob ?? file),
        'image/jpeg',
        0.86,
      );
    };
    img.onerror = () => resolve(dataUrlToBlob(dataUrl) ?? file);
    img.src = dataUrl;
  });
}

async function resolveRefToDataUrl(ref?: string): Promise<string | undefined> {
  if (!ref) return undefined;
  if (!isIdbRef(ref)) return ref;
  const blob = await getMediaBlob(ref);
  if (!blob) return undefined;
  return blobToDataUrl(blob);
}

async function offloadDataUrlToIdb(url?: string): Promise<string | undefined> {
  if (!url || !url.startsWith('data:') || url.length < 24_000) return url;
  const blob = dataUrlToBlob(url);
  if (!blob) return url;
  return saveMediaBlob(blob);
}

export async function exportMediaAwareData(
  conversations: Conversation[],
  scheduledMessages: ScheduledMessage[],
  profileAvatarUrl?: string,
  customWallpaperUrl?: string,
): Promise<{
  conversations: Conversation[];
  scheduledMessages: ScheduledMessage[];
  profileAvatarUrl?: string;
  customWallpaperUrl?: string;
}> {
  const hydratedConvs = await Promise.all(
    conversations.map(async (conv) => ({
      ...conv,
      avatarUrl: await resolveRefToDataUrl(conv.avatarUrl),
      customWallpaperUrl: await resolveRefToDataUrl(conv.customWallpaperUrl),
      messages: await Promise.all(
        conv.messages.map(async (msg) => {
          const photo = msg.photo
            ? { ...msg.photo, url: (await resolveRefToDataUrl(msg.photo.url)) ?? msg.photo.url }
            : undefined;
          const file = msg.file
            ? { ...msg.file, url: (await resolveRefToDataUrl(msg.file.url)) ?? msg.file.url }
            : undefined;
          const voiceNote = msg.voiceNote?.audioDataUrl
            ? {
                ...msg.voiceNote,
                audioDataUrl: await resolveRefToDataUrl(msg.voiceNote.audioDataUrl),
              }
            : msg.voiceNote;
          return { ...msg, photo, file, voiceNote };
        }),
      ),
    })),
  );

  const hydratedScheduled = await Promise.all(
    scheduledMessages.map(async (item) => ({
      ...item,
      photo: item.photo
        ? { ...item.photo, url: (await resolveRefToDataUrl(item.photo.url)) ?? item.photo.url }
        : undefined,
      file: item.file
        ? { ...item.file, url: (await resolveRefToDataUrl(item.file.url)) ?? item.file.url }
        : undefined,
      voiceNote: item.voiceNote?.audioDataUrl
        ? {
            ...item.voiceNote,
            audioDataUrl: await resolveRefToDataUrl(item.voiceNote.audioDataUrl),
          }
        : item.voiceNote,
    })),
  );

  const hydratedProfileAvatar = await resolveRefToDataUrl(profileAvatarUrl);
  const hydratedCustomWallpaper = await resolveRefToDataUrl(customWallpaperUrl);

  return {
    conversations: hydratedConvs,
    scheduledMessages: hydratedScheduled,
    profileAvatarUrl: hydratedProfileAvatar,
    customWallpaperUrl: hydratedCustomWallpaper,
  };
}

export async function restoreMediaToIdb(
  conversations: Conversation[],
  scheduledMessages: ScheduledMessage[],
  profileAvatarUrl?: string,
  customWallpaperUrl?: string,
): Promise<{
  conversations: Conversation[];
  scheduledMessages: ScheduledMessage[];
  profileAvatarUrl?: string;
  customWallpaperUrl?: string;
}> {
  const nextConvs = await Promise.all(
    conversations.map(async (conv) => ({
      ...conv,
      avatarUrl: await offloadDataUrlToIdb(conv.avatarUrl),
      customWallpaperUrl: await offloadDataUrlToIdb(conv.customWallpaperUrl),
      messages: await Promise.all(
        conv.messages.map(async (msg) => {
          const photo = msg.photo
            ? { ...msg.photo, url: (await offloadDataUrlToIdb(msg.photo.url)) ?? msg.photo.url }
            : undefined;
          const file = msg.file
            ? { ...msg.file, url: (await offloadDataUrlToIdb(msg.file.url)) ?? msg.file.url }
            : undefined;
          const voiceNote = msg.voiceNote?.audioDataUrl
            ? {
                ...msg.voiceNote,
                audioDataUrl: await offloadDataUrlToIdb(msg.voiceNote.audioDataUrl),
              }
            : msg.voiceNote;
          return { ...msg, photo, file, voiceNote };
        }),
      ),
    })),
  );

  const nextScheduled = await Promise.all(
    scheduledMessages.map(async (item) => ({
      ...item,
      photo: item.photo
        ? { ...item.photo, url: (await offloadDataUrlToIdb(item.photo.url)) ?? item.photo.url }
        : undefined,
      file: item.file
        ? { ...item.file, url: (await offloadDataUrlToIdb(item.file.url)) ?? item.file.url }
        : undefined,
      voiceNote: item.voiceNote?.audioDataUrl
        ? {
            ...item.voiceNote,
            audioDataUrl: await offloadDataUrlToIdb(item.voiceNote.audioDataUrl),
          }
        : item.voiceNote,
    })),
  );

  const nextProfileAvatar = await offloadDataUrlToIdb(profileAvatarUrl);
  const nextCustomWallpaper = await offloadDataUrlToIdb(customWallpaperUrl);

  return {
    conversations: nextConvs,
    scheduledMessages: nextScheduled,
    profileAvatarUrl: nextProfileAvatar,
    customWallpaperUrl: nextCustomWallpaper,
  };
}
