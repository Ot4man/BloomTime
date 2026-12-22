import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { join } from 'node:path';
import {
  normalizeEmail,
  validateLogin,
  validateRegistration,
} from './app/core/auth-validation';

interface StoredUser {
  id: string;
  displayName: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredSession {
  id: string;
  userId: string;
  flowerId: number;
  durationMinutes: 5 | 15 | 25;
  elapsedSeconds: number;
  status: 'RUNNING' | 'PAUSED' | 'COMPLETED';
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

interface AuthenticatedRequest extends Request {
  authUserId?: string;
}

const ALLOWED_DURATIONS = new Set<number>([5, 15, 25]);
const VALID_FLOWER_IDS = new Set<number>([1, 2, 3, 4, 5]);
const TOKEN_TTL_SECONDS = 86_400;
const TOKEN_SECRET =
  process.env['SESSION_SECRET'] && process.env['SESSION_SECRET'].length >= 16
    ? process.env['SESSION_SECRET']
    : randomBytes(32).toString('hex');

const usersById = new Map<string, StoredUser>();
const usersByEmail = new Map<string, StoredUser>();
const sessionsById = new Map<string, StoredSession>();

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, user: StoredUser): boolean {
  const candidate = Buffer.from(hashPassword(password, user.salt), 'hex');
  const stored = Buffer.from(user.passwordHash, 'hex');
  if (candidate.length !== stored.length) {
    return false;
  }
  return timingSafeEqual(candidate, stored);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS }),
  ).toString('base64url');
  const signature = createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, providedSig] = parts;
  const expectedSig = createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.sub;
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function computeElapsed(session: StoredSession, nowMs: number): number {
  const total = session.durationMinutes * 60;
  let elapsed = Math.max(0, session.elapsedSeconds);
  if (session.status === 'RUNNING' && session.startedAt) {
    const startedMs = Date.parse(session.startedAt);
    if (!Number.isNaN(startedMs)) {
      elapsed += Math.max(0, (nowMs - startedMs) / 1000);
    }
  }
  return Math.min(total, elapsed);
}

function toPublicSession(session: StoredSession, nowMs = Date.now()) {
  const { userId: _omit, ...rest } = session;
  void _omit;
  return {
    ...rest,
    elapsedSeconds: Math.round(computeElapsed(session, nowMs) * 10) / 10,
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Please sign in to access your garden.' });
    return;
  }
  const userId = verifyToken(header.slice(7).trim());
  if (!userId || !usersById.has(userId)) {
    res.status(401).json({ message: 'Your session expired. Please sign in again.' });
    return;
  }
  req.authUserId = userId;
  next();
}

const browserDistFolder = join(import.meta.dirname, '../browser');
const app = express();
const angularApp = new AngularNodeAppEngine();

app.use(express.json({ limit: '64kb' }));

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'UP', service: 'bloomtime-preview' });
});

// Account registration
app.post('/api/auth/register', (req, res) => {
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';
  const email = typeof req.body?.email === 'string' ? req.body.email : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const check = validateRegistration(displayName, email, password);
  if (!check.valid) {
    res.status(400).json({ message: check.message });
    return;
  }

  const normalized = normalizeEmail(email);
  if (usersByEmail.has(normalized)) {
    res.status(409).json({ message: 'An account with this email already exists.' });
    return;
  }

  const salt = randomBytes(16).toString('hex');
  const user: StoredUser = {
    id: randomUUID(),
    displayName: displayName.trim(),
    email: normalized,
    salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
  };

  usersById.set(user.id, user);
  usersByEmail.set(user.email, user);

  res.status(201).json({ token: signToken(user.id), user: toPublicUser(user) });
});

// Account sign-in
app.post('/api/auth/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const check = validateLogin(email, password);
  if (!check.valid) {
    res.status(400).json({ message: check.message });
    return;
  }

  const user = usersByEmail.get(normalizeEmail(email));
  if (!user || !verifyPassword(password, user)) {
    res.status(401).json({ message: 'Invalid email or password.' });
    return;
  }

  res.json({ token: signToken(user.id), user: toPublicUser(user) });
});

