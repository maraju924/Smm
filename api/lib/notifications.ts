/**
 * Unified Telegram Bot & Transactional Email (Resend) Notification Engine
 * Zero external SDK dependencies — uses native fetch().
 */

export interface NotificationResult {
  sent: boolean;
  channel: 'telegram' | 'email';
  reason?: string;
  providerStatus?: number;
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getNotificationConfigStatus() {
  const telegramToken = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
  const telegramChatId = Boolean(process.env.TELEGRAM_ADMIN_CHAT_ID?.trim());
  const resendKey = Boolean(process.env.RESEND_API_KEY?.trim());
  return {
    telegram: {
      configured: telegramToken && telegramChatId,
      hasToken: telegramToken,
      hasChatId: telegramChatId,
    },
    email: {
      configured: resendKey,
      fromAddress: process.env.RESEND_FROM_EMAIL?.trim() || 'বুস্ট লাগবে <no-reply@smm.khatirajbd.com>',
    },
  };
}

export async function sendTelegramAlert(
  messageHtml: string,
  options?: { chatId?: string; silent?: boolean }
): Promise<NotificationResult> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = (options?.chatId || process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();

  if (!botToken || !chatId) {
    return { sent: false, channel: 'telegram', reason: 'TELEGRAM_BOT_TOKEN or TELEGRAM_ADMIN_CHAT_ID not configured' };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageHtml,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        disable_notification: Boolean(options?.silent),
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        sent: false,
        channel: 'telegram',
        providerStatus: response.status,
        reason: errText.slice(0, 200) || `HTTP ${response.status}`,
      };
    }

    return { sent: true, channel: 'telegram', providerStatus: response.status };
  } catch (err: any) {
    return { sent: false, channel: 'telegram', reason: err?.message || 'Telegram request failed' };
  }
}

export function renderBrandedEmailHtml(params: {
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
  brandName?: string;
}): string {
  const brand = String(params.brandName || process.env.SITE_BRAND_NAME || 'বুস্ট লাগবে').trim();
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:24px 0 0 0;">
          <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;">
            ${escapeHtml(params.ctaLabel)}
          </a>
        </p>`
      : '';

  return `<!doctype html>
<html lang="bn">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#0b1020;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:560px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:16px;overflow:hidden;">
    <div style="padding:20px 24px;background:linear-gradient(135deg,#312e81,#0f172a);border-bottom:1px solid #1f2937;">
      <strong style="font-size:18px;color:#ffffff;letter-spacing:-0.01em;">${escapeHtml(brand)}</strong>
      <span style="display:block;font-size:12px;color:#94a3b8;margin-top:2px;">Automated SMM Panel Bangladesh</span>
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 12px 0;font-size:20px;color:#f8fafc;">${escapeHtml(params.title)}</h2>
      <div style="font-size:14px;line-height:1.65;color:#cbd5e1;">${params.bodyHtml}</div>
      ${ctaBlock}
    </div>
    <div style="padding:16px 24px;background:#0f172a;border-top:1px solid #1f2937;font-size:12px;color:#64748b;">
      ${escapeHtml(params.footerNote || `এই ইমেইলটি ${brand} থেকে স্বয়ংক্রিয়ভাবে পাঠানো হয়েছে।`)}
    </div>
  </div>
</body>
</html>`;
}

export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): Promise<NotificationResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'বুস্ট লাগবে <no-reply@smm.khatirajbd.com>';

  if (!apiKey) {
    return { sent: false, channel: 'email', reason: 'RESEND_API_KEY not configured' };
  }
  if (!params.to || !params.to.includes('@')) {
    return { sent: false, channel: 'email', reason: 'Invalid recipient email address' };
  }

  try {
    const html = renderBrandedEmailHtml({
      title: params.title,
      bodyHtml: params.bodyHtml,
      ctaLabel: params.ctaLabel,
      ctaUrl: params.ctaUrl,
    });

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        sent: false,
        channel: 'email',
        providerStatus: response.status,
        reason: errText.slice(0, 200) || `HTTP ${response.status}`,
      };
    }

    return { sent: true, channel: 'email', providerStatus: response.status };
  } catch (err: any) {
    return { sent: false, channel: 'email', reason: err?.message || 'Resend request failed' };
  }
}

export async function notifyAdminDeposit(params: {
  userEmail: string;
  gateway: string;
  amount: number;
  transactionId: string;
  status: string;
}): Promise<NotificationResult> {
  const text = [
    `💰 <b>নতুন ডিপোজিট (${escapeHtml(params.status.toUpperCase())})</b>`,
    `• ইউজার: <code>${escapeHtml(params.userEmail)}</code>`,
    `• গেটওয়ে: <b>${escapeHtml(params.gateway)}</b>`,
    `• পরিমাণ: <b>৳${Number(params.amount || 0).toFixed(2)}</b>`,
    `• TrxID: <code>${escapeHtml(params.transactionId)}</code>`,
  ].join('\n');
  return sendTelegramAlert(text);
}

export async function notifyAdminLowBalance(params: {
  providerName: string;
  balance: number;
  currency: string;
  threshold: number;
}): Promise<NotificationResult> {
  const text = [
    `⚠️ <b>প্রোভাইডার লো ব্যালেন্স অ্যালার্ট</b>`,
    `• প্রোভাইডার: <b>${escapeHtml(params.providerName)}</b>`,
    `• বর্তমান ব্যালেন্স: <b>${Number(params.balance).toFixed(2)} ${escapeHtml(params.currency)}</b>`,
    `• অ্যালার্ট সীমা: ${Number(params.threshold).toFixed(2)} ${escapeHtml(params.currency)}`,
  ].join('\n');
  return sendTelegramAlert(text);
}
