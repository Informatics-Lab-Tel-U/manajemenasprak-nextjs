const SIGNATURE_PREFIX = 'v1.';
const encoder = new TextEncoder();

function getAuthHeaderSecret(): string | null {
  const secret = (
    process.env.AUTH_HEADER_SECRET ||
    process.env.INTERNAL_API_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  return secret || null;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacHex(payloadBase64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadBase64));
  return bytesToHex(new Uint8Array(signature));
}

export async function signAuthHeader(payload: unknown): Promise<string> {
  const payloadBase64 = bytesToBase64(encoder.encode(JSON.stringify(payload)));
  const secret = getAuthHeaderSecret();
  if (!secret) {
    return payloadBase64;
  }
  const sigHex = await computeHmacHex(payloadBase64, secret);
  return `${SIGNATURE_PREFIX}${payloadBase64}.${sigHex}`;
}

export async function verifyAuthHeader<T>(headerValue: string | null): Promise<T | null> {
  if (!headerValue) return null;

  try {
    const secret = getAuthHeaderSecret();
    if (headerValue.startsWith(SIGNATURE_PREFIX)) {
      if (!secret) return null;
      const body = headerValue.slice(SIGNATURE_PREFIX.length);
      const lastDot = body.lastIndexOf('.');
      if (lastDot <= 0) return null;

      const payloadBase64 = body.slice(0, lastDot);
      const providedSig = body.slice(lastDot + 1);
      const expectedSig = await computeHmacHex(payloadBase64, secret);
      if (!timingSafeStringEqual(providedSig, expectedSig)) return null;

      const decoded = new TextDecoder().decode(base64ToBytes(payloadBase64));
      return JSON.parse(decoded) as T;
    }

    // Reject unsigned headers in production to prevent any bypass if middleware is skipped.
    if (process.env.NODE_ENV === 'production' || secret) {
      return null;
    }

    const decoded = new TextDecoder().decode(base64ToBytes(headerValue));
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}
