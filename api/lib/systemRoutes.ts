import { Router, type Request, type Response } from 'express';
import {
  generateTotpSecret,
  verifyTotpToken,
  buildOtpAuthUri,
  generateRecoveryCodes,
  hashSecretValue,
  validateUpstreamUrl,
} from './security.ts';
import {
  isFirebaseAdminConfigured,
  getFirebaseAdmin,
  requireAdminAuth,
  verifyCronAuth,
  verifyBearerToken,
  writeAuditLog,
  listAuditLogs,
} from './firebaseAdmin.ts';
import {
  getNotificationConfigStatus,
  sendTelegramAlert,
  sendEmailNotification,
  notifyAdminLowBalance,
} from './notifications.ts';
import {
  getPaymentGatewaysStatus,
  createUddoktaPayCheckout,
  verifyUddoktaPayInvoice,
  createSslCommerzSession,
} from './payments.ts';
import { detectStuckOrders, isUpstreamServiceHealthy } from '../../src/utils/watchdog.ts';
import { calculateOrderRefundAmount, calculateMarkedUpBdtRate } from '../../src/utils/pricing.ts';

interface StoredTwoFactorRecord {
  enabled: boolean;
  secret: string;
  recoveryHashes: string[];
  updatedAt: number;
}

const twoFactorMemory = new Map<string, StoredTwoFactorRecord>();

async function getTwoFactorRecord(uid: string): Promise<StoredTwoFactorRecord | null> {
  const { available, db } = await getFirebaseAdmin();
  if (available && db) {
    try {
      const snap = await db.collection('user_secrets').doc(uid).get();
      if (snap.exists) {
        return snap.data() as StoredTwoFactorRecord;
      }
    } catch {
      // fall back to memory
    }
  }
  return twoFactorMemory.get(uid) || null;
}

async function saveTwoFactorRecord(uid: string, record: StoredTwoFactorRecord): Promise<void> {
  twoFactorMemory.set(uid, record);
  const { available, db } = await getFirebaseAdmin();
  if (available && db) {
    await db.collection('user_secrets').doc(uid).set(record, { merge: true });
    await db.collection('users').doc(uid).set({ twoFactorEnabled: record.enabled, updatedAt: Date.now() }, { merge: true });
  }
}

async function loadGlobalSettings(fallbackDb: any): Promise<Record<string, any>> {
  try {
    const { available, db } = await getFirebaseAdmin();
    if (available && db) {
      const snap = await db.collection('settings').doc('global').get();
      if (snap.exists) return snap.data() || {};
    }
  } catch {
    // ignore
  }
  try {
    if (fallbackDb?.getDoc && fallbackDb?.doc) {
      const snap = await fallbackDb.getDoc(fallbackDb.doc(fallbackDb.db, 'settings', 'global'));
      if (snap?.exists?.()) return snap.data() || {};
    }
  } catch {
    // ignore
  }
  return {};
}

function mapUpstreamStatus(raw: any): string {
  const s = String(raw || '').toLowerCase();
  if (s.includes('pending')) return 'pending';
  if (s.includes('processing')) return 'processing';
  if (s.includes('progress')) return 'in_progress';
  if (s.includes('completed')) return 'completed';
  if (s.includes('partial')) return 'partial';
  if (s.includes('cancel') || s.includes('refund')) return 'canceled';
  return 'in_progress';
}

