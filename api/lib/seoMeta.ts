/**
 * Server-Side Dynamic Route & Blog Meta Tag + JSON-LD Injection
 * Every title, description, canonical URL, hreflang, OG/Twitter tag, JSON-LD publisher,
 * and pre-hydration <h1> adapts automatically to ANY live domain.
 */

export interface BlogSeoSnapshot {
  slug: string;
  title: string;
  description: string;
  imageUrl?: string;
  publishedAt?: number;
  updatedAt?: number;
  author?: string;
  keywords?: string[];
}

interface RouteMetaPreset {
  title: (host: string) => string;
  description: (host: string) => string;
  h1: string;
  summary: string;
  canonicalPath: string;
  robots?: string;
}

function extractHost(origin: string): string {
  return String(origin || '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .trim();
}

const STATIC_ROUTE_META: Record<string, RouteMetaPreset> = {
  services: {
    title: (host) => `SMM Services & BDT Price List | বুস্ট লাগবে – ${host}`,
    description: () =>
      'লাইভ অ্যাক্টিভ SMM সার্ভিস ক্যাটালগ ও BDT রেট লিস্ট। বিকাশ ও নগদে Facebook, YouTube, TikTok, Instagram ও Telegram বুস্ট সার্ভিস নিন।',
    h1: 'SMM সার্ভিস ক্যাটালগ ও লাইভ BDT প্রাইস লিস্ট',
    summary:
      'শুধুমাত্র অ্যাক্টিভ API প্রোভাইডারের যাচাইকৃত Facebook, YouTube, TikTok, Instagram ও Telegram বুস্ট সার্ভিসসমূহ তাৎক্ষণিক ডেলিভারিতে।',
    canonicalPath: '/?tab=services',
  },
  blog: {
    title: () => 'SMM Marketing & Growth Blog Bangladesh | বুস্ট লাগবে',
    description: () =>
      'ফেসবুক পেজ মনিটাইজেশন, ইউটিউব ৪০০০ ঘণ্টা ওয়াচটাইম, টিকটক ভাইরাল ট্রিকস ও ডিজিটাল গ্রোথ নিয়ে সম্পূর্ণ বাংলা গাইড পড়ুন।',
    h1: 'সোশ্যাল মিডিয়া মার্কেটিং ও গ্রোথ ব্লগ (বাংলাদেশ)',
    summary:
      'ক্রিয়েটর ও এফ-কমার্স উদ্যোক্তাদের জন্য ফেসবুক, ইউটিউব, টিকটক ও ইনস্টাগ্রাম গ্রোথ গাইড।',
    canonicalPath: '/?tab=blog',
  },
  tools: {
    title: (host) => `Free Creator Tools Bangladesh – ${host}`,
    description: () =>
      'ফ্রি ইউটিউব থাম্বনেইল ডাউনলোডার, হ্যাশট্যাগ ও ক্যাপশন জেনারেটর, স্টাইলিশ ফন্ট, আয় ক্যালকুলেটর, WhatsApp QR কোড ও মনিটাইজেশন চেকার — লগইন ছাড়াই ১০০% ফ্রি।',
    h1: 'ফ্রি ক্রিয়েটর টুলস হাব (বাংলাদেশ)',
    summary:
      'কন্টেন্ট ক্রিয়েটর ও অনলাইন শপের জন্য ৬টি ফ্রি টুল: YouTube Thumbnail, Hashtag & Caption, Stylish Fonts, Earnings Calculator, WhatsApp QR ও Monetization Checker।',
    canonicalPath: '/?tab=tools',
  },
  api: {
    title: () => 'Wholesale SMM Reseller API v2 Documentation | বুস্ট লাগবে',
    description: () =>
      'বাংলাদেশের রিসেলার ও এজেন্সিগুলোর জন্য স্ট্যান্ডার্ড REST API v2। অটোমেটিক অর্ডার, স্ট্যাটাস, রিফিল ও ব্যালেন্স সিংক ডকুমেন্টেশন।',
    h1: 'Wholesale SMM Reseller API v2 ডকুমেন্টেশন',
    summary:
      'আপনার নিজস্ব প্যানেল বা এজেন্সির সাথে সরাসরি HTTP POST JSON API v2 কানেক্ট করে অটোমেটিক অর্ডার প্রসেস করুন।',
    canonicalPath: '/?tab=api',
  },
  track: {
    title: () => 'Live SMM Order Tracker Bangladesh | বুস্ট লাগবে',
    description: () =>
      'আপনার অর্ডার আইডি দিয়ে রিয়েল-টাইম স্টার্ট কাউন্ট, ডেলিভারি প্রগ্রেস এবং রিমেইনস স্ট্যাটাস ট্র্যাক করুন।',
    h1: 'লাইভ অর্ডার ট্র্যাকার',
    summary: 'তাৎক্ষণিকভাবে যেকোনো SMM অর্ডারের ডেলিভারি প্রগ্রেস ও স্ট্যাটাস যাচাই করুন।',
    canonicalPath: '/?tab=track',
  },
  'add-funds': {
    title: () => 'Instant bKash & Nagad Auto Deposit Wallet | বুস্ট লাগবে',
    description: () =>
      'ZiniPay গেটওয়ের মাধ্যমে বিকাশ, নগদ, রকেট ও উপায়ে ১ ক্লিকে তাৎক্ষণিক অটোমেটিক ওয়ালেট ডিপোজিট করুন।',
    h1: 'বিকাশ ও নগদ ইনস্ট্যান্ট অটো ডিপোজিট ওয়ালেট',
    summary: 'কোনো ম্যানুয়াল অপেক্ষা ছাড়াই নিরাপদে ওয়ালেটে ব্যালেন্স যুক্ত করুন।',
    canonicalPath: '/?tab=add-funds',
  },
  'new-order': {
    title: () => 'Place Instant SMM Order Bangladesh | বুস্ট লাগবে',
    description: () =>
      'পাসওয়ার্ড ছাড়াই কেবল পাবলিক লিংক দিয়ে ফেসবুক, ইউটিউব, টিকটক ও ইনস্টাগ্রাম বুস্ট অর্ডার করুন ইনস্ট্যান্ট ডেলিভারিতে।',
    h1: 'নতুন অটোমেটিক SMM অর্ডার করুন',
    summary: 'দ্রুত সার্ভিস নির্বাচন করে কয়েক সেকেন্ডে আপনার অর্ডার চালু করুন।',
    canonicalPath: '/?tab=new-order',
  },
  affiliates: {
    title: () => 'SMM Affiliate Program & Promo Vouchers BD | বুস্ট লাগবে',
    description: () =>
      'বন্ধুদের রেফার করে আজীবন কমিশন আয় করুন এবং প্রোমো ভাউচার কোড রিডিম করে ওয়ালেট ব্যালেন্স নিন।',
    h1: 'অ্যাফিলিয়েট প্রোগ্রাম ও প্রোমো ভাউচার',
    summary: 'আপনার রেফারেল লিংক শেয়ার করে প্রতিটি ডিপোজিটে কমিশন অর্জন করুন।',
    canonicalPath: '/?tab=affiliates',
  },
  about: {
    title: (host) => `About Us – বুস্ট লাগবে (${host})`,
    description: (host) =>
      `${host} (বুস্ট লাগবে) সম্পর্কে জানুন — বাংলাদেশের ক্রিয়েটর ও এজেন্সিদের জন্য অটোমেটেড SMM ও API প্ল্যাটফর্ম।`,
    h1: 'আমাদের সম্পর্কে — বুস্ট লাগবে',
    summary: 'নিরাপদ জিরো-পাসওয়ার্ড সিস্টেম ও লোকাল বিকাশ/নগদ পেমেন্ট ইনফ্রাস্ট্রাকচার।',
    canonicalPath: '/?tab=about',
  },
  contact: {
    title: () => 'Contact & 24/7 Support Center | বুস্ট লাগবে',
    description: () =>
      'অর্ডার সাপোর্ট, রিফিল, বিকাশ/নগদ পেমেন্ট বা রিসেলার API সহায়তার জন্য আমাদের সাপোর্ট সেন্টারে যোগাযোগ করুন।',
    h1: 'যোগাযোগ ও কাস্টমার সাপোর্ট সেন্টার',
    summary: 'দ্রুত সমাধানের জন্য আমাদের সাপোর্ট চ্যানেলে যোগাযোগ করুন।',
    canonicalPath: '/?tab=contact',
  },
  refund: {
    title: () => 'Automated Refund & Refill Policy | বুস্ট লাগবে',
    description: () =>
      'অর্ডার ক্যানসেল হলে সম্পূর্ণ এবং পার্শিয়াল অর্ডারে অবশিষ্ট অংশের টাকা স্বয়ংক্রিয়ভাবে ওয়ালেটে রিফান্ড করার নীতিমালা।',
    h1: 'রিফান্ড, ক্যানসেল ও রিফিল পলিসি',
    summary: 'স্বচ্ছ ও অটোমেটিক রিফান্ড প্রক্রিয়ার বিস্তারিত নিয়মাবলী।',
    canonicalPath: '/?tab=refund',
  },
  terms: {
    title: (host) => `Terms of Service | বুস্ট লাগবে – ${host}`,
    description: (host) =>
      `${host}-এ অর্ডার প্লেসমেন্ট, পাবলিক লিংক নিয়ম, ওয়ালেট ডিপোজিট এবং API v2 ব্যবহারের শর্তাবলী।`,
    h1: 'ব্যবহারের শর্তাবলী (Terms of Service)',
    summary: 'প্ল্যাটফর্মের নিরাপদ ও সঠিক ব্যবহারের নীতিমালা।',
    canonicalPath: '/?tab=terms',
  },
  privacy: {
    title: () => 'Privacy Policy & Zero-Password Security | বুস্ট লাগবে',
    description: () =>
      'আমাদের জিরো-পাসওয়ার্ড সিকিউরিটি পলিসি, এনক্রিপ্টেড ট্রানজেকশন এবং ইউজার ডাটা গোপনীয়তা নীতিমালা।',
    h1: 'গোপনীয়তা নীতিমালা (Privacy Policy)',
    summary: 'আমরা কখনোই আপনার সোশ্যাল মিডিয়া পাসওয়ার্ড বা অ্যাডমিন অ্যাক্সেস চাই না।',
    canonicalPath: '/?tab=privacy',
  },
  '404': {
    title: () => '404 Page Not Found | বুস্ট লাগবে',
    description: () => 'কাঙ্ক্ষিত পেজটি পাওয়া যায়নি। মূল সার্ভিস ক্যাটালগ ও ব্লগে ফিরে যান।',
    h1: 'পেজটি পাওয়া যায়নি (404)',
    summary: 'আপনি যে ঠিকানায় যেতে চাচ্ছেন তা বর্তমানে পাওয়া যাচ্ছে না।',
    canonicalPath: '/',
    robots: 'noindex, follow',
  },
  maintenance: {
    title: () => 'Scheduled Maintenance | বুস্ট লাগবে',
    description: () => 'সিস্টেম আপগ্রেডের কাজ চলছে। খুব শীঘ্রই সকল সার্ভিস পুনরায় চালু হবে।',
    h1: 'সিস্টেম মেইনটেন্যান্স চলছে',
    summary: 'আরো উন্নত পারফরম্যান্সের জন্য সাময়িক আপগ্রেড করা হচ্ছে।',
    canonicalPath: '/',
    robots: 'noindex, follow',
  },
};

function escapeAttr(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceMetaAndCanonical(
  rawHtml: string,
  origin: string,
  params: {
    title: string;
    description: string;
    canonicalUrl: string;
    ogType?: string;
    imageUrl?: string;
    robots?: string;
    h1?: string;
    summary?: string;
  }
): string {
  const safeImage =
    params.imageUrl && /^https?:\/\//i.test(params.imageUrl)
      ? params.imageUrl
      : `${origin}/logo-512x512.png`;
  const robots =
    params.robots ||
    'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  let html = rawHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeText(params.title)}</title>`);
  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${escapeAttr(params.description)}" />`
  );
  html = html.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeAttr(params.canonicalUrl)}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']bn-BD["'][^>]*>/i,
    `<link rel="alternate" hreflang="bn-BD" href="${escapeAttr(params.canonicalUrl)}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']en["'][^>]*>/i,
    `<link rel="alternate" hreflang="en" href="${escapeAttr(params.canonicalUrl)}" />`
  );
  html = html.replace(
    /<link\s+rel=["']alternate["']\s+hreflang=["']x-default["'][^>]*>/i,
    `<link rel="alternate" hreflang="x-default" href="${escapeAttr(params.canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${escapeAttr(robots)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']googlebot["'][^>]*>/i,
    `<meta name="googlebot" content="${escapeAttr(robots)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="${escapeAttr(params.ogType || 'website')}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${escapeAttr(params.canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${escapeAttr(params.title)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${escapeAttr(params.description)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${escapeAttr(safeImage)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${escapeAttr(params.title)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${escapeAttr(params.description)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${escapeAttr(safeImage)}" />`
  );

  if (params.h1) {
    html = html.replace(
      /<h1\s+class=["']ssr-h1["']>[\s\S]*?<\/h1>/i,
      `<h1 class="ssr-h1">${escapeText(params.h1)}</h1>`
    );
  }
  if (params.summary) {
    html = html.replace(
      /<main\s+class=["']ssr-main["']>([\s\S]*?)<p\s+class=["']ssr-p["']>[\s\S]*?<\/p>/i,
      `<main class="ssr-main">$1<p class="ssr-p">${escapeText(params.summary)}</p>`
    );
  }

  return html;
}

export function injectBlogMetaIntoHtml(
  rawHtml: string,
  liveOrigin: string,
  blog: BlogSeoSnapshot
): string {
  const origin = String(liveOrigin || 'https://smm.khatirajbd.com').replace(/\/+$/, '');
  const host = extractHost(origin);
  const canonicalUrl = `${origin}/blog/${encodeURIComponent(blog.slug)}`;
  const safeTitle = `${blog.title} | বুস্ট লাগবে`;
  const safeDesc = (blog.description || blog.title).slice(0, 160);
  const safeImage =
    blog.imageUrl && /^https?:\/\//i.test(blog.imageUrl)
      ? blog.imageUrl
      : `${origin}/logo-512x512.png`;

  let html = replaceMetaAndCanonical(rawHtml, origin, {
    title: safeTitle,
    description: safeDesc,
    canonicalUrl,
    ogType: 'article',
    imageUrl: safeImage,
    h1: blog.title,
    summary: safeDesc,
  });

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: blog.title,
    description: safeDesc,
    image: [safeImage],
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    author: {
      '@type': 'Organization',
      name: blog.author || 'বুস্ট লাগবে Editorial Team',
    },
    publisher: {
      '@type': 'Organization',
      name: `বুস্ট লাগবে (${host})`,
      logo: {
        '@type': 'ImageObject',
        url: `${origin}/logo-512x512.png`,
      },
    },
    datePublished: new Date(blog.publishedAt || Date.now()).toISOString(),
    dateModified: new Date(blog.updatedAt || blog.publishedAt || Date.now()).toISOString(),
    keywords: (blog.keywords || []).join(', '),
  };

  const ldScript = `<script id="blog-article-ld" type="application/ld+json">${JSON.stringify(articleLd).replace(/</g, '\\u003c')}</script>`;
  html = html.replace('</head>', `    ${ldScript}\n  </head>`);
  return html;
}

