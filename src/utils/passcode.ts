import { PasscodeConfig } from '../types/messages';

export const AUTO_LOCK_OPTIONS: Array<{ value: PasscodeConfig['autoLockMinutes']; label: string }> = [
  { value: 0, label: 'Off' },
  { value: 1, label: '1 min' },
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
];

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasscode(pin: string, salt: string): Promise<string> {
  const material = `mellow-lock-v1:${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const encoded = new TextEncoder().encode(material);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      return fallbackHash(material);
    }
  }
  return fallbackHash(material);
}

export async function createPasscodeConfig(
  pin: string,
  autoLockMinutes: PasscodeConfig['autoLockMinutes'],
): Promise<PasscodeConfig> {
  const salt = generateSalt();
  const hash = await hashPasscode(pin, salt);
  return { hash, salt, autoLockMinutes };
}

export async function verifyPasscode(pin: string, config: PasscodeConfig): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  const candidate = await hashPasscode(pin, config.salt);
  return candidate === config.hash;
}
