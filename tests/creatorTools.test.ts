import { describe, it, expect } from 'vitest';
import {
  extractYouTubeVideoId,
  normalizeBdPhoneToWa,
  buildWhatsAppLink,
  generateHashtagsAndCaptions,
  generateStylishFonts,
  estimateCreatorEarnings,
} from '../src/utils/creatorTools';
import { injectRouteSeoIntoHtml } from '../api/lib/seoMeta';

describe('Free Creator Tools utilities', () => {
  it('extracts YouTube video IDs from watch, youtu.be, shorts, and embed URLs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://example.com/not-youtube')).toBeNull();
  });

  it('normalizes Bangladeshi phone numbers and builds WhatsApp deep links', () => {
    expect(normalizeBdPhoneToWa('01712-345678')).toBe('8801712345678');
    expect(normalizeBdPhoneToWa('+880 1712 345678')).toBe('8801712345678');
    const link = buildWhatsAppLink('01712345678', 'Hello BD');
    expect(link).toBe('https://wa.me/8801712345678?text=Hello%20BD');
  });

  it('generates hashtags, captions, stylish Unicode fonts, and earnings estimates', () => {
    const out = generateHashtagsAndCaptions('Dhaka Food', 'tiktok', 'food');
    expect(out.hashtags.length).toBeGreaterThanOrEqual(8);
    expect(out.hashtags).toContain('#DhakaFood');
    expect(out.captions).toHaveLength(3);

    const fonts = generateStylishFonts('Creator BD');
    expect(fonts.length).toBe(8);
    expect(fonts[0].text).not.toBe('Creator BD');

    const earn = estimateCreatorEarnings(100000, 'youtube-long', 'bd', 120);
    expect(earn.highUsd).toBeGreaterThan(earn.lowUsd);
    expect(earn.lowBdt).toBeCloseTo(earn.lowUsd * 120, 2);
  });

  it('injects dynamic SEO meta for /?tab=tools', () => {
    const raw = `<!doctype html><html><head>
      <title>Home</title>
      <meta name="description" content="Home desc" />
      <link rel="canonical" href="https://smm.khatirajbd.com/" />
      <meta property="og:title" content="Home" />
      <meta property="og:description" content="Home desc" />
      <meta property="og:url" content="https://smm.khatirajbd.com/" />
      <meta name="twitter:title" content="Home" />
      <meta name="twitter:description" content="Home desc" />
    </head><body><main class="ssr-main"><h1 class="ssr-h1">Old</h1><p class="ssr-p">Old</p></main></body></html>`;

    const html = injectRouteSeoIntoHtml(raw, 'https://smm.khatirajbd.com', { tab: 'tools' });
    expect(html).toContain('Free Creator Tools Bangladesh');
    expect(html).toContain('https://smm.khatirajbd.com/?tab=tools');
    expect(html).toContain('ফ্রি ক্রিয়েটর টুলস হাব');
  });

  it('injects unique SSR SEO meta and JSON-LD for individual tool pages', () => {
    const raw = `<!doctype html><html><head>
      <title>Home</title>
      <meta name="description" content="Home desc" />
      <link rel="canonical" href="https://smm.khatirajbd.com/" />
      <meta property="og:title" content="Home" />
      <meta property="og:description" content="Home desc" />
      <meta property="og:url" content="https://smm.khatirajbd.com/" />
      <meta name="twitter:title" content="Home" />
      <meta name="twitter:description" content="Home desc" />
    </head><body><main class="ssr-main"><h1 class="ssr-h1">Old</h1><p class="ssr-p">Old</p></main></body></html>`;

    const ytHtml = injectRouteSeoIntoHtml(raw, 'https://example.bd', {
      tab: 'tools',
      tool: 'youtube-thumbnail',
    });
    expect(ytHtml).toContain('YouTube Thumbnail Downloader HD');
    expect(ytHtml).toContain('https://example.bd/?tab=tools&amp;tool=youtube-thumbnail');
    expect(ytHtml).toContain('ফ্রি ইউটিউব থাম্বনেইল ডাউনলোডার (HD ও Shorts)');
    expect(ytHtml).toContain('"@type":"WebApplication"');
    expect(ytHtml).toContain('"@type":"BreadcrumbList"');
    expect(ytHtml).toContain('"@type":"FAQPage"');
    expect(ytHtml).toContain('"relatedLink":["https://otpbd.com/","https://otpbd.com/gmail-otp-number"]');

    const waHtml = injectRouteSeoIntoHtml(raw, 'https://example.bd', {
      tab: 'tools',
      tool: 'whatsapp-qr',
    });
    expect(waHtml).toContain('WhatsApp Link &amp; QR Code Generator BD');
    expect(waHtml).toContain('https://example.bd/?tab=tools&amp;tool=whatsapp-qr');
    expect(waHtml).toContain('ফ্রি WhatsApp ডাইরেক্ট লিংক ও QR কোড জেনারেটর');
    expect(waHtml).toContain('"relatedLink":["https://otpbd.com/","https://otpbd.com/whatsapp-virtual-number"]');
  });
});
