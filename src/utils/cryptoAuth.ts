// Web Crypto API password hashing (PBKDF2-SHA256, 100k iterations, random 16-byte salt)
// Ensures plaintext passwords are never stored in Firestore or localStorage.

export const PASSWORD_ALGO = 'PBKDF2-SHA256-100k' as const;
export const ADMIN_KEY_SHA256 =
  'da0fc599fd4b2a6d7914ace6fca44a15c3f6208b7b8b44d3e50af498d9198a1f';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '');
}

export function isValidUsernameKey(key: string): boolean {
  return /^[a-z0-9_-]{3,24}$/.test(key);
}

export function generateSaltHex(): string {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return bytesToHex(salt);
}

function requireSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      'WEBCRYPTO_UNAVAILABLE: Encrypted sign-in requires a secure HTTPS connection (https://) and a modern browser.'
    );
  }
  return subtle;
}

export async function sha256Hex(value: string): Promise<string> {
  const subtle = requireSubtleCrypto();
  const encoded = new TextEncoder().encode(value);
  const digest = await subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPasswordPBKDF2(password: string, saltHex: string): Promise<string> {
  const subtle = requireSubtleCrypto();
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return bytesToHex(new Uint8Array(bits));
}

export async function verifyPasswordPBKDF2(
  password: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  const computed = await hashPasswordPBKDF2(password, saltHex);
  if (computed.length !== expectedHashHex.length) return false;

  // Constant-time comparison
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }
  return diff === 0;
}

export async function isAdminAccessKey(input: string): Promise<boolean> {
  const trimmed = input.trim();
  if (!trimmed) return false;
  const digest = await sha256Hex(trimmed);
  return digest === ADMIN_KEY_SHA256;
}

export function normalizeRecoveryHandle(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('@') && trimmed.includes('.')) {
    return trimmed.replace(/\s+/g, '');
  }
  return trimmed.replace(/[\s\-()@]/g, '');
}

export function normalizeRecoveryFormation(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

export async function hashRecoveryAnswer(
  usernameKey: string,
  kind: 'handle' | 'formation',
  rawValue: string
): Promise<string> {
  const normalized =
    kind === 'handle'
      ? normalizeRecoveryHandle(rawValue)
      : normalizeRecoveryFormation(rawValue);
  return sha256Hex(`${usernameKey}:${kind}:${normalized}`);
}