interface ToolSsrMeta {
  title: string;
  description: string;
  h1: string;
  summary: string;
  otpbdUrl: string;
  faqs: { question: string; answer: string }[];
}

const TOOL_SSR_META: Record<string, ToolSsrMeta> = {
  'youtube-thumbnail': {
    title: 'YouTube Thumbnail Downloader HD (4K/1080p) – Free Tool',
    description:
      'যেকোনো YouTube ভিডিও বা Shorts-এর Full HD (1280×720), Standard HD ও HQ থাম্বনেইল লগইন ছাড়াই ফ্রি প্রিভিউ ও ডাউনলোড করুন।',
    h1: 'ফ্রি ইউটিউব থাম্বনেইল ডাউনলোডার (HD ও Shorts)',
    summary: 'যেকোনো YouTube ভিডিও বা Shorts লিংক পেস্ট করে তাৎক্ষণিক HD থাম্বনেইল ডাউনলোড করুন।',
    otpbdUrl: 'https://otpbd.com/gmail-otp-number',
    faqs: [
      {
        question: 'YouTube Shorts-এর থাম্বনেইল কি এই টুল দিয়ে ডাউনলোড করা যায়?',
        answer: 'হ্যাঁ, youtube.com/shorts/, youtu.be/ এবং youtube.com/watch?v= — সব লিংকই সাপোর্ট করে।',
      },
      {
        question: 'এই টুল ব্যবহারে কি কোনো লগইন বা ফি লাগে?',
        answer: 'না, এটি ১০০% ফ্রি এবং কোনো ওয়াটারমার্ক ছাড়াই আনলিমিটেড ব্যবহার করা যায়।',
      },
    ],
  },
  'hashtag-caption': {
    title: 'Bangla Hashtag & Caption Generator – FB, TikTok, Reels',
    description:
      'Facebook Reels, TikTok, YouTube Shorts ও Instagram-এর জন্য নিশভিত্তিক বাংলা ক্যাপশন ও ভাইরাল হ্যাশট্যাগ তৈরি করুন ১ ক্লিকে।',
    h1: 'ফ্রি বাংলা হ্যাশট্যাগ ও ক্যাপশন জেনারেটর',
    summary: 'বাংলাদেশি ক্রিয়েটর ও F-Commerce পেজের জন্য রেডি ক্যাপশন ও ট্রেন্ডিং হ্যাশট্যাগ তৈরি করুন।',
    otpbdUrl: 'https://otpbd.com/tiktok-virtual-number',
    faqs: [
      {
        question: 'একটি পোস্টে কয়টি হ্যাশট্যাগ ব্যবহার করা ভালো?',
        answer: 'Facebook ও YouTube Shorts-এ ৫–৮টি এবং Instagram ও TikTok-এ ৮–১৪টি প্রাসঙ্গিক হ্যাশট্যাগ সবচেয়ে ভালো ফল দেয়।',
      },
      {
        question: 'F-Commerce পেজের জন্য আলাদা হ্যাশট্যাগ আছে কি?',
        answer: 'হ্যাঁ, ক্যাটাগরি থেকে F-Commerce / অনলাইন শপ বেছে নিলেই রেডি হ্যাশট্যাগ ও ক্যাপশন পাবেন।',
      },
    ],
  },
  'stylish-font': {
    title: 'Stylish Font & Bio Generator – Unicode Text Copy Paste',
    description:
      'Facebook, Instagram, TikTok ও Free Fire নামের জন্য ৮টি ইউনিকোড স্টাইলিশ ফন্ট তৈরি করে ১ ক্লিকে কপি ও পেস্ট করুন।',
    h1: 'ফ্রি স্টাইলিশ ফন্ট ও বায়ো জেনারেটর',
    summary: 'প্রোফাইল নাম, পেজ ও বায়োর জন্য ৮টি আকর্ষণীয় ইউনিকোড ফন্ট স্টাইল।',
    otpbdUrl: 'https://otpbd.com/facebook-virtual-number',
    faqs: [
      {
        question: 'এই স্টাইলিশ ফন্টগুলো কি Facebook ও TikTok বায়োতে কাজ করে?',
        answer: 'হ্যাঁ, স্ট্যান্ডার্ড ইউনিকোড হওয়ায় প্রায় সব মোবাইল ও ডেস্কটপ অ্যাপে সাপোর্ট করে।',
      },
      {
        question: 'কোনো অ্যাপ ইনস্টল করতে হবে কি?',
        answer: 'না, ব্রাউজার থেকেই তাৎক্ষণিকভাবে ফন্ট তৈরি ও কপি করা যায়।',
      },
    ],
  },
  'earnings-calc': {
    title: 'YouTube & Facebook Earnings Calculator BD (BDT & USD)',
    description:
      'বাংলাদেশ, মিশ্র ও আন্তর্জাতিক দর্শকের RPM অনুযায়ী YouTube লং, Shorts, Facebook ভিডিও ও Reels থেকে আনুমানিক মাসিক আয় হিসাব করুন।',
    h1: 'YouTube ও Facebook আয় ক্যালকুলেটর (বাংলাদেশ)',
    summary: 'মাসিক ভিউ ও দর্শকের অঞ্চল অনুযায়ী টাকায় (BDT) ও ডলারে (USD) সম্ভাব্য আয় হিসাব করুন।',
    otpbdUrl: 'https://otpbd.com/paypal-otp-virtual-number',
    faqs: [
      {
        question: 'এই হিসাবের আয় কি শতভাগ নিশ্চিত?',
        answer: 'না, এটি RPM-ভিত্তিক আনুমানিক ধারণা; প্রকৃত আয় নিশ ও বিজ্ঞাপনের চাহিদার ওপর নির্ভর করে।',
      },
      {
        question: 'বাংলাদেশের তুলনায় বিদেশি ভিউতে আয় বেশি কেন?',
        answer: 'USA, UK ও কানাডার বিজ্ঞাপনদাতাদের CPM/RPM বেশি হওয়ায় একই ভিউতে বেশি আয় হয়।',
      },
    ],
  },
  'whatsapp-qr': {
    title: 'WhatsApp Link & QR Code Generator BD – Instant Chat Link',
    description:
      'বাংলাদেশি ফোন নম্বর (01XXXXXXXXX) ও অটো-মেসেজ দিয়ে wa.me ডাইরেক্ট লিংক এবং প্রিন্ট/শেয়ারযোগ্য PNG QR কোড তৈরি করুন।',
    h1: 'ফ্রি WhatsApp ডাইরেক্ট লিংক ও QR কোড জেনারেটর',
    summary: 'বাংলাদেশি নম্বরের জন্য ইনস্ট্যান্ট wa.me চ্যাট লিংক ও ডাউনলোডেবল PNG QR কোড।',
    otpbdUrl: 'https://otpbd.com/whatsapp-virtual-number',
    faqs: [
      {
        question: 'QR কোডটি কি প্রিন্ট বা ফেসবুক কভারে ব্যবহার করা যাবে?',
        answer: 'হ্যাঁ, স্পষ্ট PNG ফরম্যাটে ডাউনলোড হয় এবং সরাসরি ব্রাউজারেই তৈরি হয়।',
      },
      {
        question: 'আমার ফোন নম্বর কি সার্ভারে সেভ হয়?',
        answer: 'না, কোনো নম্বর সার্ভারে সংরক্ষণ করা হয় না।',
      },
    ],
  },
  'monetization-tracker': {
    title: 'Facebook, YouTube & TikTok Monetization Checker BD',
    description:
      'YouTube 4000h ওয়াচটাইম, Facebook 60k মিনিট এবং TikTok 10k ফলোয়ার পূরণে আর কত বাকি তা লাইভ প্রগ্রেস বারে হিসাব করুন।',
    h1: 'ফ্রি মনিটাইজেশন প্রগ্রেস ও এলিজিবিলিটি চেকার',
    summary: 'YouTube, Facebook ও TikTok মনিটাইজেশনের অবশিষ্ট লক্ষ্যমাত্রা দ্রুত হিসাব করুন।',
    otpbdUrl: 'https://otpbd.com/instagram-virtual-number',
    faqs: [
      {
        question: 'Facebook In-Stream মনিটাইজেশনের মূল শর্ত কী?',
        answer: 'সাধারণত ৫,০০০ ফলোয়ার এবং ৬০ দিনে ৬০,০০০ মিনিট ভিডিও ওয়াচটাইম ও অরিজিনাল কন্টেন্ট লাগে।',
      },
      {
        question: 'YouTube মনিটাইজেশনের জন্য কত ওয়াচটাইম লাগে?',
        answer: '১,০০০ সাবস্ক্রাইবার এবং ৪,০০০ ঘণ্টা পাবলিক ওয়াচটাইম (অথবা ১ কোটি Shorts ভিউ) প্রয়োজন।',
      },
    ],
  },
};

