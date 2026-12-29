import { describe, it, expect } from 'vitest';
import { detectStuckOrders, isUpstreamServiceHealthy } from '../src/utils/watchdog';
import { injectBlogMetaIntoHtml, injectRouteSeoIntoHtml } from '../api/lib/seoMeta';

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

  it('injects unique route metadata for services, divisions, and noindex for 404', () => {
    const raw = `<!doctype html><html><head>
      <title>Home</title>
      <meta name="description" content="Home desc" />
      <meta name="robots" content="index, follow" />
      <meta name="googlebot" content="index, follow" />
      <link rel="canonical" href="https://smm.khatirajbd.com/" />
      <link rel="alternate" hreflang="bn-BD" href="https://smm.khatirajbd.com/" />
      <link rel="alternate" hreflang="en" href="https://smm.khatirajbd.com/" />
      <link rel="alternate" hreflang="x-default" href="https://smm.khatirajbd.com/" />
      <meta property="og:type" content="website" />
      <meta property="og:url" content="https://smm.khatirajbd.com/" />
      <meta property="og:title" content="Home" />
      <meta property="og:description" content="Home desc" />
      <meta property="og:image" content="https://smm.khatirajbd.com/logo-512x512.png" />
      <meta name="twitter:title" content="Home" />
      <meta name="twitter:description" content="Home desc" />
      <meta name="twitter:image" content="https://smm.khatirajbd.com/logo-512x512.png" />
    </head><body><main class="ssr-main"><h1 class="ssr-h1">Old H1</h1><p class="ssr-p">Old P</p></main></body></html>`;

    const servicesHtml = injectRouteSeoIntoHtml(raw, 'https://smm.khatirajbd.com', { tab: 'services' });
    expect(servicesHtml).toContain('https://smm.khatirajbd.com/?tab=services');
    expect(servicesHtml).toContain('SMM সার্ভিস ক্যাটালগ');

    const dhakaHtml = injectRouteSeoIntoHtml(raw, 'https://smm.khatirajbd.com', { tab: 'blog', division: 'dhaka' });
    expect(dhakaHtml).toContain('Best SMM Panel in Dhaka BD');
    expect(dhakaHtml).toContain('https://smm.khatirajbd.com/?tab=blog&amp;division=dhaka');

    const notFoundHtml = injectRouteSeoIntoHtml(raw, 'https://smm.khatirajbd.com', { tab: '404' });
    expect(notFoundHtml).toContain('content="noindex, follow"');
  });

  it('adapts canonical, publisher, title, and OG metadata dynamically when switching domains', () => {
    const raw = `<!doctype html><html><head>
      <title>Home</title>
      <meta name="description" content="Home desc" />
      <meta name="robots" content="index, follow" />
      <meta name="googlebot" content="index, follow" />
      <link rel="canonical" href="https://mynewpanel.bd/" />
      <link rel="alternate" hreflang="bn-BD" href="https://mynewpanel.bd/" />
      <link rel="alternate" hreflang="en" href="https://mynewpanel.bd/" />
      <link rel="alternate" hreflang="x-default" href="https://mynewpanel.bd/" />
      <meta property="og:type" content="website" />
      <meta property="og:url" content="https://mynewpanel.bd/" />
      <meta property="og:title" content="Home" />
      <meta property="og:description" content="Home desc" />
      <meta property="og:image" content="https://mynewpanel.bd/logo-512x512.png" />
      <meta name="twitter:title" content="Home" />
      <meta name="twitter:description" content="Home desc" />
      <meta name="twitter:image" content="https://mynewpanel.bd/logo-512x512.png" />
    </head><body><main class="ssr-main"><h1 class="ssr-h1">Old H1</h1><p class="ssr-p">Old P</p></main></body></html>`;

    const servicesHtml = injectRouteSeoIntoHtml(raw, 'https://mynewpanel.bd', { tab: 'services' });
    expect(servicesHtml).toContain('https://mynewpanel.bd/?tab=services');
    expect(servicesHtml).not.toContain('smm.khatirajbd.com');

    const blogHtml = injectBlogMetaIntoHtml(raw, 'https://mynewpanel.bd', {
      slug: 'new-domain-guide',
      title: 'ডাইনামিক ডোমেইন গাইড',
      description: 'যেকোনো নতুন ডোমেইনে অটোমেটিক SEO মেটাডাটা আপডেট।',
      imageUrl: 'https://mynewpanel.bd/cover.jpg',
    });
    expect(blogHtml).toContain('https://mynewpanel.bd/blog/new-domain-guide');
    expect(blogHtml).toContain('mynewpanel.bd');
    expect(blogHtml).not.toContain('smm.khatirajbd.com');
  });
});
