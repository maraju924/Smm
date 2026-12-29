import type { Request, Response, NextFunction } from 'express';
import { safeCompareStrings, getClientIp } from './security.ts';

export interface AuditLogRecord {
  id: string;
  timestamp: number;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  summary: string;
  ip?: string;
  metadata?: Record<string, any>;
}

const DEFAULT_ADMIN_EMAILS = ['maraju921@gmail.com'];
const auditLogRingBuffer: AuditLogRecord[] = [];
const processedTrxMemory = new Map<string, { timestamp: number; amount: number; source: string; paymentId?: string }>();

let adminInitAttempted = false;
let adminSdkAvailable = false;
let adminAuthInstance: any = null;
let adminDbInstance: any = null;

function getAdminEmailAllowlist(): string[] {
  const fromEnv = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...fromEnv]));
}

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim());
}

/**
 * Lazily initializes firebase-admin when FIREBASE_SERVICE_ACCOUNT_JSON is provided.
 * Falls back cleanly so local dev / Vercel without service account keeps operating.
 */
export async function getFirebaseAdmin(): Promise<{ available: boolean; auth: any; db: any }> {
  if (adminInitAttempted) {
    return { available: adminSdkAvailable, auth: adminAuthInstance, db: adminDbInstance };
  }
  adminInitAttempted = true;

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawServiceAccount) {
    return { available: false, auth: null, db: null };
  }

  try {
    const { initializeApp, getApps, cert } = await import('firebase-admin/app');
    const { getAuth } = await import('firebase-admin/auth');
    const { getFirestore } = await import('firebase-admin/firestore');

    const serviceAccount = JSON.parse(rawServiceAccount);
    const databaseId =
      process.env.FIRESTORE_DATABASE_ID ||
      'ai-studio-amartrendsmm-b2bb1453-211f-47c1-9b6e-54cd031e4e18';

    const existing = getApps().find((a) => a.name === 'boostlagbe-admin');
    const adminApp =
      existing ||
      initializeApp(
        {
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id,
        },
        'boostlagbe-admin'
      );

    adminAuthInstance = getAuth(adminApp);
    adminDbInstance = getFirestore(adminApp, databaseId);
    adminSdkAvailable = true;
  } catch (err: any) {
    console.warn('[firebaseAdmin] Failed to initialize firebase-admin:', err?.message || err);
    adminSdkAvailable = false;
  }

  return { available: adminSdkAvailable, auth: adminAuthInstance, db: adminDbInstance };
}

export interface VerifiedActor {
  uid: string;
  email: string;
  isAdmin: boolean;
  verifiedByToken: boolean;
}

export async function verifyBearerToken(req: Request): Promise<VerifiedActor | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  const { available, auth, db } = await getFirebaseAdmin();
  if (!available || !auth) return null;

  try {
    const decoded = await auth.verifyIdToken(idToken);
    const uid = String(decoded.uid || '');
    const email = String(decoded.email || '').toLowerCase();
    const allowlist = getAdminEmailAllowlist();
    let isAdmin = allowlist.includes(email);

    if (!isAdmin && db && uid) {
      const snap = await db.collection('admins').doc(uid).get();
      if (snap.exists) isAdmin = true;
    }

    return { uid, email, isAdmin, verifiedByToken: true };
  } catch {
    return null;
  }
}

export function verifyCronAuth(req: Request): boolean {
  const cronSecret = String(process.env.CRON_SECRET || '').trim();
  if (!cronSecret) {
    // Allow local dev testing only when explicitly not in production
    return process.env.NODE_ENV !== 'production' && !process.env.VERCEL;
  }
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const headerSecret = String(req.headers['x-cron-secret'] || '').trim();
  return safeCompareStrings(bearer, cronSecret) || safeCompareStrings(headerSecret, cronSecret);
}

/**
 * Protects admin endpoints:
 * - Always verifies Bearer ID token when Firebase Admin SDK is configured.
 * - Rejects unauthenticated calls in strict mode (ALLOW_INSECURE_CLIENT_API !== 'true' & Admin SDK active).
 * - In legacy/no-service-account mode, requires explicit ALLOW_INSECURE_CLIENT_API=true or non-production dev.
 */
