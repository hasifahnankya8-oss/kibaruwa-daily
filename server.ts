import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ADMIN_EMAIL = 'hasifahnankya8@gmail.com';
const RESET_TTL_MS = 30 * 60 * 1000; // Strictly 30 minutes
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// In-memory fallback signing key (not listed in .env.example)
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_PATH = path.resolve(DATA_DIR, 'admin-auth.json');

interface AdminAuthStore {
  passwordHash?: string;
  passwordSalt?: string;
  passwordResetAt?: number;
  tokenVersion: number;
  resetTokenHash?: string;
  resetTokenExpiresAt?: number;
  updatedAt: number;
}

interface FirebaseProjectConfig {
  projectId: string;
}

function readFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseProjectConfig;
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();

function ensureAuthStoreDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function readAuthStore(): AdminAuthStore {
  try {
    if (!fs.existsSync(AUTH_STORE_PATH)) {
      return { tokenVersion: 1, updatedAt: Date.now() };
    }
    const raw = fs.readFileSync(AUTH_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminAuthStore>;
    return {
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : undefined,
      passwordSalt: typeof parsed.passwordSalt === 'string' ? parsed.passwordSalt : undefined,
      passwordResetAt:
        typeof parsed.passwordResetAt === 'number' ? parsed.passwordResetAt : undefined,
      tokenVersion: typeof parsed.tokenVersion === 'number' ? parsed.tokenVersion : 1,
      resetTokenHash: typeof parsed.resetTokenHash === 'string' ? parsed.resetTokenHash : undefined,
      resetTokenExpiresAt:
        typeof parsed.resetTokenExpiresAt === 'number' ? parsed.resetTokenExpiresAt : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return { tokenVersion: 1, updatedAt: Date.now() };
  }
}

function writeAuthStore(nextState: AdminAuthStore): void {
  ensureAuthStoreDir();
  const safePath = path.resolve(DATA_DIR, 'admin-auth.json');
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid auth store path');
  }
  fs.writeFileSync(safePath, JSON.stringify(nextState, null, 2), { mode: 0o600 });
}

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPasswordHash(password: string, expectedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function createSessionToken(email: string, tokenVersion: number): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      email,
      ver: tokenVersion,
      exp: expiresAt,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifySessionToken(
  token: string,
  expectedVersion: number
): { email: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      ver?: number;
      exp?: number;
    };
    if (
      decoded.email !== ADMIN_EMAIL ||
      decoded.ver !== expectedVersion ||
      typeof decoded.exp !== 'number' ||
      Date.now() > decoded.exp
    ) {
      return null;
    }
    return { email: decoded.email, exp: decoded.exp };
  } catch {
    return null;
  }
}

// Simple per-IP sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();