export function createSystemRouter(deps: {
  fallbackDb: any;
  getServerTelemetry: () => Record<string, any>;
}): Router {
  const router = Router();

  // ==========================================================================
  // 1. PUBLIC PAYMENT GATEWAY CAPABILITIES (no secrets exposed)
  // ==========================================================================
  router.get('/api/payments/gateways', async (_req: Request, res: Response) => {
    const settings = await loadGlobalSettings(deps.fallbackDb);
    res.json({
      status: 'success',
      gateways: getPaymentGatewaysStatus(settings),
    });
  });

  // ==========================================================================
  // 2. ADMIN SYSTEM & SECURITY OVERVIEW
  // ==========================================================================
  router.get('/api/system/overview', requireAdminAuth, async (_req: Request, res: Response) => {
    const settings = await loadGlobalSettings(deps.fallbackDb);
    const auditLogs = await listAuditLogs(25);

    res.json({
      status: 'success',
      telemetry: deps.getServerTelemetry(),
      security: {
        firebaseAdminConfigured: isFirebaseAdminConfigured(),
        cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
        webhookSecretConfigured: Boolean(process.env.ZINIPAY_WEBHOOK_SECRET?.trim()),
        strictAdminAuthActive:
          isFirebaseAdminConfigured() || process.env.ALLOW_INSECURE_CLIENT_API !== 'true',
        rateLimiterActive: true,
        securityHeadersActive: true,
        ssrfProtectionActive: true,
      },
      notifications: getNotificationConfigStatus(),
      gateways: getPaymentGatewaysStatus(settings),
      recentAuditLogs: auditLogs,
    });
  });

  router.get('/api/admin/audit-logs', requireAdminAuth, async (req: Request, res: Response) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const logs = await listAuditLogs(limit);
    res.json({ status: 'success', logs });
  });

  // ==========================================================================
  // 3. STUCK ORDER WATCHDOG (Admin)
  // ==========================================================================
  router.get('/api/admin/watchdog', requireAdminAuth, async (_req: Request, res: Response) => {
    const { available, db } = await getFirebaseAdmin();
    if (!available || !db) {
      res.json({
        status: 'success',
        source: 'client_required',
        message: 'Set FIREBASE_SERVICE_ACCOUNT_JSON to enable server-side order watchdog scanning.',
        alerts: [],
      });
      return;
    }

    try {
      const settings = await loadGlobalSettings(deps.fallbackDb);
      const snap = await db
        .collection('orders')
        .where('status', 'in', ['pending', 'processing', 'in_progress'])
        .limit(500)
        .get();
      const orders = snap.docs.map((d: any) => ({ id: d.id, ...(d.data() || {}) }));
      const alerts = detectStuckOrders(orders, Date.now(), {
        pendingMinutes: settings.stuckOrderPendingMinutes || 30,
        processingMinutes: settings.stuckOrderProcessingMinutes || 120,
      });
      res.json({
        status: 'success',
        source: 'server_admin',
        scannedCount: orders.length,
        alerts,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Watchdog scan failed' });
    }
  });

  // ==========================================================================
  // 4. TOTP 2FA MANAGEMENT (RFC 6238)
  // ==========================================================================
  router.get('/api/security/2fa/status', requireAdminAuth, async (req: Request, res: Response) => {
    const actor = (req as any).actor;
    const uid = String(req.query.uid || actor?.uid || 'admin');
    const rec = await getTwoFactorRecord(uid);
    res.json({
      status: 'success',
      enabled: Boolean(rec?.enabled),
      recoveryCodesRemaining: rec?.recoveryHashes?.length || 0,
      updatedAt: rec?.updatedAt || null,
    });
  });

  router.post('/api/security/2fa/setup', requireAdminAuth, async (req: Request, res: Response) => {
    const actor = (req as any).actor;
    const uid = String(req.body?.uid || actor?.uid || 'admin');
    const reqHost = String(req.get('host') || 'smm.khatirajbd.com').replace(/:\d+$/, '');
    const email = String(req.body?.email || actor?.email || `admin@${reqHost}`);

    const secret = generateTotpSecret(20);
    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryHashes = recoveryCodes.map(hashSecretValue);

    await saveTwoFactorRecord(uid, {
      enabled: false,
      secret,
      recoveryHashes,
      updatedAt: Date.now(),
    });

    await writeAuditLog(
      {
        actorUid: actor?.uid || uid,
        actorEmail: email,
        action: '2fa_setup_initiated',
        targetCollection: 'user_secrets',
        targetId: uid,
        summary: `Initiated TOTP 2FA setup for ${email}`,
      },
      req
    );

    res.json({
      status: 'success',
      secret,
      otpAuthUri: buildOtpAuthUri(email, secret, 'Boostlagbe.com'),
      recoveryCodes,
    });
  });

  router.post('/api/security/2fa/verify', requireAdminAuth, async (req: Request, res: Response) => {
    const actor = (req as any).actor;
    const uid = String(req.body?.uid || actor?.uid || 'admin');
    const token = String(req.body?.token || '').trim();
    const rec = await getTwoFactorRecord(uid);

    if (!rec?.secret) {
      res.status(400).json({ error: '2FA setup not found. Start setup first.' });
      return;
    }

    const tokenValid = verifyTotpToken(rec.secret, token, 1);
    const hashed = hashSecretValue(token);
    const recoveryIdx = !tokenValid ? rec.recoveryHashes.indexOf(hashed) : -1;

    if (!tokenValid && recoveryIdx === -1) {
      res.status(400).json({ error: 'Invalid 6-digit authenticator code or recovery code.' });
      return;
    }

    const nextRecovery =
      recoveryIdx >= 0 ? rec.recoveryHashes.filter((_, i) => i !== recoveryIdx) : rec.recoveryHashes;

    await saveTwoFactorRecord(uid, {
      ...rec,
      enabled: true,
      recoveryHashes: nextRecovery,
      updatedAt: Date.now(),
    });

    await writeAuditLog(
      {
        actorUid: actor?.uid || uid,
        actorEmail: actor?.email || 'admin',
        action: '2fa_enabled_or_verified',
        targetCollection: 'user_secrets',
        targetId: uid,
        summary: recoveryIdx >= 0 ? '2FA verified via recovery code' : 'TOTP 2FA verified and enabled',
      },
      req
    );

    res.json({
      status: 'success',
      verified: true,
      enabled: true,
      recoveryCodeUsed: recoveryIdx >= 0,
      recoveryCodesRemaining: nextRecovery.length,
    });
  });

  router.post('/api/security/2fa/disable', requireAdminAuth, async (req: Request, res: Response) => {
    const actor = (req as any).actor;
    const uid = String(req.body?.uid || actor?.uid || 'admin');
    const token = String(req.body?.token || '').trim();
    const rec = await getTwoFactorRecord(uid);

    if (!rec || !rec.enabled) {
      res.json({ status: 'success', enabled: false });
      return;
    }

    const tokenValid = verifyTotpToken(rec.secret, token, 1);
    const recoveryValid = rec.recoveryHashes.includes(hashSecretValue(token));
    if (!tokenValid && !recoveryValid) {
      res.status(400).json({ error: 'Provide a valid 6-digit TOTP code or recovery code to disable 2FA.' });
      return;
    }

    await saveTwoFactorRecord(uid, {
      enabled: false,
      secret: '',
      recoveryHashes: [],
      updatedAt: Date.now(),
    });

    await writeAuditLog(
      {
        actorUid: actor?.uid || uid,
        actorEmail: actor?.email || 'admin',
        action: '2fa_disabled',
        targetCollection: 'user_secrets',
        targetId: uid,
        summary: 'Disabled TOTP 2FA',
      },
      req
    );

    res.json({ status: 'success', enabled: false });
  });

  // ==========================================================================
  // 5. NOTIFICATION STATUS & TEST ENDPOINTS
  // ==========================================================================
  router.get('/api/notifications/status', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ status: 'success', ...getNotificationConfigStatus() });
  });

  router.post('/api/notifications/test-telegram', requireAdminAuth, async (req: Request, res: Response) => {
    const customMsg = String(req.body?.message || '').trim();
    const result = await sendTelegramAlert(
      customMsg ||
        `✅ <b>Boostlagbe.com Test Alert</b>\nটেলিগ্রাম বট নোটিফিকেশন সফলভাবে কাজ করছে!\nসময়: ${new Date().toISOString()}`
    );
    await writeAuditLog(
      {
        actorUid: (req as any).actor?.uid || 'admin',
        actorEmail: (req as any).actor?.email || 'admin',
        action: 'notification_test_telegram',
        summary: result.sent ? 'Sent test Telegram alert' : `Telegram test failed: ${result.reason}`,
      },
      req
    );
    res.status(result.sent ? 200 : 400).json({ status: result.sent ? 'success' : 'error', result });
  });

  router.post('/api/notifications/test-email', requireAdminAuth, async (req: Request, res: Response) => {
    const to = String(req.body?.to || (req as any).actor?.email || '').trim();
    const reqHost = String(req.get('host') || 'smm.khatirajbd.com');
    const result = await sendEmailNotification({
      to,
      subject: `${reqHost} — Test Email Notification`,
      title: 'ইমেইল নোটিফিকেশন সফল হয়েছে ✅',
      bodyHtml:
        '<p>আপনার Resend ইমেইল সার্ভিস সঠিকভাবে কনফিগার করা হয়েছে। ডিপোজিট রসিদ, রিফান্ড ও সিকিউরিটি অ্যালার্ট এই সিস্টেম দিয়ে পাঠানো হবে।</p>',
      ctaLabel: 'ড্যাশবোর্ডে যান',
      ctaUrl: `${req.protocol}://${reqHost}`,
    });
    res.status(result.sent ? 200 : 400).json({ status: result.sent ? 'success' : 'error', result });
  });

  // ==========================================================================
  // 6. BACKUP PAYMENT GATEWAYS (UddoktaPay & SSLCommerz)
  // ==========================================================================
  router.post('/api/payments/uddoktapay/create', async (req: Request, res: Response) => {
    const { amount, email, fullName, redirectUrl, cancelUrl, metadata } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 10) {
      res.status(400).json({ error: 'Minimum deposit amount is 10 BDT' });
      return;
    }
    const settings = await loadGlobalSettings(deps.fallbackDb);
    const host = req.get('host') || 'smm.khatirajbd.com';
    const origin = `${req.protocol}://${host}`;
    const result = await createUddoktaPayCheckout({
      fullName: String(fullName || 'Customer'),
      email: String(email || `user@${host.replace(/:\d+$/, '')}`),
      amount: numAmount,
      redirectUrl: String(redirectUrl || `${origin}/?tab=add-funds&gateway=uddoktapay&status=success`),
      cancelUrl: String(cancelUrl || `${origin}/?tab=add-funds&gateway=uddoktapay&status=cancel`),
      webhookUrl: `${origin}/api/payments/uddoktapay/webhook`,
      metadata,
      baseUrlOverride: settings.uddoktapayBaseUrl,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ status: 'success', paymentUrl: result.paymentUrl });
  });

  router.post('/api/payments/uddoktapay/verify', async (req: Request, res: Response) => {
    const invoiceId = String(req.body?.invoiceId || req.body?.invoice_id || '').trim();
    if (!invoiceId) {
      res.status(400).json({ error: 'invoiceId is required' });
      return;
    }
    const settings = await loadGlobalSettings(deps.fallbackDb);
    const result = await verifyUddoktaPayInvoice(invoiceId, settings.uddoktapayBaseUrl);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ status: 'success', ...result });
  });

  router.post('/api/payments/sslcommerz/create', async (req: Request, res: Response) => {
    const { amount, email, fullName, phone } = req.body || {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < 10) {
      res.status(400).json({ error: 'Minimum deposit amount is 10 BDT' });
      return;
    }
    const host = req.get('host') || 'smm.khatirajbd.com';
    const origin = `${req.protocol}://${host}`;
    const tranId = `BL${Date.now()}${Math.floor(100 + Math.random() * 900)}`;
    const result = await createSslCommerzSession({
      tranId,
      amount: numAmount,
      customerName: String(fullName || 'Customer'),
      customerEmail: String(email || `user@${host.replace(/:\d+$/, '')}`),
      customerPhone: String(phone || '01700000000'),
      successUrl: `${origin}/?tab=add-funds&gateway=sslcommerz&status=success`,
      failUrl: `${origin}/?tab=add-funds&gateway=sslcommerz&status=fail`,
      cancelUrl: `${origin}/?tab=add-funds&gateway=sslcommerz&status=cancel`,
      ipnUrl: `${origin}/api/payments/sslcommerz/ipn`,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ status: 'success', tranId, paymentUrl: result.paymentUrl });
  });

  // ==========================================================================
  // 7. VERCEL CRON AUTOMATION (Protected by CRON_SECRET OR Admin Bearer Token)
  // ==========================================================================
  async function authorizeCronOrAdmin(req: Request, res: Response): Promise<boolean> {
    if (verifyCronAuth(req)) return true;
    const actor = await verifyBearerToken(req);
    if (actor?.isAdmin) {
      (req as any).actor = actor;
      return true;
    }
    res.status(401).json({ error: 'Unauthorized cron trigger. Provide CRON_SECRET or Admin ID token.' });
    return false;
  }

  const handleCronWatchdog = async (req: Request, res: Response) => {
    if (!(await authorizeCronOrAdmin(req, res))) return;
    const { available, db } = await getFirebaseAdmin();
    if (!available || !db) {
      res.json({
        status: 'skipped',
        reason: 'FIREBASE_SERVICE_ACCOUNT_JSON not configured',
      });
      return;
    }

    const settings = await loadGlobalSettings(deps.fallbackDb);
    const ordersSnap = await db
      .collection('orders')
      .where('status', 'in', ['pending', 'processing', 'in_progress'])
      .limit(500)
      .get();
    const activeOrders = ordersSnap.docs.map((d: any) => ({ id: d.id, ...(d.data() || {}) }));
    const stuckAlerts = detectStuckOrders(activeOrders, Date.now(), {
      pendingMinutes: settings.stuckOrderPendingMinutes || 30,
      processingMinutes: settings.stuckOrderProcessingMinutes || 120,
    });

    const lowBalanceProviders: Array<{ name: string; balance: number; currency: string; threshold: number }> = [];
    const provSnap = await db.collection('providers').get();
    for (const docSnap of provSnap.docs) {
      const p = docSnap.data() || {};
      if (p.status !== 'active') continue;
      const threshold = Number(p.lowBalanceAlert || 5);
      const balance = Number(p.balance || 0);
      if (balance <= threshold) {
        lowBalanceProviders.push({
          name: String(p.name || docSnap.id),
          balance,
          currency: String(p.currency || 'USD'),
          threshold,
        });
        await notifyAdminLowBalance({
          providerName: String(p.name || docSnap.id),
          balance,
          currency: String(p.currency || 'USD'),
          threshold,
        });
      }
    }

    if (stuckAlerts.length > 0) {
      const critical = stuckAlerts.filter((a) => a.severity === 'critical').length;
      await sendTelegramAlert(
        `⏰ <b>Stuck Order Watchdog</b>\n• মোট আটকে থাকা অর্ডার: <b>${stuckAlerts.length}</b>\n• ক্রিটিক্যাল: <b>${critical}</b>`
      );
    }

    await writeAuditLog(
      {
        actorUid: 'cron-watchdog',
        actorEmail: 'system@cron',
        action: 'cron_watchdog_completed',
        summary: `Scanned ${activeOrders.length} active orders (${stuckAlerts.length} stuck, ${lowBalanceProviders.length} low-balance providers)`,
      },
      req
    );

    res.json({
      status: 'success',
      scannedOrders: activeOrders.length,
      stuckCount: stuckAlerts.length,
      lowBalanceProviders,
      alerts: stuckAlerts.slice(0, 20),
    });
  };

  const handleCronSyncOrders = async (req: Request, res: Response) => {
    if (!(await authorizeCronOrAdmin(req, res))) return;
    const { available, db } = await getFirebaseAdmin();
    if (!available || !db) {
      res.json({ status: 'skipped', reason: 'FIREBASE_SERVICE_ACCOUNT_JSON not configured' });
      return;
    }

    const ordersSnap = await db
      .collection('orders')
      .where('status', 'in', ['pending', 'processing', 'in_progress'])
      .limit(200)
      .get();

    const byProvider = new Map<string, any[]>();
    for (const d of ordersSnap.docs) {
      const o = { id: d.id, ...(d.data() || {}) };
      if (o.providerId && o.providerOrderId) {
        const list = byProvider.get(String(o.providerId)) || [];
        list.push(o);
        byProvider.set(String(o.providerId), list);
      }
    }

    let updatedCount = 0;
    let refundedCount = 0;
    const settings = await loadGlobalSettings(deps.fallbackDb);
    const autoRefund = settings.autoRefundEnabled !== false;

    for (const [providerId, orders] of byProvider.entries()) {
      const provSnap = await db.collection('providers').doc(providerId).get();
      if (!provSnap.exists) continue;
      const prov = provSnap.data() || {};
      const urlCheck = validateUpstreamUrl(prov.apiUrl);
      if (!urlCheck.valid || !prov.apiKey) continue;

      const orderIds = orders.map((o) => String(o.providerOrderId)).slice(0, 100);
      try {
        const resp = await fetch(urlCheck.normalizedUrl!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            key: String(prov.apiKey),
            action: 'status',
            orders: orderIds.join(','),
          }).toString(),
          signal: AbortSignal.timeout(15000),
        });
        const data = (await resp.json().catch(() => ({}))) as Record<string, any>;

        for (const o of orders) {
          const remote = data[String(o.providerOrderId)];
          if (!remote || remote.error) continue;
          const nextStatus = mapUpstreamStatus(remote.status);
          const remains = remote.remains !== undefined ? Number(remote.remains) : o.remains;
          const startCount = remote.start_count !== undefined ? Number(remote.start_count) : o.startCount;

          if (nextStatus === o.status && remains === o.remains && startCount === o.startCount) continue;

          await db.collection('orders').doc(o.id).update({
            status: nextStatus,
            remains: Number.isFinite(remains) ? remains : 0,
            startCount: Number.isFinite(startCount) ? startCount : 0,
            updatedAt: Date.now(),
          });
          updatedCount++;

          if (autoRefund && (nextStatus === 'canceled' || nextStatus === 'partial') && o.status !== 'canceled' && o.status !== 'partial') {
            const refundAmount = calculateOrderRefundAmount({
              status: nextStatus,
              originalCharge: Number(o.charge || 0),
              quantity: Number(o.quantity || 0),
              remains,
            });
            if (refundAmount > 0 && o.userId) {
              const userRef = db.collection('users').doc(String(o.userId));
              await db.runTransaction(async (tx: any) => {
                const uSnap = await tx.get(userRef);
                if (!uSnap.exists) return;
                const currentBalance = Number(uSnap.data()?.balance || 0);
                tx.update(userRef, {
                  balance: Number((currentBalance + refundAmount).toFixed(2)),
                  updatedAt: Date.now(),
                });
              });
              refundedCount++;
            }
          }
        }
      } catch {
        // continue to next provider
      }
    }

    await writeAuditLog(
      {
        actorUid: 'cron-sync-orders',
        actorEmail: 'system@cron',
        action: 'cron_sync_orders',
        summary: `Updated ${updatedCount} orders and auto-refunded ${refundedCount} orders`,
      },
      req
    );

    res.json({ status: 'success', updatedCount, refundedCount });
  };

  const handleCronSyncServices = async (req: Request, res: Response) => {
    if (!(await authorizeCronOrAdmin(req, res))) return;
    const { available, db } = await getFirebaseAdmin();
    if (!available || !db) {
      res.json({ status: 'skipped', reason: 'FIREBASE_SERVICE_ACCOUNT_JSON not configured' });
      return;
    }

    const settings = await loadGlobalSettings(deps.fallbackDb);
    const provSnap = await db.collection('providers').get();
    let syncedProviders = 0;
    let updatedServices = 0;
    let disabledServices = 0;

    for (const docSnap of provSnap.docs) {
      const prov = docSnap.data() || {};
      if (prov.status !== 'active' || !prov.apiKey) continue;
      const urlCheck = validateUpstreamUrl(prov.apiUrl);
      if (!urlCheck.valid) continue;

      try {
        const resp = await fetch(urlCheck.normalizedUrl!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ key: String(prov.apiKey), action: 'services' }).toString(),
          signal: AbortSignal.timeout(15000),
        });
        const list = (await resp.json().catch(() => [])) as any[];
        if (!Array.isArray(list)) continue;
        syncedProviders++;

        const byId = new Map<string, any>();
        for (const item of list) {
          const sid = String(item?.service ?? item?.id ?? '').trim();
          if (sid) byId.set(sid, item);
        }

        const srvSnap = await db.collection('services').where('providerId', '==', docSnap.id).get();
        for (const sDoc of srvSnap.docs) {
          const s = sDoc.data() || {};
          const remote = byId.get(String(s.providerServiceId || ''));
          if (!remote || !isUpstreamServiceHealthy(remote)) {
            if (s.status !== 'disabled') {
              await sDoc.ref.update({ status: 'disabled', updatedAt: Date.now() });
              disabledServices++;
            }
            continue;
          }

          const newRate = calculateMarkedUpBdtRate(
            Number(remote.rate),
            String(prov.currency || 'USD'),
            Number(prov.customExchangeRate || settings.usdToBdtRate || 122),
            Number(prov.profitMargin ?? 20),
            Number(prov.fixedMarkup ?? 0),
            prov.priceRounding || 'none'
          );
          await sDoc.ref.update({
            rate: newRate,
            ratePer1000: newRate,
            originalRate: Number(remote.rate),
            min: Number(remote.min),
            max: Number(remote.max),
            status: 'active',
            updatedAt: Date.now(),
          });
          updatedServices++;
        }

        await docSnap.ref.update({ lastSyncAt: Date.now(), totalRemoteServices: list.length });
      } catch {
        // continue
      }
    }

    res.json({ status: 'success', syncedProviders, updatedServices, disabledServices });
  };

  router.get('/api/cron/watchdog', handleCronWatchdog);
  router.post('/api/cron/watchdog', handleCronWatchdog);
  router.get('/api/cron/sync-orders', handleCronSyncOrders);
  router.post('/api/cron/sync-orders', handleCronSyncOrders);
  router.get('/api/cron/sync-services', handleCronSyncServices);
  router.post('/api/cron/sync-services', handleCronSyncServices);

  return router;
}
