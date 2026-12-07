import crypto from 'crypto';

const DEFAULT_ADMIN_EMAIL = 'admin@x.com';
const DEFAULT_SALT = 'rt-imoveis-2026-salt';
const DEFAULT_SCRYPT_HEX =
  '80f9bc259e45fb0811b619fa9f0f04c1bef1af9f561cdf3d67ec403439ec2bc95898f68129c55e4f4b84c10656e47c09041749131de92b792f57a66c107f6d77';

function getSessionSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SENHA || process.env.ADMIN_PASSWORD;
  if (envSecret && envSecret.trim().length > 0) {
    return crypto.createHash('sha256').update(envSecret).digest('hex');
  }
  const seed = process.env.VERCEL_PROJECT_ID || process.env.APP_URL || 'rt-imoveis-session';
  return crypto.scryptSync(seed, DEFAULT_SALT, 32).toString('hex');
}

export interface AdminSessionPayload {
  email: string;
  role: 'administrador';
  iat: number;
  exp: number;
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  if (typeof email !== 'string' || typeof password !== 'string') return false;
  const expectedEmail = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== expectedEmail) return false;

  const envPassword = process.env.ADMIN_SENHA || process.env.ADMIN_PASSWORD;
  if (envPassword && envPassword.length > 0) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPassword, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const derived = crypto.scryptSync(password, DEFAULT_SALT, 64);
  const expected = Buffer.from(DEFAULT_SCRYPT_HEX, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(email: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    email: email.trim().toLowerCase(),
    role: 'administrador',
    iat: now,
    exp: now + 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader: string | undefined | string[]): string | null {
  if (!authHeader || Array.isArray(authHeader)) return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

export async function verifyRequestAdmin(authHeader: string | undefined | string[]): Promise<AdminSessionPayload | null> {
  const token = extractBearerToken(authHeader);
  if (!token) return null;

  // 1. Custom HMAC server session token (admin@x.com / ADMIN_SENHA)
  const session = verifySessionToken(token);
  if (session) return session;

  // 2. Firebase ID token verification (Google Sign-In owner) via Google tokeninfo endpoint
  if (token.startsWith('firebase:')) {
    const idToken = token.slice(9).trim();
    if (!idToken) return null;
    try {
      const resp = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
      );
      if (!resp.ok) return null;
      const info = (await resp.json()) as {
        email?: string;
        email_verified?: string | boolean;
        aud?: string;
      };
      const verified = info.email_verified === true || info.email_verified === 'true';
      if (verified && info.email && info.email.toLowerCase() === 'jonasweb2rj@gmail.com') {
        return {
          email: info.email.toLowerCase(),
          role: 'administrador',
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}