function isRateLimited(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(bucketKey) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(bucketKey, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(bucketKey, timestamps);
  return false;
}

function isEmailDeliveryConfigured(): boolean {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0) {
    return true;
  }
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function getSafeBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\/[a-zA-Z0-9.-]+(:\d{1,5})?(\/.*)?$/.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const host = req.get('host') || 'localhost:3000';
  const cleanHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(host) ? host : 'localhost:3000';
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${cleanHost}`;
}

async function sendAdminResetEmail(resetUrl: string): Promise<boolean> {
  const subject = 'Kibaruwa Daily — Admin Password Reset (Valid for 30 Minutes)';
  const textBody = [
    'Hello Admin,',
    '',
    'We received a request to reset the Owner Admin password for Kibaruwa Daily.',
    'Click the link below within 30 minutes to set a new password:',
    '',
    resetUrl,
    '',
    'This link expires in 30 minutes and can only be used once.',
    'If you did not request this reset, you can ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #111827;">
      <h2 style="color: #065f46;">Kibaruwa Daily · Admin Password Reset</h2>
      <p>We received a request to reset the Owner Admin password for <strong>${ADMIN_EMAIL}</strong>.</p>
      <p>This reset link is valid for <strong>30 minutes</strong> and can only be used once:</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="background: #047857; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
          Reset Admin Password
        </a>
      </p>
      <p style="font-size: 12px; color: #4b5563; word-break: break-all;">Or copy and open this link: ${resetUrl}</p>
      <p style="font-size: 12px; color: #6b7280;">If you did not request this password reset, ignore this email.</p>
    </div>
  `;

  if (process.env.RESEND_API_KEY?.trim()) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.SMTP_FROM?.trim() || 'Kibaruwa Daily <onboarding@resend.dev>',
        to: [ADMIN_EMAIL],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Resend delivery failed (${res.status}): ${errText}`);
    }
    return true;
  }

  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS.trim(),
      },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM?.trim() || process.env.SMTP_USER.trim(),
      to: ADMIN_EMAIL,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return true;
  }

  return false;
}

let cachedCerts: Record<string, string> = {};
let cachedCertsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < cachedCertsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public verification keys');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  cachedCertsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

async function verifyOwnerFirebaseIdToken(idToken: string): Promise<{ email: string }> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project ID is not configured');
  }
  const segments = idToken.split('.');
  if (segments.length !== 3) {
    throw new Error('Malformed Firebase ID token');
  }
  const [headerB64, payloadB64, sigB64] = segments;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signature algorithm');
  }
  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
  if (!validSig) {
    throw new Error('Invalid Firebase ID token signature');
  }

  const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    claims.aud !== FIREBASE_PROJECT_ID ||
    claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof claims.exp !== 'number' ||
    claims.exp <= nowSec ||
    typeof claims.iat !== 'number' ||
    claims.iat > nowSec + 300
  ) {
    throw new Error('Expired or invalid Firebase ID token claims');
  }

  if (claims.email?.toLowerCase() !== ADMIN_EMAIL || claims.email_verified !== true) {
    throw new Error('Only the verified owner Admin email can authorize a reset link');
  }

  return { email: claims.email.toLowerCase() };
}

function getEffectivePasswordMode(store: AdminAuthStore): 'env' | 'stored' | 'needs_setup' {
  if (store.passwordResetAt && store.passwordHash && store.passwordSalt) {
    return 'stored';
  }
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0) {
    return 'env';
  }
  if (store.passwordHash && store.passwordSalt) {
    return 'stored';
  }
  return 'needs_setup';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use('/api', express.json({ limit: '64kb' }));

  app.get('/api/admin-auth/status', (_req: Request, res: Response) => {
    const store = readAuthStore();
    const mode = getEffectivePasswordMode(store);
    res.json({
      adminEmail: ADMIN_EMAIL,
      needsInitialSetup: mode === 'needs_setup',
      emailDeliveryConfigured: isEmailDeliveryConfigured(),
    });
  });

  app.get('/api/admin-auth/session', (req: Request, res: Response) => {
    const authHeader = req.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ authenticated: false });
      return;
    }
    const store = readAuthStore();
    const verified = verifySessionToken(token, store.tokenVersion);
    if (!verified) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, email: verified.email, expiresAt: verified.exp });
  });

  app.post('/api/admin-auth/setup', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`setup:${ip}`, 15, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
      return;
    }

    const store = readAuthStore();
    if (getEffectivePasswordMode(store) !== 'needs_setup') {
      res.status(409).json({ error: 'Admin password is already configured. Please sign in.' });
      return;
    }

    const body = req.body as { email?: unknown; password?: unknown; confirmPassword?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (email !== ADMIN_EMAIL) {
      res.status(403).json({
        error: `Admin setup is restricted exclusively to ${ADMIN_EMAIL}.`,
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const nextStore: AdminAuthStore = {
      ...store,
      passwordHash: hash,
      passwordSalt: salt,
      tokenVersion: store.tokenVersion + 1,
      updatedAt: Date.now(),
    };
    writeAuthStore(nextStore);

    res.json({
      ok: true,
      message: 'Admin password saved. Please sign in with your Admin Email and Password.',
    });
  });

  app.post('/api/admin-auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`login:${ip}`, 15, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
      return;
    }

    const body = req.body as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (email !== ADMIN_EMAIL) {
      res.status(403).json({
        error: `Admin login is restricted to the owner email (${ADMIN_EMAIL}) only.`,
      });
      return;
    }

    const store = readAuthStore();
    const mode = getEffectivePasswordMode(store);
    if (mode === 'needs_setup') {
      res.status(400).json({
        error: 'No Admin password has been set yet. Create your Admin password first.',
      });
      return;
    }

    let valid = false;
    if (mode === 'env' && process.env.ADMIN_PASSWORD) {
      valid = timingSafeEqualStr(password, process.env.ADMIN_PASSWORD);
    } else if (store.passwordHash && store.passwordSalt) {
      valid = verifyPasswordHash(password, store.passwordHash, store.passwordSalt);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid Admin email or password.' });
      return;
    }

    const session = createSessionToken(ADMIN_EMAIL, store.tokenVersion);
    res.json({
      ok: true,
      email: ADMIN_EMAIL,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin-auth/forgot-password', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`forgot:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many reset requests. Please wait a few minutes.' });
      return;
    }

    const body = req.body as { email?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (email !== ADMIN_EMAIL) {
      res.status(403).json({
        error:
          'Forgot Password is ONLY available for the Owner Admin account. Employers and Workers sign in with Google.',
      });
      return;
    }

    const store = readAuthStore();
    const rawToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = hashResetToken(rawToken);
    const resetTokenExpiresAt = Date.now() + RESET_TTL_MS;

    writeAuthStore({
      ...store,
      resetTokenHash,
      resetTokenExpiresAt,
      updatedAt: Date.now(),
    });

    const baseUrl = getSafeBaseUrl(req);
    const resetUrl = `${baseUrl}/#/admin/reset-password?token=${rawToken}`;

    if (isEmailDeliveryConfigured()) {
      try {
        await sendAdminResetEmail(resetUrl);
        res.json({
          ok: true,
          emailSent: true,
          expiresInMinutes: 30,
          message: `Reset link sent to ${ADMIN_EMAIL}. This link is valid for 30 minutes.`,
        });
        return;
      } catch (err) {
        console.error('Admin reset email error:', err);
        res.status(502).json({
          error:
            err instanceof Error
              ? `Could not send email: ${err.message}`
              : 'Unable to send reset email.',
        });
        return;
      }
    }

    res.json({
      ok: true,
      emailSent: false,
      requiresOwnerGoogleVerification: true,
      expiresInMinutes: 30,
      message: `Reset request created for ${ADMIN_EMAIL} (valid for 30 minutes). Configure RESEND_API_KEY or SMTP settings in Secrets to send directly to Gmail, or verify with your Owner Google Account below to open the reset link.`,
    });
  });

  // Only reveals the 30-minute reset link in unconfigured-SMTP preview after cryptographic verification
  // of a Google Firebase ID token belonging strictly to verified owner email hasifahnankya8@gmail.com.
  app.post('/api/admin-auth/forgot-password-google-link', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`forgot-google:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few minutes.' });
      return;
    }

    const body = req.body as { idToken?: unknown };
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken) {
      res.status(401).json({ error: 'Missing Google authentication token.' });
      return;
    }

    try {
      await verifyOwnerFirebaseIdToken(idToken);
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : 'Owner verification failed.',
      });
      return;
    }

    const store = readAuthStore();
    const rawToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = hashResetToken(rawToken);
    const resetTokenExpiresAt = Date.now() + RESET_TTL_MS;

    writeAuthStore({
      ...store,
      resetTokenHash,
      resetTokenExpiresAt,
      updatedAt: Date.now(),
    });

    const baseUrl = getSafeBaseUrl(req);
    const resetUrl = `${baseUrl}/#/admin/reset-password?token=${rawToken}`;

    res.json({
      ok: true,
      resetUrl,
      expiresAt: resetTokenExpiresAt,
      expiresInMinutes: 30,
    });
  });

  app.get('/api/admin-auth/verify-reset-token', (req: Request, res: Response) => {
    const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      res.status(400).json({ valid: false, error: 'Invalid or missing password reset link.' });
      return;
    }

    const store = readAuthStore();
    if (!store.resetTokenHash || !store.resetTokenExpiresAt) {
      res.status(400).json({
        valid: false,
        error: 'This password reset link has already been used or does not exist.',
      });
      return;
    }

    if (Date.now() > store.resetTokenExpiresAt) {
      writeAuthStore({
        ...store,
        resetTokenHash: undefined,
        resetTokenExpiresAt: undefined,
        updatedAt: Date.now(),
      });
      res.status(400).json({
        valid: false,
        expired: true,
        error: 'This reset link has expired (valid for 30 minutes). Request a new reset link.',
      });
      return;
    }

    const incomingHash = hashResetToken(token);
    if (!timingSafeEqualStr(incomingHash, store.resetTokenHash)) {
      res.status(400).json({ valid: false, error: 'Invalid password reset link.' });
      return;
    }

    res.json({
      valid: true,
      email: ADMIN_EMAIL,
      expiresAt: store.resetTokenExpiresAt,
    });
  });

  app.post('/api/admin-auth/reset-password', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`reset:${ip}`, 15, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many password reset attempts. Try again shortly.' });
      return;
    }

    const body = req.body as {
      token?: unknown;
      newPassword?: unknown;
      confirmPassword?: unknown;
    };
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      res.status(400).json({ error: 'Invalid or missing reset token.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New Password and Confirm New Password do not match.' });
      return;
    }

    const store = readAuthStore();
    if (!store.resetTokenHash || !store.resetTokenExpiresAt) {
      res.status(400).json({
        error: 'This reset link is invalid or has already been used. Request a new link.',
      });
      return;
    }

    if (Date.now() > store.resetTokenExpiresAt) {
      writeAuthStore({
        ...store,
        resetTokenHash: undefined,
        resetTokenExpiresAt: undefined,
        updatedAt: Date.now(),
      });
      res.status(400).json({
        error: 'This reset link has expired (30-minute limit). Please request a new reset link.',
      });
      return;
    }

    const incomingHash = hashResetToken(token);
    if (!timingSafeEqualStr(incomingHash, store.resetTokenHash)) {
      res.status(400).json({ error: 'Invalid password reset token.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    writeAuthStore({
      passwordHash: hash,
      passwordSalt: salt,
      passwordResetAt: Date.now(),
      tokenVersion: store.tokenVersion + 1, // Invalidates all older sessions
      resetTokenHash: undefined,
      resetTokenExpiresAt: undefined,
      updatedAt: Date.now(),
    });

    res.json({
      ok: true,
      message: 'Password changed successfully, please login as Admin',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kibaruwa Daily server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kibaruwa Daily server:', err);
  process.exit(1);
});