export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  (async () => {
    const adminConfigured = isFirebaseAdminConfigured();
    const allowLegacy =
      process.env.ALLOW_INSECURE_CLIENT_API === 'true' ||
      (!adminConfigured && process.env.NODE_ENV !== 'production');

    if (adminConfigured) {
      const actor = await verifyBearerToken(req);
      if (!actor) {
        res.status(401).json({ error: 'Authentication required. Missing or invalid Firebase ID token.' });
        return;
      }
      if (!actor.isAdmin) {
        res.status(403).json({ error: 'Admin privileges required.' });
        return;
      }
      (req as any).actor = actor;
      next();
      return;
    }

    if (allowLegacy) {
      (req as any).actor = {
        uid: 'legacy-session',
        email: String(req.headers['x-actor-email'] || 'admin-legacy'),
        isAdmin: true,
        verifiedByToken: false,
      } satisfies VerifiedActor;
      next();
      return;
    }

    res.status(503).json({
      error:
        'Server admin auth is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON (recommended) or explicitly configure ALLOW_INSECURE_CLIENT_API=true.',
    });
  })().catch(() => {
    res.status(500).json({ error: 'Authorization check failed.' });
  });
}

export async function writeAuditLog(entry: Omit<AuditLogRecord, 'id' | 'timestamp'>, req?: Request): Promise<AuditLogRecord> {
  const actor = (req as any)?.actor as VerifiedActor | undefined;
  const record: AuditLogRecord = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    actorUid: entry.actorUid || actor?.uid || 'system',
    actorEmail: entry.actorEmail || actor?.email || 'system',
    action: entry.action,
    targetCollection: entry.targetCollection,
    targetId: entry.targetId,
    summary: entry.summary,
    ip: entry.ip || (req ? getClientIp(req) : undefined),
    metadata: entry.metadata,
  };

  auditLogRingBuffer.unshift(record);
  if (auditLogRingBuffer.length > 200) auditLogRingBuffer.pop();

  try {
    const { available, db } = await getFirebaseAdmin();
    if (available && db) {
      await db.collection('audit_logs').doc(record.id).set(record);
    }
  } catch {
    // non-fatal audit persistence error
  }

  return record;
}

export async function listAuditLogs(limitCount: number = 50): Promise<AuditLogRecord[]> {
  try {
    const { available, db } = await getFirebaseAdmin();
    if (available && db) {
      const snap = await db.collection('audit_logs').orderBy('timestamp', 'desc').limit(Math.min(200, limitCount)).get();
      if (!snap.empty) {
        return snap.docs.map((d: any) => d.data() as AuditLogRecord);
      }
    }
  } catch {
    // fallback to ring buffer
  }
  return auditLogRingBuffer.slice(0, limitCount);
}

/**
 * Atomic Transaction ID Idempotency Lock (prevents duplicate TrxID replay/double-credit attacks).
 */
export async function claimTransactionIdLock(
  trxId: string,
  meta: { amount: number; source: string; paymentId?: string; userId?: string }
): Promise<{ acquired: boolean; existing?: any }> {
  const key = String(trxId || '').trim().toUpperCase();
  if (!key) return { acquired: false, existing: { reason: 'empty_trx_id' } };

  const { available, db } = await getFirebaseAdmin();
  if (available && db) {
    try {
      const ref = db.collection('processed_transactions').doc(key);
      const acquired = await db.runTransaction(async (tx: any) => {
        const snap = await tx.get(ref);
        if (snap.exists) return false;
        tx.set(ref, {
          trxId: key,
          ...meta,
          timestamp: Date.now(),
        });
        return true;
      });
      if (!acquired) {
        const snap = await ref.get();
        return { acquired: false, existing: snap.exists ? snap.data() : { trxId: key } };
      }
      processedTrxMemory.set(key, { timestamp: Date.now(), amount: meta.amount, source: meta.source, paymentId: meta.paymentId });
      return { acquired: true };
    } catch {
      // fall through to memory check
    }
  }

  if (processedTrxMemory.has(key)) {
    return { acquired: false, existing: processedTrxMemory.get(key) };
  }
  processedTrxMemory.set(key, { timestamp: Date.now(), amount: meta.amount, source: meta.source, paymentId: meta.paymentId });
  return { acquired: true };
}
