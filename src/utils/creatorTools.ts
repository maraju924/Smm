export type ToolId =
  | 'youtube-thumbnail'
  | 'hashtag-caption'
  | 'stylish-font'
  | 'earnings-calc'
  | 'whatsapp-qr'
  | 'monetization-tracker';

export function extractYouTubeVideoId(input: string): string | null {
  const raw = String(input || '').trim();
  if (!raw) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;

  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = url.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => ['shorts', 'embed', 'live', 'v'].includes(p));
      if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    // fallback regex below
  }

  const regexMatch = raw.match(/(?:v=|\/shorts\/|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
  return regexMatch ? regexMatch[1] : null;
}

export function normalizeBdPhoneToWa(phone: string): string {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('8801') && digits.length === 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizeBdPhoneToWa(phone);
  if (!normalized) return '';
  const text = message.trim();
  return text
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${normalized}`;
}

export type HashtagPlatform = 'facebook' | 'tiktok' | 'youtube' | 'instagram';
export type HashtagNiche =
  | 'fcommerce'
  | 'vlog'
  | 'tech'
  | 'islamic'
  | 'food'
  | 'gaming'
  | 'education'
  | 'monetization';

const NICHE_HASHTAGS: Record<HashtagNiche, string[]> = {
  fcommerce: [
    '#FCommerceBD',
    '#OnlineShoppingBD',
    '#BangladeshBusiness',
    '#ShopNowBD',
    '#CashOnDeliveryBD',
    '#DhakaFashion',
    '#DeshiBrand',
    '#SmallBusinessBD',
  ],
  vlog: [
    '#BanglaVlog',
    '#BangladeshCreator',
    '#DailyVlogBD',
    '#ViralVideoBD',
    '#DhakaLife',
    '#ContentCreatorBD',
    '#TrendingBD',
    '#ReelsBD',
  ],
  tech: [
    '#TechBD',
    '#BanglaTech',
    '#TechReviewBD',
    '#SmartphoneBD',
    '#TipsAndTricksBD',
    '#TechCreatorBD',
    '#GadgetsBD',
    '#OnlineIncomeBD',
  ],
  islamic: [
    '#IslamicReminderBD',
    '#BanglaWaz',
    '#IslamicShortsBD',
    '#DeenBD',
    '#QuranRecitation',
    '#HadithBangla',
    '#IslamicStatusBD',
    '#PeaceInIslam',
  ],
  food: [
    '#FoodVlogBD',
    '#DhakaFoodie',
    '#BanglaRecipe',
    '#StreetFoodBD',
    '#FoodLoversBD',
    '#HomeMadeBD',
    '#TasteOfBengal',
    '#FoodReelsBD',
  ],
  gaming: [
    '#GamingBD',
    '#FreeFireBD',
    '#PUBGBD',
    '#BanglaGamer',
    '#EsportsBD',
    '#GamingShortsBD',
    '#LiveStreamBD',
    '#ProPlayerBD',
  ],
  education: [
    '#LearnBangla',
    '#EducationBD',
    '#BCSPreparation',
    '#SkillDevelopmentBD',
    '#FreelancingBD',
    '#DigitalMarketingBD',
    '#StudyTipsBD',
    '#CareerBD',
  ],
  monetization: [
    '#MonetizationBD',
    '#FacebookMonetization',
    '#YouTubeBangladesh',
    '#CreatorEarningsBD',
    '#AdsOnReelsBD',
    '#WatchtimeBD',
    '#GrowthTipsBD',
    '#SocialMediaBD',
  ],
};

const PLATFORM_HASHTAGS: Record<HashtagPlatform, string[]> = {
  facebook: ['#FacebookReels', '#ReelsBangladesh', '#FBWatch', '#ExploreBD'],
  tiktok: ['#ForYou', '#FYPBD', '#TikTokBangladesh', '#ViralTikTokBD'],
  youtube: ['#YouTubeShorts', '#ShortsBD', '#SubscribeNow', '#BanglaYouTube'],
  instagram: ['#InstaReels', '#ExplorePage', '#ReelsIndiaBD', '#IGCreator'],
};

export function generateHashtagsAndCaptions(
  topic: string,
  platform: HashtagPlatform,
  niche: HashtagNiche
): { hashtags: string[]; captions: string[] } {
  const cleanTopic = String(topic || '').trim();
  const topicTag = cleanTopic
    ? `#${cleanTopic.replace(/[^a-zA-Z0-9\u0980-\u09FF]+/g, '')}`
    : '';
  const all = [
    ...(topicTag && topicTag.length > 1 ? [topicTag] : []),
    ...NICHE_HASHTAGS[niche],
    ...PLATFORM_HASHTAGS[platform],
  ];
  const uniqueTags = Array.from(new Set(all)).slice(0, 14);
  const displayTopic = cleanTopic || 'এই ভিডিওটি';
  const tagLine = uniqueTags.join(' ');

  const captions = [
    `${displayTopic} সম্পর্কে আপনি কি জানতেন? শেষ পর্যন্ত দেখুন এবং বন্ধুদের সাথে শেয়ার করতে ভুলবেন না।\n\n${tagLine}`,
    `বাংলাদেশের ক্রিয়েটরদের জন্য দারুণ একটি টিপস: ${displayTopic}। ভালো লাগলে লাইক ও ফলো দিয়ে পাশে থাকুন।\n\n${tagLine}`,
    `মাত্র ১ মিনিটে জেনে নিন ${displayTopic}-এর আসল কৌশল। আপনার মতামত কমেন্টে জানান।\n\n${tagLine}`,
  ];

  return { hashtags: uniqueTags, captions };
}

function mapCodePoints(
  text: string,
  upperStart: number,
  lowerStart: number,
  digitStart?: number
): string {
  return Array.from(text)
    .map((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCodePoint(upperStart + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(lowerStart + (code - 97));
      if (digitStart !== undefined && code >= 48 && code <= 57) {
        return String.fromCodePoint(digitStart + (code - 48));
      }
      return ch;
    })
    .join('');
}

const SMALL_CAPS_MAP: Record<string, string> = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ғ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
  j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
  s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};

export interface StylishFontResult {
  name: string;
  text: string;
}

export function generateStylishFonts(input: string): StylishFontResult[] {
  const sample = String(input || '').trim() || 'Boost Your Brand';
  return [
    { name: 'Bold Sans', text: mapCodePoints(sample, 0x1d5d4, 0x1d5ee, 0x1d7ec) },
    { name: 'Bold Italic', text: mapCodePoints(sample, 0x1d63c, 0x1d656) },
    { name: 'Bold Script', text: mapCodePoints(sample, 0x1d4d0, 0x1d4ea) },
    { name: 'Bold Serif', text: mapCodePoints(sample, 0x1d400, 0x1d41a, 0x1d7ce) },
    { name: 'Monospace', text: mapCodePoints(sample, 0x1d670, 0x1d68a, 0x1d7f6) },
    { name: 'Circled', text: mapCodePoints(sample, 0x24b6, 0x24d0) },
    {
      name: 'Small Caps',
      text: Array.from(sample)
        .map((c) => SMALL_CAPS_MAP[c.toLowerCase()] || c)
        .join(''),
    },
    {
      name: 'Fullwidth',
      text: Array.from(sample)
        .map((ch) => {
          const code = ch.charCodeAt(0);
          return code >= 33 && code <= 126 ? String.fromCharCode(code + 0xfee0) : ch;
        })
        .join(''),
    },
  ];
}

export type EarningsPlatform = 'youtube-long' | 'youtube-shorts' | 'facebook-video' | 'facebook-reels';
export type AudienceRegion = 'bd' | 'mixed' | 'tier1';

// Estimated RPM range in USD per 1,000 monetized views
const RPM_MATRIX: Record<EarningsPlatform, Record<AudienceRegion, [number, number]>> = {
  'youtube-long': {
    bd: [0.45, 1.25],
    mixed: [1.5, 4.2],
    tier1: [4.5, 12.0],
  },
  'youtube-shorts': {
    bd: [0.015, 0.045],
    mixed: [0.04, 0.12],
    tier1: [0.1, 0.28],
  },
  'facebook-video': {
    bd: [0.25, 0.85],
    mixed: [0.9, 2.8],
    tier1: [2.8, 7.5],
  },
  'facebook-reels': {
    bd: [0.05, 0.2],
    mixed: [0.15, 0.65],
    tier1: [0.5, 1.8],
  },
};

export function estimateCreatorEarnings(
  monthlyViews: number,
  platform: EarningsPlatform,
  region: AudienceRegion,
  usdToBdtRate: number
) {
  const views = Math.max(0, Number(monthlyViews) || 0);
  const rate = Math.max(80, Number(usdToBdtRate) || 122);
  const [lowRpm, highRpm] = RPM_MATRIX[platform][region];
  const lowUsd = (views / 1000) * lowRpm;
  const highUsd = (views / 1000) * highRpm;
  const avgUsd = (lowUsd + highUsd) / 2;
  return {
    lowRpm,
    highRpm,
    lowUsd,
    highUsd,
    avgUsd,
    lowBdt: lowUsd * rate,
    highBdt: highUsd * rate,
    avgBdt: avgUsd * rate,
  };
}

export interface MonetizationTarget {
  id: 'youtube' | 'facebook' | 'tiktok';
  name: string;
  followersLabel: string;
  followersGoal: number;
  watchLabel: string;
  watchGoal: number;
  watchUnit: string;
}

export const MONETIZATION_TARGETS: MonetizationTarget[] = [
  {
    id: 'youtube',
    name: 'YouTube Partner Program',
    followersLabel: 'সাবস্ক্রাইবার',
    followersGoal: 1000,
    watchLabel: 'ওয়াচটাইম',
    watchGoal: 4000,
    watchUnit: 'ঘণ্টা',
  },
  {
    id: 'facebook',
    name: 'Facebook In-Stream Ads',
    followersLabel: 'পেজ ফলোয়ার',
    followersGoal: 5000,
    watchLabel: 'ভিডিও ওয়াচটাইম',
    watchGoal: 60000,
    watchUnit: 'মিনিট',
  },
  {
    id: 'tiktok',
    name: 'TikTok Creator Rewards',
    followersLabel: 'ফলোয়ার',
    followersGoal: 10000,
    watchLabel: '৩০ দিনের ভিউ',
    watchGoal: 100000,
    watchUnit: 'ভিউ',
  },
];

export interface ToolSeoContent {
  title: string;
  description: string;
  h1: string;
  intro: string;
  steps: string[];
  faqs: { question: string; answer: string }[];
  relatedServiceTab: string;
  relatedServiceLabel: string;
}

export const PARTNER_OTPBD_URL = 'https://otpbd.com/';

export interface PartnerLinkItem {
  labelBn: string;
  labelEn: string;
  url: string;
  category: 'core' | 'apps' | 'guides';
}

export const OTPBD_PARTNER_LINKS: PartnerLinkItem[] = [
  { labelBn: 'সব OTP রেট (৮০০+ অ্যাপ)', labelEn: 'All 800+ OTP Rates', url: 'https://otpbd.com/services', category: 'core' },
  { labelBn: 'নম্বর রেন্ট (১–৩০ দিন)', labelEn: 'Rent Number (1–30 Days)', url: 'https://otpbd.com/rent-number', category: 'core' },
  { labelBn: 'বিকাশ/নগদে কেনার গাইড', labelEn: 'How to Buy (bKash/Nagad)', url: 'https://otpbd.com/how-to-buy', category: 'core' },
  { labelBn: 'রিসেলার SMS API v1', labelEn: 'Reseller SMS API v1', url: 'https://otpbd.com/api-docs', category: 'core' },
  { labelBn: 'WhatsApp ভার্চুয়াল নম্বর', labelEn: 'WhatsApp Virtual Number', url: 'https://otpbd.com/whatsapp-virtual-number', category: 'apps' },
  { labelBn: 'Telegram ভার্চুয়াল নম্বর', labelEn: 'Telegram Virtual Number', url: 'https://otpbd.com/telegram-virtual-number', category: 'apps' },
  { labelBn: 'Facebook ভেরিফিকেশন নম্বর', labelEn: 'Facebook OTP Number', url: 'https://otpbd.com/facebook-virtual-number', category: 'apps' },
  { labelBn: 'TikTok OTP নম্বর', labelEn: 'TikTok OTP Number', url: 'https://otpbd.com/tiktok-virtual-number', category: 'apps' },
  { labelBn: 'Instagram ভার্চুয়াল নম্বর', labelEn: 'Instagram OTP Number', url: 'https://otpbd.com/instagram-virtual-number', category: 'apps' },
  { labelBn: 'Gmail / Google OTP নম্বর', labelEn: 'Gmail OTP Number', url: 'https://otpbd.com/gmail-otp-number', category: 'apps' },
  { labelBn: 'ChatGPT / OpenAI OTP', labelEn: 'ChatGPT OTP Verification', url: 'https://otpbd.com/chatgpt-otp-verification', category: 'apps' },
  { labelBn: 'PayPal ও ফ্রিল্যান্সিং OTP', labelEn: 'PayPal & Freelancing OTP', url: 'https://otpbd.com/paypal-otp-virtual-number', category: 'apps' },
  { labelBn: 'Binance ও Discord OTP', labelEn: 'Binance & Discord OTP', url: 'https://otpbd.com/binance-discord-otp-number', category: 'apps' },
  { labelBn: 'USA (+1) WhatsApp গাইড', labelEn: 'USA (+1) WhatsApp Guide', url: 'https://otpbd.com/usa-number-whatsapp-guide', category: 'guides' },
  { labelBn: 'UK (+44) ভার্চুয়াল নম্বর', labelEn: 'UK (+44) Virtual Number', url: 'https://otpbd.com/uk-virtual-number-bd', category: 'guides' },
  { labelBn: 'BD (+880) ভার্চুয়াল নম্বর', labelEn: 'BD (+880) Virtual Number', url: 'https://otpbd.com/bd-virtual-number-880', category: 'guides' },
  { labelBn: 'OTP না এলে অটো-রিফান্ড গাইড', labelEn: 'Auto-Refund & Fix Guide', url: 'https://otpbd.com/otp-not-received-auto-refund', category: 'guides' },
  { labelBn: 'OTPBD সম্পর্কে', labelEn: 'About OTPBD', url: 'https://otpbd.com/about', category: 'guides' },
];

export const TOOL_OTPBD_COMPANION: Record<ToolId, { label: string; url: string; hint: string }> = {
  'youtube-thumbnail': {
    label: 'Gmail / Google OTP নম্বর নিন',
    url: 'https://otpbd.com/gmail-otp-number',
    hint: 'নতুন YouTube চ্যানেল বা Google অ্যাকাউন্ট ভেরিফাই করতে বিকাশ/নগদে ৳১৫ থেকে ক্লিন OTP নম্বর।',
  },
  'hashtag-caption': {
    label: 'TikTok OTP ভার্চুয়াল নম্বর',
    url: 'https://otpbd.com/tiktok-virtual-number',
    hint: 'USA বা আন্তর্জাতিক TikTok অ্যাকাউন্ট ভেরিফিকেশনের জন্য ইনস্ট্যান্ট ভার্চুয়াল নম্বর।',
  },
  'stylish-font': {
    label: 'Facebook ভেরিফিকেশন নম্বর',
    url: 'https://otpbd.com/facebook-virtual-number',
    hint: 'Facebook পেজ বা Business Manager ভেরিফাইয়ের জন্য OTP না এলে ১৫ মিনিটে ১০০% অটো-রিফান্ডসহ নম্বর।',
  },
  'earnings-calc': {
    label: 'PayPal ও ফ্রিল্যান্সিং OTP',
    url: 'https://otpbd.com/paypal-otp-virtual-number',
    hint: 'আন্তর্জাতিক পেমেন্ট ও ফ্রিল্যান্সিং প্ল্যাটফর্মের ভেরিফিকেশনে ১৮০+ দেশের ডেডিকেটেড নম্বর।',
  },
  'whatsapp-qr': {
    label: 'WhatsApp (+1 / +44) ভার্চুয়াল নম্বর',
    url: 'https://otpbd.com/whatsapp-virtual-number',
    hint: 'বিজনেস WhatsApp চালু করতে পরিষ্কার USA (+1), UK (+44) বা গ্লোবাল নম্বর—বিকাশ ও নগদে।',
  },
  'monetization-tracker': {
    label: 'Instagram ও Telegram OTP নম্বর',
    url: 'https://otpbd.com/instagram-virtual-number',
    hint: 'একাধিক ব্র্যান্ড পেজ বা ক্রিয়েটর চ্যানেল ভেরিফাই করতে তাৎক্ষণিক SMS ও ১–৩০ দিনের রেন্টাল নম্বর।',
  },
};

export const TOOL_SEO_CONTENT: Record<ToolId, ToolSeoContent> = {
  'youtube-thumbnail': {
    title: 'YouTube Thumbnail Downloader HD (4K/1080p) – Free Tool',
    description:
      'যেকোনো YouTube ভিডিও বা Shorts-এর Full HD (1280×720), Standard HD ও HQ থাম্বনেইল লগইন ছাড়াই ফ্রি প্রিভিউ ও ডাউনলোড করুন।',
    h1: 'ফ্রি ইউটিউব থাম্বনেইল ডাউনলোডার (HD ও Shorts)',
    intro:
      'ইউটিউব ভিডিওর লিংক পেস্ট করলেই তাৎক্ষণিকভাবে সব রেজোলিউশনের কভার ইমেজ পেয়ে যাবেন। কন্টেন্ট রিসার্চ, ডিজাইন রেফারেন্স ও রিভিউ ভিডিও তৈরির জন্য এটি ১০০% ফ্রি।',
    steps: [
      'YouTube অ্যাপ বা ব্রাউজার থেকে যেকোনো ভিডিও বা Shorts-এর লিংক কপি করুন।',
      'উপরের ইনপুট বক্সে লিংকটি পেস্ট করলে ৪টি কোয়ালিটির প্রিভিউ সাথে সাথে দেখাবে।',
      'আপনার পছন্দের রেজোলিউশনের পাশে ডাউনলোড বাটনে ক্লিক করে JPG ফাইলটি সেভ করুন।',
    ],
    faqs: [
      {
        question: 'YouTube Shorts-এর থাম্বনেইল কি এই টুল দিয়ে ডাউনলোড করা যায়?',
        answer: 'হ্যাঁ, youtube.com/shorts/, youtu.be/ এবং youtube.com/watch?v= — সব ধরনের লিংকই স্বয়ংক্রিয়ভাবে সাপোর্ট করে।',
      },
      {
        question: 'এই টুল ব্যবহারে কি কোনো লগইন বা ফি লাগে?',
        answer: 'না, এটি ১০০% ফ্রি এবং কোনো ওয়াটারমার্ক বা অ্যাকাউন্ট ছাড়াই আনলিমিটেড ব্যবহার করা যায়।',
      },
    ],
    relatedServiceTab: 'services',
    relatedServiceLabel: 'YouTube ভিউ ও সাবস্ক্রাইবার রেট দেখুন',
  },
  'hashtag-caption': {
    title: 'Bangla Hashtag & Caption Generator – FB, TikTok, Reels',
    description:
      'Facebook Reels, TikTok, YouTube Shorts ও Instagram-এর জন্য নিশভিত্তিক বাংলা ক্যাপশন ও ভাইরাল হ্যাশট্যাগ তৈরি করুন ১ ক্লিকে।',
    h1: 'ফ্রি বাংলা হ্যাশট্যাগ ও ক্যাপশন জেনারেটর',
    intro:
      'সঠিক হ্যাশট্যাগ ও আকর্ষণীয় বাংলা ক্যাপশন আপনার ভিডিওর অর্গানিক রিচ ও Explore/FYP সম্ভাবনা বাড়ায়। প্ল্যাটফর্ম ও নিশ বেছে নিয়ে সাথে সাথে কপি করুন।',
    steps: [
      'ভিডিও বা পোস্টের মূল বিষয় লিখুন (যেমন: ঢাকার স্ট্রিট ফুড বা পাঞ্জাবি কালেকশন)।',
      'প্ল্যাটফর্ম (Facebook, TikTok, YouTube, Instagram) এবং ক্যাটাগরি নির্বাচন করুন।',
      'তৈরি হওয়া হ্যাশট্যাগ বা রেডি ক্যাপশন ১ ক্লিকে কপি করে পোস্টে ব্যবহার করুন।',
    ],
    faqs: [
      {
        question: 'একটি পোস্টে কয়টি হ্যাশট্যাগ ব্যবহার করা ভালো?',
        answer: 'Facebook ও YouTube Shorts-এ সাধারণত ৫–৮টি এবং Instagram ও TikTok-এ ৮–১৪টি প্রাসঙ্গিক হ্যাশট্যাগ সবচেয়ে ভালো ফল দেয়।',
      },
      {
        question: 'F-Commerce পেজের জন্য আলাদা হ্যাশট্যাগ আছে কি?',
        answer: 'হ্যাঁ, ক্যাটাগরি ড্রপডাউন থেকে F-Commerce / অনলাইন শপ বেছে নিলে বাংলাদেশের অনলাইন ব্যবসার উপযোগী হ্যাশট্যাগ ও ক্যাপশন পাবেন।',
      },
    ],
    relatedServiceTab: 'services',
    relatedServiceLabel: 'Reels ও TikTok বুস্ট সার্ভিস দেখুন',
  },
  'stylish-font': {
    title: 'Stylish Font & Bio Generator – Unicode Text Copy Paste',
    description:
      'Facebook, Instagram, TikTok ও Free Fire নামের জন্য ৮টি ইউনিকোড স্টাইলিশ ফন্ট তৈরি করে ১ ক্লিকে কপি ও পেস্ট করুন।',
    h1: 'ফ্রি স্টাইলিশ ফন্ট ও বায়ো জেনারেটর',
    intro:
      'আকর্ষণীয় ইউনিকোড ফন্ট আপনার প্রোফাইল বায়ো, পেজের নাম ও ভিডিও টাইটেলকে আলাদা পরিচিতি দেয়। যেকোনো টেক্সট লিখে পছন্দমতো স্টাইল কপি করুন।',
    steps: [
      'বক্সে আপনার নাম, পেজের নাম বা বায়ো লিখুন (ইংরেজি অক্ষরে সেরা ফলাফল পাবেন)।',
      'নিচের ৮টি ইউনিকোড স্টাইলের (Bold Sans, Script, Serif, Circled, Small Caps ইত্যাদি) প্রিভিউ দেখুন।',
      'পছন্দের স্টাইলের ডানপাশে কপি বাটনে ক্লিক করে সরাসরি প্রোফাইলে পেস্ট করুন।',
    ],
    faqs: [
      {
        question: 'এই স্টাইলিশ ফন্টগুলো কি Facebook ও TikTok বায়োতে কাজ করে?',
        answer: 'হ্যাঁ, এগুলো স্ট্যান্ডার্ড ইউনিকোড অক্ষর হওয়ায় Android, iPhone ও কম্পিউটারের প্রায় সব সোশ্যাল অ্যাপে সাপোর্ট করে।',
      },
      {
        question: 'কোনো অ্যাপ ইনস্টল করতে হবে কি?',
        answer: 'না, ব্রাউজার থেকেই তাৎক্ষণিকভাবে ফন্ট তৈরি করে কপি করতে পারবেন।',
      },
    ],
    relatedServiceTab: 'services',
    relatedServiceLabel: 'Facebook ও Instagram ফলোয়ার সার্ভিস দেখুন',
  },
  'earnings-calc': {
    title: 'YouTube & Facebook Earnings Calculator BD (BDT & USD)',
    description:
      'বাংলাদেশ, মিশ্র ও আন্তর্জাতিক দর্শকের RPM অনুযায়ী YouTube লং, Shorts, Facebook ভিডিও ও Reels থেকে আনুমানিক মাসিক আয় হিসাব করুন।',
    h1: 'YouTube ও Facebook আয় ক্যালকুলেটর (বাংলাদেশ)',
    intro:
      'আপনার মাসিক ভিউ সংখ্যা ও দর্শকের অবস্থান অনুযায়ী USD ও টাকায় (BDT) সম্ভাব্য আয়ের বাস্তবসম্মত ধারণা পান।',
    steps: [
      'প্ল্যাটফর্ম ও ফরম্যাট নির্বাচন করুন (YouTube Long, Shorts, Facebook In-Stream বা Reels)।',
      'আপনার দর্শকের প্রধান অঞ্চল সিলেক্ট করুন (বাংলাদেশ, মিশ্র বা Tier-1)।',
      'স্লাইডার বা ইনপুট বক্সে মাসিক ভিউ দিলে সাথে সাথে BDT ও USD আনুমানিক আয় দেখাবে।',
    ],
    faqs: [
      {
        question: 'এই হিসাবের আয় কি শতভাগ নিশ্চিত?',
        answer: 'না, এটি RPM-ভিত্তিক আনুমানিক ধারণা। প্রকৃত আয় নিশ, বিজ্ঞাপনের চাহিদা, ভিডিওর দৈর্ঘ্য ও ওয়াচটাইমের ওপর নির্ভর করে।',
      },
      {
        question: 'বাংলাদেশের তুলনায় বিদেশি ভিউতে আয় বেশি কেন?',
        answer: 'USA, UK ও কানাডার বিজ্ঞাপনদাতাদের CPM/RPM বেশি হওয়ায় একই ভিউতে বেশি আয় হয়।',
      },
    ],
    relatedServiceTab: 'services',
    relatedServiceLabel: 'মনিটাইজেশন ও ওয়াচটাইম প্যাকেজ দেখুন',
  },
  'whatsapp-qr': {
    title: 'WhatsApp Link & QR Code Generator BD – Instant Chat Link',
    description:
      'বাংলাদেশি ফোন নম্বর (01XXXXXXXXX) ও অটো-মেসেজ দিয়ে wa.me ডাইরেক্ট লিংক এবং প্রিন্ট/শেয়ারযোগ্য PNG QR কোড তৈরি করুন।',
    h1: 'ফ্রি WhatsApp ডাইরেক্ট লিংক ও QR কোড জেনারেটর',
    intro:
      'নম্বর সেভ না করেই কাস্টমার যেন এক ক্লিকে আপনার WhatsApp-এ মেসেজ দিতে পারে তার জন্য wa.me লিংক ও হাই-রেজোলিউশন QR কোড তৈরি করুন।',
    steps: [
      'আপনার ১১ ডিজিটের বাংলাদেশি WhatsApp নম্বর লিখুন (স্বয়ংক্রিয়ভাবে +880 যুক্ত হবে)।',
      'চাইলে একটি রেডি মেসেজ লিখুন, যা কাস্টমার লিংকে ক্লিক করলেই চ্যাট বক্সে চলে আসবে।',
      'লিংক কপি করুন অথবা PNG QR কোড ডাউনলোড করে ব্যানার, ভিজিটিং কার্ড বা পেজে ব্যবহার করুন।',
    ],
    faqs: [
      {
        question: 'QR কোডটি কি প্রিন্ট বা ফেসবুক কভারে ব্যবহার করা যাবে?',
        answer: 'হ্যাঁ, PNG ফরম্যাটে ৩২০×৩২০ পিক্সেল স্পষ্ট রেজোলিউশনে ডাউনলোড হয় এবং এটি সরাসরি ব্রাউজারে তৈরি হয়।',
      },
      {
        question: 'আমার ফোন নম্বর কি সার্ভারে সেভ হয়?',
        answer: 'না, পুরো লিংক ও QR কোড আপনার ব্রাউজারের ভেতরেই তৈরি হয়—কোনো নম্বর সার্ভারে সংরক্ষণ করা হয় না।',
      },
    ],
    relatedServiceTab: 'services',
    relatedServiceLabel: 'বিজনেস পেজ ও Telegram সার্ভিস দেখুন',
  },
  'monetization-tracker': {
    title: 'Facebook, YouTube & TikTok Monetization Checker BD',
    description:
      'YouTube 4000h ওয়াচটাইম, Facebook 60k মিনিট এবং TikTok 10k ফলোয়ার পূরণে আর কত বাকি তা লাইভ প্রগ্রেস বারে হিসাব করুন।',
    h1: 'ফ্রি মনিটাইজেশন প্রগ্রেস ও এলিজিবিলিটি চেকার',
    intro:
      'আপনার বর্তমান ফলোয়ার/সাবস্ক্রাইবার ও ওয়াচটাইম বসিয়ে দেখুন মনিটাইজেশন চালু করতে আর ঠিক কতটুকু অগ্রগতি প্রয়োজন।',
    steps: [
      'YouTube Partner Program, Facebook In-Stream Ads অথবা TikTok Creator Rewards নির্বাচন করুন।',
      'আপনার বর্তমান ফলোয়ার/সাবস্ক্রাইবার ও ওয়াচটাইম/ভিউ সংখ্যা লিখুন।',
      'প্রগ্রেস বারে শতকরা অগ্রগতি ও অবশিষ্ট লক্ষ্যমাত্রা দেখে পরবর্তী কন্টেন্ট প্ল্যান তৈরি করুন।',
    ],
    faqs: [
      {
        question: 'Facebook In-Stream মনিটাইজেশনের মূল শর্ত কী?',
        answer: 'সাধারণত ৫,০০০ ফলোয়ার এবং শেষ ৬০ দিনে ৬০,০০০ মিনিট এলিজিবল ভিডিও ওয়াচটাইম ও অরিজিনাল কন্টেন্ট প্রয়োজন হয়।',
      },
      {
        question: 'YouTube মনিটাইজেশনের জন্য কত ওয়াচটাইম লাগে?',
        answer: 'পূর্ণ অ্যাড-রেভিনিউয়ের জন্য ১,০০০ সাবস্ক্রাইবার এবং ১২ মাসে ৪,০০০ ঘণ্টা পাবলিক ওয়াচটাইম (অথবা ৯০ দিনে ১ কোটি Shorts ভিউ) প্রয়োজন।',
      },
    ],
    relatedServiceTab: 'services',
    relatedServiceLabel: 'ওয়াচটাইম ও ফলোয়ার সার্ভিস দেখুন',
  },
};