export function injectRouteSeoIntoHtml(
  rawHtml: string,
  liveOrigin: string,
  query: Record<string, any>
): string {
  const origin = String(liveOrigin || 'https://smm.khatirajbd.com').replace(/\/+$/, '');
  const host = extractHost(origin);
  const tab = String(query?.tab || '').trim().toLowerCase();
  const division = String(query?.division || '').trim().toLowerCase();
  const pseo = String(query?.pseo || '').trim().toLowerCase();
  const tool = String(query?.tool || '').trim().toLowerCase();
  const category = String(query?.category || '').trim();

  if (tab === 'tools' && tool && TOOL_SSR_META[tool]) {
    const t = TOOL_SSR_META[tool];
    const canonicalUrl = `${origin}/?tab=tools&tool=${encodeURIComponent(tool)}`;
    let html = replaceMetaAndCanonical(rawHtml, origin, {
      title: `${t.title} | ${host}`,
      description: t.description,
      canonicalUrl,
      h1: t.h1,
      summary: t.summary,
    });
    const toolLdGraph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: t.h1,
          url: canonicalUrl,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'All',
          inLanguage: ['bn-BD', 'en'],
          description: t.description,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' },
          relatedLink: ['https://otpbd.com/', t.otpbdUrl],
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Free Creator Tools', item: `${origin}/?tab=tools` },
            { '@type': 'ListItem', position: 3, name: t.h1, item: canonicalUrl },
          ],
        },
        {
          '@type': 'FAQPage',
          mainEntity: t.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        },
      ],
    };
    const ldScript = `<script id="tool-route-ld" type="application/ld+json">${JSON.stringify(toolLdGraph).replace(/</g, '\\u003c')}</script>`;
    html = html.replace('</head>', `    ${ldScript}\n  </head>`);
    return html;
  }

  if (tab === 'blog' && division) {
    const safeDiv = division.replace(/[^a-z0-9-]/g, '');
    const divLabel = safeDiv ? safeDiv.charAt(0).toUpperCase() + safeDiv.slice(1) : 'Bangladesh';
    return replaceMetaAndCanonical(rawHtml, origin, {
      title: `Best SMM Panel in ${divLabel} BD | বুস্ট লাগবে`,
      description: `${divLabel} বিভাগের ক্রিয়েটর ও এফ-কমার্স উদ্যোক্তাদের জন্য বিকাশ ও নগদে অটোমেটিক সোশ্যাল মিডিয়া বুস্ট ও SMM সার্ভিস।`,
      canonicalUrl: `${origin}/?tab=blog&division=${encodeURIComponent(safeDiv)}`,
      h1: `${divLabel} বিভাগের সেরা অটোমেটিক SMM Panel`,
      summary: `${divLabel}-এর কন্টেন্ট ক্রিয়েটরদের জন্য বিকাশ ও নগদে দ্রুত ফলোয়ার, ভিউ ও ওয়াচটাইম বুস্ট সার্ভিস।`,
    });
  }

  if (tab === 'blog' && pseo) {
    const label = pseo
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();
    return replaceMetaAndCanonical(rawHtml, origin, {
      title: `${label} – Bangladesh Guide | বুস্ট লাগবে`,
      description: `${label} নিয়ে বাংলাদেশের সেরা অটোমেটিক SMM গাইড, BDT রেট এবং নিরাপদ বিকাশ/নগদ অর্ডার পদ্ধতি।`,
      canonicalUrl: `${origin}/?tab=blog&pseo=${encodeURIComponent(pseo)}`,
      h1: label,
      summary: `বাংলাদেশে নিরাপদে ${label} অর্ডার করার বিস্তারিত নিয়ম ও প্রাইসিং গাইড।`,
    });
  }

  if (tab === 'services' && category && category !== 'All') {
    return replaceMetaAndCanonical(rawHtml, origin, {
      title: `Buy ${category} Boost Services BD | বুস্ট লাগবে`,
      description: `বিকাশ ও নগদে সবচেয়ে কম দামে ${category} Followers, Views ও Watchtime সার্ভিস নিন ${host} থেকে।`,
      canonicalUrl: `${origin}/?tab=services&category=${encodeURIComponent(category)}`,
      h1: `${category} বুস্ট সার্ভিস ও BDT রেট লিস্ট`,
      summary: `লাইভ অ্যাক্টিভ API থেকে যাচাইকৃত ${category} গ্রোথ সার্ভিসসমূহ তাৎক্ষণিক ডেলিভারিতে।`,
    });
  }

  const normalizedKey = tab === 'api-docs' ? 'api' : tab === 'track-order' ? 'track' : tab;
  const preset = STATIC_ROUTE_META[normalizedKey];
  if (!preset) return rawHtml;

  return replaceMetaAndCanonical(rawHtml, origin, {
    title: preset.title(host),
    description: preset.description(host),
    canonicalUrl: `${origin}${preset.canonicalPath}`,
    robots: preset.robots,
    h1: preset.h1,
    summary: preset.summary,
  });
}