// Current authenticated account profile
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUserId ? usersById.get(req.authUserId) : undefined;
  if (!user) {
    res.status(404).json({ message: 'Account not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

// List user's own focus sessions
app.get('/api/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const nowMs = Date.now();
  const list = Array.from(sessionsById.values())
    .filter((s) => s.userId === req.authUserId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => toPublicSession(s, nowMs));
  res.json(list);
});

// Start a new focus session scoped to the authenticated user
app.post('/api/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.authUserId!;
  const flowerId = Number(req.body?.flowerId);
  const durationMinutes = Number(req.body?.durationMinutes);

  if (!VALID_FLOWER_IDS.has(flowerId)) {
    res.status(400).json({ message: 'Please choose a valid flower.' });
    return;
  }
  if (!ALLOWED_DURATIONS.has(durationMinutes)) {
    res.status(400).json({ message: 'Duration must be 5, 15, or 25 minutes.' });
    return;
  }

  const existingActive = Array.from(sessionsById.values()).find(
    (s) => s.userId === userId && (s.status === 'RUNNING' || s.status === 'PAUSED'),
  );
  if (existingActive) {
    res.status(409).json({ message: 'You already have an active focus session. Finish or reset it first.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const session: StoredSession = {
    id: randomUUID(),
    userId,
    flowerId,
    durationMinutes: durationMinutes as 5 | 15 | 25,
    elapsedSeconds: 0,
    status: 'RUNNING',
    startedAt: nowIso,
    completedAt: null,
    createdAt: nowIso,
  };
  sessionsById.set(session.id, session);
  res.status(201).json(toPublicSession(session));
});

// Pause owned session
app.patch('/api/sessions/:id/pause', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = sessionsById.get(String(req.params['id']));
  if (!session || session.userId !== req.authUserId) {
    res.status(404).json({ message: 'Focus session not found.' });
    return;
  }
  if (session.status !== 'RUNNING') {
    res.status(409).json({ message: 'Only a running session can be paused.' });
    return;
  }
  const nowMs = Date.now();
  session.elapsedSeconds = computeElapsed(session, nowMs);
  session.startedAt = null;
  session.status = 'PAUSED';
  res.json(toPublicSession(session, nowMs));
});

// Resume owned session
app.patch('/api/sessions/:id/resume', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = sessionsById.get(String(req.params['id']));
  if (!session || session.userId !== req.authUserId) {
    res.status(404).json({ message: 'Focus session not found.' });
    return;
  }
  if (session.status !== 'PAUSED') {
    res.status(409).json({ message: 'Only a paused session can be resumed.' });
    return;
  }
  session.startedAt = new Date().toISOString();
  session.status = 'RUNNING';
  res.json(toPublicSession(session));
});

// Reset owned session
app.patch('/api/sessions/:id/reset', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = sessionsById.get(String(req.params['id']));
  if (!session || session.userId !== req.authUserId) {
    res.status(404).json({ message: 'Focus session not found.' });
    return;
  }
  if (session.status === 'COMPLETED') {
    res.status(409).json({ message: 'Completed sessions cannot be reset.' });
    return;
  }
  sessionsById.delete(session.id);
  res.status(204).end();
});

// Complete owned session
app.patch('/api/sessions/:id/complete', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = sessionsById.get(String(req.params['id']));
  if (!session || session.userId !== req.authUserId) {
    res.status(404).json({ message: 'Focus session not found.' });
    return;
  }
  if (session.status !== 'COMPLETED') {
    const nowIso = new Date().toISOString();
    session.elapsedSeconds = session.durationMinutes * 60;
    session.startedAt = null;
    session.completedAt = nowIso;
    session.status = 'COMPLETED';
  }
  res.json(toPublicSession(session));
});

// Static assets
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

// Angular SSR catch-all
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
