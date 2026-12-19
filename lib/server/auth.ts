import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.join(process.cwd(), '.data');
const ADMIN_PATH = path.join(DATA_DIR, 'admin.json');

interface StoredAdmin {
  email: string;
  salt: string;
  hash: string;
  createdAt: string;
}

interface SessionPayload {
  email: string;
  role: 'admin';
  exp: number;
}

declare global {
  var __pakvaultSessionSecret: string | undefined;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  if (!globalThis.__pakvaultSessionSecret) {
    globalThis.__pakvaultSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__pakvaultSessionSecret;
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

async function readStoredAdmin(): Promise<StoredAdmin | null> {
  try {
    const raw = await fs.readFile(ADMIN_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdmin>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string'
    ) {
      return parsed as StoredAdmin;
    }
    return null;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') return null;
    console.error('Failed to read admin record:', err);
    return null;
  }
}

export async function getAuthStatus(): Promise<{
  mode: 'env' | 'claimed' | 'setup';
  adminEmailHint: string | null;
}> {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;
  if (envPassword && envPassword.length > 0) {
    return {
      mode: 'env',
      adminEmailHint: envEmail || null,
    };
  }
  const stored = await readStoredAdmin();
  if (stored) {
    return {
      mode: 'claimed',
      adminEmailHint: stored.email,
    };
  }
  return {
    mode: 'setup',
    adminEmailHint: null,
  };
}

export async function claimFirstAdmin(
  email: string,
  password: string
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const status = await getAuthStatus();
  if (status.mode !== 'setup') {
    return { ok: false, error: 'Admin account is already configured.' };
  }
  const normalizedEmail = email.trim().toLowerCase();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPassword(password, salt);
  const record: StoredAdmin = {
    email: normalizedEmail,
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${ADMIN_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tmpPath, ADMIN_PATH);
  return { ok: true, email: normalizedEmail };
}

export async function verifyAdminCredentials(
  email: string,
  password: string
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD;
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (envPassword && envPassword.length > 0) {
    const emailMatches = envEmail ? safeEqualString(normalizedEmail, envEmail) : true;
    const passMatches = safeEqualString(password, envPassword);
    if (emailMatches && passMatches) {
      return { ok: true, email: envEmail || normalizedEmail };
    }
    return { ok: false, error: 'Invalid admin email or password.' };
  }

  const stored = await readStoredAdmin();
  if (!stored) {
    return { ok: false, error: 'Admin account has not been set up yet.' };
  }

  const computedHash = hashPassword(password, stored.salt);
  const emailMatches = safeEqualString(normalizedEmail, stored.email.toLowerCase());
  const hashMatches = safeEqualString(computedHash, stored.hash);

  if (emailMatches && hashMatches) {
    return { ok: true, email: stored.email };
  }
  return { ok: false, error: 'Invalid admin email or password.' };
}

export function createSessionToken(email: string): string {
  const payload: SessionPayload = {
    email,
    role: 'admin',
    exp: Date.now() + 1000 * 60 * 60 * 24,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAuthorizationHeader(authHeader: string | null): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  if (!safeEqualString(signature, expectedSig)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      payload.role !== 'admin' ||
      typeof payload.email !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp < Date.now()
    ) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(
  authHeader: string | null
): Promise<{ email: string; uid: string } | null> {
  const localSession = verifyAuthorizationHeader(authHeader);
  if (localSession) {
    return { email: localSession.email, uid: localSession.email };
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.split('.').length !== 3) return null;

  try {
    const { getFirebaseClientConfig } = await import('./firebaseConfig');
    const cfg = await getFirebaseClientConfig();
    if (!cfg?.apiKey) return null;

    const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      cfg.apiKey
    )}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId || !user.email || user.disabled) {
      return null;
    }

    const requiredAdminEmail = (process.env.ADMIN_EMAIL?.trim() || 'ggg@gmail.com').toLowerCase();
    if (user.email.toLowerCase() !== requiredAdminEmail) {
      return null;
    }

    return { email: user.email, uid: user.localId };
  } catch {
    return null;
  }
}
