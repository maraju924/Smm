import { describe, it, expect } from 'vitest';
import { detectStuckOrders, isUpstreamServiceHealthy } from '../src/utils/watchdog';
import { injectBlogMetaIntoHtml } from '../api/lib/seoMeta';

describe('Stuck Order Watchdog & Upstream Validator', () => {
  it('flags stuck pending/processing orders and ranks critical first', () => {
    const now = 1_766_931_000_000;
    const alerts = detectStuckOrders(
      [
        { id: 'ord-fresh', status: 'pending', createdAt: now - 5 * 60_000 },
        { id: 'ord-warn', status: 'pending', createdAt: now - 40 * 60_000 },
        { id: 'ord-crit', status: 'pending', createdAt: now - 90 * 60_000 },
        { id: 'ord-done', status: 'completed', createdAt: now - 500 * 60_000 },
      ],
      now,
      { pendingMinutes: 30, processingMinutes: 120, inProgressMinutes: 1440 }
    );

    expect(alerts).toHaveLength(2);
    expect(alerts[0].orderId).toBe('ord-crit');
    expect(alerts[0].severity).toBe('critical');
    expect(alerts[1].orderId).toBe('ord-warn');
    expect(alerts[1].severity).toBe('warning');
  });

  it('filters disabled, malformed, or labeled-offline upstream services', () => {
    expect(isUpstreamServiceHealthy({ service: '101', name: 'FB Followers', rate: '0.50', min: '100', max: '10000' })).toBe(true);
    expect(isUpstreamServiceHealthy({ service: '102', name: 'Dead [DISABLED] Svc', rate: '0.50', min: '100', max: '10000' })).toBe(false);
    expect(isUpstreamServiceHealthy({ service: '103', name: 'Zero Rate', rate: '0', min: '100', max: '10000' })).toBe(false);
    expect(isUpstreamServiceHealthy({ service: '104', name: 'Bad Range', rate: '1', min: '500', max: '100' })).toBe(false);
    expect(isUpstreamServiceHealthy({ service: '105', name: 'Inactive Flag', rate: '1', min: '10', max: '100', active: 'false' })).toBe(false);
  });
});

describe('Blog SSR Meta Injector', () => {
  it('injects real article title, description, canonical URL, OG image, and BlogPosting JSON-LD', () => {
    const raw = `<!doctype html><html><head>
      <title>Old</title>
      <meta name="description" content="Old desc" />
      <link rel="canonical" href="https://smm.khatirajbd.com/" />
      <meta property="og:type" content="website" />
      <meta property="og:url" content="https://smm.khatirajbd.com/" />
      <meta property="og:title" content="Old" />
      <meta property="og:description" content="Old" />
      <meta property="og:image" content="https://smm.khatirajbd.com/logo-512x512.png" />
      <meta name="twitter:title" content="Old" />
      <meta name="twitter:description" content="Old" />
      <meta name="twitter:image" content="https://smm.khatirajbd.com/logo-512x512.png" />
    </head><body></body></html>`;

    const out = injectBlogMetaIntoHtml(raw, 'https://smm.khatirajbd.com', {
      slug: 'fb-monetization-bd',
      title: 'ফেসবুক মনিটাইজেশন গাইড ২০২৬',
      description: 'বিকাশ ও নগদে দ্রুত ৬০ হাজার মিনিট ওয়াচটাইম পূরণের সম্পূর্ণ গাইড।',
      imageUrl: 'https://smm.khatirajbd.com/cover.jpg',
      keywords: ['facebook monetization', 'boost lagbe'],
    });

    expect(out).toContain('ফেসবুক মনিটাইজেশন গাইড ২০২৬ | বুস্ট লাগবে');
    expect(out).toContain('https://smm.khatirajbd.com/blog/fb-monetization-bd');
    expect(out).toContain('property="og:type" content="article"');
    expect(out).toContain('https://smm.khatirajbd.com/cover.jpg');
    expect(out).toContain('"@type":"BlogPosting"');
  });
});
