import { validateUpstreamUrl } from './security.ts';

export type SupportedGatewayId = 'zinipay' | 'uddoktapay' | 'sslcommerz' | 'usdt_manual';

export interface GatewayStatusInfo {
  id: SupportedGatewayId;
  name: string;
  configured: boolean;
  mode: 'live' | 'sandbox' | 'manual';
  supportsAutoVerify: boolean;
  currencies: string[];
}

export function getPaymentGatewaysStatus(settings?: Record<string, any>): GatewayStatusInfo[] {
  const ziniConfigured = Boolean(settings?.zinipayApiKey || process.env.ZINIPAY_API_KEY);
  const ziniMode = (settings?.zinipayMode || process.env.ZINIPAY_MODE || 'sandbox') === 'live' ? 'live' : 'sandbox';

  const uddoktaConfigured = Boolean(
    process.env.UDDOKTAPAY_API_KEY?.trim() && (process.env.UDDOKTAPAY_BASE_URL?.trim() || settings?.uddoktapayBaseUrl)
  );
  const sslConfigured = Boolean(
    process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim()
  );
  const sslLive = process.env.SSLCOMMERZ_IS_LIVE === 'true' || Boolean(settings?.sslcommerzIsLive);

  return [
    {
      id: 'zinipay',
      name: 'ZiniPay (bKash / Nagad / Rocket / Upay)',
      configured: ziniConfigured,
      mode: ziniMode,
      supportsAutoVerify: true,
      currencies: ['BDT'],
    },
    {
      id: 'uddoktapay',
      name: 'UddoktaPay (Backup BD Gateway)',
      configured: uddoktaConfigured,
      mode: uddoktaConfigured ? 'live' : 'sandbox',
      supportsAutoVerify: true,
      currencies: ['BDT'],
    },
    {
      id: 'sslcommerz',
      name: 'SSLCommerz (Cards / MFS / Net Banking)',
      configured: sslConfigured,
      mode: sslLive ? 'live' : 'sandbox',
      supportsAutoVerify: true,
      currencies: ['BDT', 'USD'],
    },
    {
      id: 'usdt_manual',
      name: 'Binance Pay / USDT (TRC20 / BEP20)',
      configured: Boolean(settings?.usdtAddress || settings?.binanceId),
      mode: 'manual',
      supportsAutoVerify: false,
      currencies: ['USDT', 'USD'],
    },
  ];
}

export async function createUddoktaPayCheckout(params: {
  fullName: string;
  email: string;
  amount: number;
  redirectUrl: string;
  cancelUrl: string;
  webhookUrl: string;
  metadata?: Record<string, any>;
  baseUrlOverride?: string;
}): Promise<{ ok: boolean; paymentUrl?: string; error?: string }> {
  const apiKey = process.env.UDDOKTAPAY_API_KEY?.trim();
  const baseUrl = String(params.baseUrlOverride || process.env.UDDOKTAPAY_BASE_URL || '').trim().replace(/\/+$/, '');

  if (!apiKey || !baseUrl) {
    return { ok: false, error: 'UddoktaPay is not configured. Set UDDOKTAPAY_API_KEY and UDDOKTAPAY_BASE_URL.' };
  }

  const endpoint = `${baseUrl}/api/checkout-v2`;
  const urlCheck = validateUpstreamUrl(endpoint);
  if (!urlCheck.valid) {
    return { ok: false, error: urlCheck.error };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'RT-UDDOKTAPAY-API-KEY': apiKey,
      },
      body: JSON.stringify({
        full_name: params.fullName || 'Boostlagbe User',
        email: params.email,
        amount: String(Number(params.amount).toFixed(2)),
        metadata: params.metadata || {},
        redirect_url: params.redirectUrl,
        cancel_url: params.cancelUrl,
        webhook_url: params.webhookUrl,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as any;
    if (res.ok && data?.payment_url) {
      return { ok: true, paymentUrl: String(data.payment_url) };
    }
    return { ok: false, error: data?.message || `UddoktaPay HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'UddoktaPay request failed' };
  }
}

export async function verifyUddoktaPayInvoice(
  invoiceId: string,
  baseUrlOverride?: string
): Promise<{ ok: boolean; status?: string; amount?: number; transactionId?: string; senderNumber?: string; error?: string }> {
  const apiKey = process.env.UDDOKTAPAY_API_KEY?.trim();
  const baseUrl = String(baseUrlOverride || process.env.UDDOKTAPAY_BASE_URL || '').trim().replace(/\/+$/, '');

  if (!apiKey || !baseUrl) {
    return { ok: false, error: 'UddoktaPay is not configured.' };
  }
  const endpoint = `${baseUrl}/api/verify-payment`;
  const urlCheck = validateUpstreamUrl(endpoint);
  if (!urlCheck.valid) {
    return { ok: false, error: urlCheck.error };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'RT-UDDOKTAPAY-API-KEY': apiKey,
      },
      body: JSON.stringify({ invoice_id: invoiceId }),
    });
    const data = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) return { ok: false, error: data?.message || `UddoktaPay verify HTTP ${res.status}` };
    return {
      ok: true,
      status: String(data.status || '').toUpperCase(),
      amount: Number(data.amount || 0),
      transactionId: data.transaction_id ? String(data.transaction_id).toUpperCase() : undefined,
      senderNumber: data.sender_number ? String(data.sender_number) : undefined,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'UddoktaPay verification failed' };
  }
}

export async function createSslCommerzSession(params: {
  tranId: string;
  amount: number;
  currency?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  ipnUrl: string;
}): Promise<{ ok: boolean; paymentUrl?: string; sessionKey?: string; error?: string }> {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePasswd = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  const isLive = process.env.SSLCOMMERZ_IS_LIVE === 'true';

  if (!storeId || !storePasswd) {
    return { ok: false, error: 'SSLCommerz is not configured. Set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD.' };
  }

  const endpoint = isLive
    ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
    : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

  try {
    const form = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePasswd,
      total_amount: String(Number(params.amount).toFixed(2)),
      currency: params.currency || 'BDT',
      tran_id: params.tranId,
      success_url: params.successUrl,
      fail_url: params.failUrl,
      cancel_url: params.cancelUrl,
      ipn_url: params.ipnUrl,
      cus_name: params.customerName || 'Boostlagbe User',
      cus_email: params.customerEmail,
      cus_phone: params.customerPhone || '01700000000',
      cus_add1: 'Dhaka',
      cus_city: 'Dhaka',
      cus_country: 'Bangladesh',
      shipping_method: 'NO',
      product_name: 'Boostlagbe Wallet Deposit',
      product_category: 'Digital Service',
      product_profile: 'non-physical-goods',
    });

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    const data = (await res.json().catch(() => ({}))) as any;
    if (data?.status === 'SUCCESS' && data?.GatewayPageURL) {
      return {
        ok: true,
        paymentUrl: String(data.GatewayPageURL),
        sessionKey: data.sessionkey ? String(data.sessionkey) : undefined,
      };
    }
    return { ok: false, error: data?.failedreason || `SSLCommerz HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'SSLCommerz request failed' };
  }
}
