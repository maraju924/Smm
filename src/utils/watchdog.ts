/**
 * Stuck Order Watchdog & Upstream Service Health Validator
 * Shared pure module used by Admin UI, backend cron jobs, and unit tests.
 */

export type StuckSeverity = 'warning' | 'critical';

export interface WatchdogThresholds {
  pendingMinutes: number;
  processingMinutes: number;
  inProgressMinutes: number;
}

export const DEFAULT_WATCHDOG_THRESHOLDS: WatchdogThresholds = {
  pendingMinutes: 30,
  processingMinutes: 120,
  inProgressMinutes: 24 * 60,
};

export interface WatchdogOrderInput {
  id: string;
  status: string;
  createdAt: number;
  updatedAt?: number;
  serviceName?: string;
  providerId?: string;
  providerOrderId?: string;
  charge?: number;
  userEmail?: string;
}

export interface StuckOrderAlert {
  orderId: string;
  status: string;
  ageMinutes: number;
  thresholdMinutes: number;
  severity: StuckSeverity;
  serviceName?: string;
  providerId?: string;
  providerOrderId?: string;
  charge?: number;
  userEmail?: string;
  reason: string;
}

export function detectStuckOrders(
  orders: WatchdogOrderInput[],
  nowMs: number = Date.now(),
  thresholds: Partial<WatchdogThresholds> = {}
): StuckOrderAlert[] {
  const cfg: WatchdogThresholds = {
    pendingMinutes: Math.max(5, Number(thresholds.pendingMinutes ?? DEFAULT_WATCHDOG_THRESHOLDS.pendingMinutes)),
    processingMinutes: Math.max(15, Number(thresholds.processingMinutes ?? DEFAULT_WATCHDOG_THRESHOLDS.processingMinutes)),
    inProgressMinutes: Math.max(60, Number(thresholds.inProgressMinutes ?? DEFAULT_WATCHDOG_THRESHOLDS.inProgressMinutes)),
  };

  const alerts: StuckOrderAlert[] = [];

  for (const order of orders) {
    const status = String(order.status || '').toLowerCase();
    let limit = 0;

    if (status === 'pending') limit = cfg.pendingMinutes;
    else if (status === 'processing') limit = cfg.processingMinutes;
    else if (status === 'in_progress') limit = cfg.inProgressMinutes;
    else continue;

    const refTime = Number(order.updatedAt || order.createdAt || 0);
    if (!Number.isFinite(refTime) || refTime <= 0) continue;

    const ageMinutes = Math.floor((nowMs - refTime) / 60000);
    if (ageMinutes < limit) continue;

    const severity: StuckSeverity = ageMinutes >= limit * 2 ? 'critical' : 'warning';
    alerts.push({
      orderId: order.id,
      status,
      ageMinutes,
      thresholdMinutes: limit,
      severity,
      serviceName: order.serviceName,
      providerId: order.providerId,
      providerOrderId: order.providerOrderId,
      charge: order.charge,
      userEmail: order.userEmail,
      reason: `Order stuck in "${status}" for ${ageMinutes}m (threshold ${limit}m)`,
    });
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return b.ageMinutes - a.ageMinutes;
  });
}

export function isUpstreamServiceHealthy(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  const srvId = String(item.service ?? item.id ?? '').trim();
  const name = String(item.name || '').trim();
  const category = String(item.category || '').trim();
  if (!srvId || !name) return false;

  const rate = Number(item.rate);
  const min = Number(item.min);
  const max = Number(item.max);
  if (!Number.isFinite(rate) || rate <= 0) return false;
  if (!Number.isFinite(min) || min <= 0) return false;
  if (!Number.isFinite(max) || max < min) return false;

  const disabledTokens = new Set(['disabled', 'inactive', 'off', 'paused', 'closed', 'false', '0', 'no', 'deleted']);
  for (const key of ['status', 'enabled', 'active', 'is_active']) {
    if (item[key] !== undefined && item[key] !== null) {
      if (disabledTokens.has(String(item[key]).trim().toLowerCase())) return false;
    }
  }

  const label = `${name} ${category}`.toUpperCase();
  const badMarkers = ['[DISABLED]', '[OFFLINE]', '[NOT WORKING]', '[CLOSED]', 'DO NOT ORDER'];
  if (badMarkers.some((m) => label.includes(m))) return false;

  return true;
}
