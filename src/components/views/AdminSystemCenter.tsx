import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Bell,
  Mail,
  Send,
  RefreshCw,
  Clock,
  CreditCard,
  Activity,
  Award,
  KeyRound,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Play,
} from 'lucide-react';
import { auth } from '../../firebase/config';
import { SMMOrder, UserProfile, SiteSettings } from '../../types';
import { detectStuckOrders } from '../../utils/watchdog';
import { RESELLER_TIERS, resolveResellerTier } from '../../utils/pricing';

interface AdminSystemCenterProps {
  orders: SMMOrder[];
  users: UserProfile[];
  siteSettings: SiteSettings;
  darkMode: boolean;
  language: 'en' | 'bn';
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface OverviewResponse {
  telemetry?: {
    status: string;
    uptimeSeconds: number;
    nodeVersion: string;
    memoryMB: number;
    totalApiCalls: number;
  };
  security?: {
    firebaseAdminConfigured: boolean;
    cronSecretConfigured: boolean;
    webhookSecretConfigured: boolean;
    strictAdminAuthActive: boolean;
    rateLimiterActive: boolean;
    securityHeadersActive: boolean;
    ssrfProtectionActive: boolean;
  };
  notifications?: {
    telegram: { configured: boolean; hasToken: boolean; hasChatId: boolean };
    email: { configured: boolean; fromAddress: string };
  };
  gateways?: Array<{
    id: string;
    name: string;
    configured: boolean;
    mode: string;
    supportsAutoVerify: boolean;
    currencies: string[];
  }>;
  recentAuditLogs?: Array<{
    id: string;
    timestamp: number;
    actorEmail: string;
    action: string;
    summary: string;
  }>;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // legacy fallback
  }
  return headers;
}

export const AdminSystemCenter: React.FC<AdminSystemCenterProps> = ({
  orders,
  users,
  siteSettings,
  darkMode,
  language,
  onShowToast,
}) => {
  const t = (bn: string, en: string) => (language === 'bn' ? bn : en);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // 2FA state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [setupSecret, setSetupSecret] = useState('');
  const [otpAuthUri, setOtpAuthUri] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [verifyCode, setVerifyCode] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [testEmailTo, setTestEmailTo] = useState(auth.currentUser?.email || '');

  const cardClass = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subtleClass = darkMode
    ? 'bg-slate-950/70 border-slate-800 text-slate-300'
    : 'bg-slate-50 border-slate-200 text-slate-700';

  const loadOverview = async () => {
    setLoading(true);
    setOverviewError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/system/overview', { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOverviewError(data?.error || `HTTP ${res.status}`);
        return;
      }
      setOverview(data);
    } catch (err: any) {
      setOverviewError(err?.message || 'Failed to load server overview');
    } finally {
      setLoading(false);
    }
  };

  const loadTwoFactorStatus = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/security/2fa/status', { headers });
      if (res.ok) {
        const data = await res.json();
        setTwoFactorEnabled(Boolean(data.enabled));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadOverview();
    void loadTwoFactorStatus();
  }, []);

  // Client-side instant Stuck Order Watchdog
  const stuckAlerts = useMemo(
    () =>
      detectStuckOrders(orders, Date.now(), {
        pendingMinutes: siteSettings.stuckOrderPendingMinutes || 30,
        processingMinutes: siteSettings.stuckOrderProcessingMinutes || 120,
      }),
    [orders, siteSettings.stuckOrderPendingMinutes, siteSettings.stuckOrderProcessingMinutes]
  );

  // User VIP Tier Distribution
  const tierStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tier of RESELLER_TIERS) counts[tier.id] = 0;
    for (const u of users) {
      const resolved = resolveResellerTier(u.totalSpent || 0, u.tier);
      counts[resolved.id] = (counts[resolved.id] || 0) + 1;
    }
    return counts;
  }, [users]);

  const handleStart2FASetup = async () => {
    setBusyAction('2fa-setup');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/security/2fa/setup', { method: 'POST', headers, body: JSON.stringify({}) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '2FA setup failed');
      setSetupSecret(data.secret || '');
      setOtpAuthUri(data.otpAuthUri || '');
      setRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
      onShowToast(t('2FA সিক্রেট তৈরি হয়েছে — Authenticator অ্যাপে যুক্ত করুন', '2FA secret generated — add to your Authenticator app'), 'info');
    } catch (err: any) {
      onShowToast(err?.message || '2FA setup error', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerify2FA = async () => {
    if (!verifyCode.trim()) return;
    setBusyAction('2fa-verify');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/security/2fa/verify', {
        method: 'POST',
        headers,
        body: JSON.stringify({ token: verifyCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Invalid verification code');
      setTwoFactorEnabled(true);
      setVerifyCode('');
      setSetupSecret('');
      onShowToast(t('2FA সফলভাবে চালু হয়েছে!', '2FA verified and enabled!'), 'success');
      void loadOverview();
    } catch (err: any) {
      onShowToast(err?.message || '2FA verify failed', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisable2FA = async () => {
    if (!verifyCode.trim()) {
      onShowToast(t('2FA বন্ধ করতে ৬-সংখ্যার কোড বা রিকভারি কোড দিন', 'Enter a 6-digit TOTP or recovery code to disable 2FA'), 'info');
      return;
    }
    setBusyAction('2fa-disable');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/security/2fa/disable', {
        method: 'POST',
        headers,
        body: JSON.stringify({ token: verifyCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to disable 2FA');
      setTwoFactorEnabled(false);
      setVerifyCode('');
      onShowToast(t('2FA বন্ধ করা হয়েছে', '2FA disabled'), 'success');
      void loadOverview();
    } catch (err: any) {
      onShowToast(err?.message || '2FA disable error', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestTelegram = async () => {
    setBusyAction('telegram');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/notifications/test-telegram', { method: 'POST', headers, body: '{}' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.result?.reason || data?.error || 'Telegram test failed');
      onShowToast(t('টেলিগ্রাম টেস্ট অ্যালার্ট পাঠানো হয়েছে!', 'Test Telegram alert sent!'), 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'Telegram error', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestEmail = async () => {
    setBusyAction('email');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/notifications/test-email', {
        method: 'POST',
        headers,
        body: JSON.stringify({ to: testEmailTo.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.result?.reason || data?.error || 'Email test failed');
      onShowToast(t('টেস্ট ইমেইল পাঠানো হয়েছে!', 'Test email sent!'), 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'Email error', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTriggerCron = async (job: 'sync-orders' | 'sync-services' | 'watchdog') => {
    setBusyAction(`cron-${job}`);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/cron/${job}`, { method: 'POST', headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `Cron ${job} failed`);
      onShowToast(
        `${job}: ${data.status}${data.reason ? ` (${data.reason})` : ''}`,
        data.status === 'skipped' ? 'info' : 'success'
      );
      void loadOverview();
    } catch (err: any) {
      onShowToast(err?.message || `Cron ${job} failed`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const StatusPill = ({ ok, label }: { ok: boolean; label: string }) => (
    <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${subtleClass}`}>
      <span className="font-semibold truncate">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1 text-emerald-500 font-bold shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5" /> ON
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-amber-500 font-bold shrink-0">
          <AlertTriangle className="w-3.5 h-3.5" /> ENV
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-5 animate-in fade-in-0 duration-200">
      {/* Header Bar */}
      <div className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardClass}`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold">
              {t('সিকিউরিটি, অটোমেশন ও সিস্টেম সেন্টার', 'Security, Automation & System Center')}
            </h2>
            <p className="text-xs opacity-70">
              {t(
                '2FA (TOTP), অডিট লগ, টেলিগ্রাম/ইমেইল অ্যালার্ট, পেমেন্ট গেটওয়ে ও স্টাক অর্ডার ওয়াচডগ',
                '2FA (TOTP), audit logs, Telegram/Email alerts, multi-gateway status & stuck order watchdog'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadOverview();
            void loadTwoFactorStatus();
          }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('রিফ্রেশ', 'Refresh')}
        </button>
      </div>

      {overviewError && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{overviewError}</span>
        </div>
      )}

      {/* Security Posture Grid */}
      <div className={`p-5 rounded-2xl border space-y-3 ${cardClass}`}>
        <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-500" />
          {t('সিকিউরিটি পোস্টার', 'Security Posture')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <StatusPill ok={Boolean(overview?.security?.firebaseAdminConfigured)} label="Firebase Admin SDK" />
          <StatusPill ok={Boolean(overview?.security?.cronSecretConfigured)} label="Cron Bearer Secret" />
          <StatusPill ok={Boolean(overview?.security?.webhookSecretConfigured)} label="ZiniPay HMAC Secret" />
          <StatusPill ok={overview?.security?.strictAdminAuthActive ?? true} label="Strict Admin Auth" />
          <StatusPill ok={overview?.security?.rateLimiterActive ?? true} label="API Rate Limiter" />
          <StatusPill ok={overview?.security?.securityHeadersActive ?? true} label="HTTP Security Headers" />
          <StatusPill ok={overview?.security?.ssrfProtectionActive ?? true} label="Anti-SSRF Guard" />
          <StatusPill ok={twoFactorEnabled} label="Admin TOTP 2FA" />
        </div>
      </div>

      {/* 2FA & Notifications Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* TOTP 2FA Card */}
        <div className={`p-5 rounded-2xl border space-y-4 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-500" />
              {t('অ্যাডমিন টু-ফ্যাক্টর (TOTP 2FA)', 'Admin Two-Factor (TOTP 2FA)')}
            </h3>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                twoFactorEnabled ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {twoFactorEnabled ? t('সক্রিয়', 'Enabled') : t('বন্ধ', 'Disabled')}
            </span>
          </div>

          {!twoFactorEnabled && !setupSecret && (
            <button
              type="button"
              onClick={handleStart2FASetup}
              disabled={busyAction === '2fa-setup'}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              {t('Google Authenticator 2FA সেটআপ শুরু করুন', 'Start Authenticator 2FA Setup')}
            </button>
          )}

          {setupSecret && (
            <div className={`p-3.5 rounded-xl border space-y-2.5 text-xs ${subtleClass}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">Secret Key:</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(setupSecret);
                    onShowToast(t('সিক্রেট কপি হয়েছে', 'Secret copied'), 'success');
                  }}
                  className="inline-flex items-center gap-1 text-indigo-500 font-bold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
              <code className="block p-2 rounded-lg bg-black/20 font-mono break-all text-[11px]">{setupSecret}</code>
              {otpAuthUri && (
                <p className="text-[11px] opacity-75 break-all">
                  URI: <span className="font-mono">{otpAuthUri}</span>
                </p>
              )}
              {recoveryCodes.length > 0 && (
                <div>
                  <p className="font-bold text-amber-500 mb-1">
                    {t('রিকভারি কোডগুলো নিরাপদে সেভ করুন:', 'Save these one-time recovery codes safely:')}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px]">
                    {recoveryCodes.map((c) => (
                      <span key={c} className="px-2 py-1 rounded bg-black/20 text-center">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {(setupSecret || twoFactorEnabled) && (
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder={t('৬-সংখ্যার কোড বা রিকভারি কোড', '6-digit code or recovery code')}
                className={`flex-1 min-w-[180px] px-3 py-2 rounded-xl border text-xs outline-none ${subtleClass}`}
              />
              {!twoFactorEnabled ? (
                <button
                  type="button"
                  onClick={handleVerify2FA}
                  disabled={busyAction === '2fa-verify'}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {t('ভেরিফাই ও চালু করুন', 'Verify & Enable')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDisable2FA}
                  disabled={busyAction === '2fa-disable'}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {t('2FA বন্ধ করুন', 'Disable 2FA')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Notifications Card */}
        <div className={`p-5 rounded-2xl border space-y-4 ${cardClass}`}>
          <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-500" />
            {t('টেলিগ্রাম ও ইমেইল নোটিফিকেশন', 'Telegram & Email Notifications')}
          </h3>

          <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${subtleClass}`}>
            <div>
              <p className="font-bold flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-sky-500" /> Telegram Bot Alerts
              </p>
              <p className="opacity-70 text-[11px]">
                {overview?.notifications?.telegram.configured
                  ? t('কনফিগার করা আছে', 'Configured & ready')
                  : t('TELEGRAM_BOT_TOKEN ও TELEGRAM_ADMIN_CHAT_ID দিন', 'Set TELEGRAM_BOT_TOKEN & TELEGRAM_ADMIN_CHAT_ID')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleTestTelegram}
              disabled={busyAction === 'telegram'}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
            >
              {t('টেস্ট পাঠান', 'Send Test')}
            </button>
          </div>

          <div className={`p-3.5 rounded-xl border space-y-2 text-xs ${subtleClass}`}>
            <div className="flex items-center justify-between">
              <p className="font-bold flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-violet-500" /> Resend Email Alerts
              </p>
              <span className={`text-[11px] font-bold ${overview?.notifications?.email.configured ? 'text-emerald-500' : 'text-amber-500'}`}>
                {overview?.notifications?.email.configured ? 'READY' : 'ENV NEEDED'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="email"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder={`admin@${typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? window.location.hostname : 'yourdomain.com'}`}
                className={`flex-1 px-3 py-1.5 rounded-lg border text-xs outline-none ${cardClass}`}
              />
              <button
                type="button"
                onClick={handleTestEmail}
                disabled={busyAction === 'email'}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
              >
                {t('টেস্ট ইমেইল', 'Test Email')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Gateways & Cron Triggers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`p-5 rounded-2xl border space-y-3 ${cardClass}`}>
          <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-500" />
            {t('মাল্টি-গেটওয়ে স্ট্যাটাস', 'Payment Gateways Status')}
          </h3>
          <div className="space-y-2">
            {(overview?.gateways || []).map((gw) => (
              <div key={gw.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${subtleClass}`}>
                <div>
                  <p className="font-bold">{gw.name}</p>
                  <p className="text-[11px] opacity-70">
                    {gw.currencies.join(', ')} · {gw.supportsAutoVerify ? 'Auto Verify' : 'Manual Verify'} · Mode: {gw.mode}
                  </p>
                </div>
                {gw.configured ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </div>
            ))}
            {!overview?.gateways?.length && (
              <p className="text-xs opacity-60">{t('সার্ভার ডেটা লোড হয়নি', 'Load server overview to view gateways.')}</p>
            )}
          </div>
        </div>

        <div className={`p-5 rounded-2xl border space-y-3 ${cardClass}`}>
          <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
            <Play className="w-4 h-4 text-amber-500" />
            {t('ক্রন অটোমেশন (Manual Trigger)', 'Cron Automation (Manual Trigger)')}
          </h3>
          <p className="text-[11px] opacity-70">
            {t(
              'Vercel Cron স্বয়ংক্রিয়ভাবে অর্ডার সিঙ্ক (প্রতি ১৫ মিনিট), ওয়াচডগ (প্রতি ৩০ মিনিট) ও সার্ভিস সিঙ্ক (দৈনিক) চালায়।',
              'Vercel Cron runs order sync (15m), watchdog (30m), and service sync (daily) automatically.'
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleTriggerCron('sync-orders')}
              disabled={busyAction === 'cron-sync-orders'}
              className="px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Sync Orders
            </button>
            <button
              type="button"
              onClick={() => handleTriggerCron('watchdog')}
              disabled={busyAction === 'cron-watchdog'}
              className="px-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Run Watchdog
            </button>
            <button
              type="button"
              onClick={() => handleTriggerCron('sync-services')}
              disabled={busyAction === 'cron-sync-services'}
              className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Sync Services
            </button>
          </div>
        </div>
      </div>

      {/* Stuck Order Watchdog + VIP Tiers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`p-5 rounded-2xl border space-y-3 ${cardClass}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-rose-500" />
              {t('স্টাক অর্ডার ওয়াচডগ', 'Stuck Order Watchdog')}
            </h3>
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${stuckAlerts.length ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
              {stuckAlerts.length}
            </span>
          </div>
          {stuckAlerts.length === 0 ? (
            <p className="text-xs text-emerald-500 font-semibold">
              {t('কোনো অর্ডার আটকে নেই! সব কিছু স্বাভাবিক চলছে।', 'No stuck orders detected — everything is running smoothly.')}
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {stuckAlerts.slice(0, 15).map((alert) => (
                <div key={alert.orderId} className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${subtleClass}`}>
                  <div className="min-w-0">
                    <p className="font-bold truncate">#{alert.orderId.slice(0, 10)} · {alert.serviceName || alert.status}</p>
                    <p className="text-[11px] opacity-70">{alert.reason}</p>
                  </div>
                  <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${alert.severity === 'critical' ? 'bg-rose-500 text-white' : 'bg-amber-500/20 text-amber-500'}`}>
                    {alert.severity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`p-5 rounded-2xl border space-y-3 ${cardClass}`}>
          <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            {t('VIP রিসেলার টায়ার ডিস্ট্রিবিউশন', 'VIP Reseller Tier Distribution')}
          </h3>
          <div className="space-y-2">
            {RESELLER_TIERS.map((tier) => (
              <div key={tier.id} className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${subtleClass}`}>
                <div>
                  <span className="font-bold">{language === 'bn' ? tier.labelBn : tier.labelEn}</span>
                  <span className="ml-2 text-[11px] opacity-70">
                    ৳{tier.minSpentBdt.toLocaleString()}+ · {tier.discountPercent}% OFF
                  </span>
                </div>
                <span className="font-extrabold">{tierStats[tier.id] || 0} {t('জন', 'users')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className={`p-5 rounded-2xl border space-y-3 ${cardClass}`}>
        <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-500" />
          {t('সর্বশেষ অডিট লগ', 'Recent Audit Logs')}
        </h3>
        {!overview?.recentAuditLogs?.length ? (
          <p className="text-xs opacity-60">
            {t('এখনো কোনো অডিট ইভেন্ট রেকর্ড হয়নি।', 'No audit events recorded yet.')}
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {overview.recentAuditLogs.map((log) => (
              <div key={log.id} className={`p-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${subtleClass}`}>
                <div>
                  <span className="font-mono font-bold text-indigo-500">{log.action}</span>
                  <span className="mx-2 opacity-40">•</span>
                  <span>{log.summary}</span>
                </div>
                <span className="text-[11px] opacity-60">
                  {log.actorEmail} · {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSystemCenter;
