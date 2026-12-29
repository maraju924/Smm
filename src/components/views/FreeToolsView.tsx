import React, { useState, useMemo, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Calculator,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Hash,
  Image as ImageIcon,
  QrCode,
  ShieldCheck,
  Sun,
  Moon,
  Target,
  Type,
  ArrowRight,
} from 'lucide-react';
import { SiteSettings } from '../../types';
import { BRAND_LOGO_URL, getLiveSiteHost } from '../../data/seedServices';
import {
  ToolId,
  HashtagPlatform,
  HashtagNiche,
  EarningsPlatform,
  AudienceRegion,
  MONETIZATION_TARGETS,
  TOOL_SEO_CONTENT,
  PARTNER_OTPBD_URL,
  OTPBD_PARTNER_LINKS,
  TOOL_OTPBD_COMPANION,
  extractYouTubeVideoId,
  buildWhatsAppLink,
  generateHashtagsAndCaptions,
  generateStylishFonts,
  estimateCreatorEarnings,
} from '../../utils/creatorTools';

interface FreeToolsViewProps {
  siteSettings: SiteSettings;
  isPublicStandalone?: boolean;
  initialTool?: string;
  onNavigateTab: (tabId: string, params?: any) => void;
  onOpenAuth?: (mode?: 'login' | 'register') => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const TOOL_LIST: {
  id: ToolId;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'youtube-thumbnail',
    titleBn: 'ইউটিউব থাম্বনেইল ডাউনলোডার',
    titleEn: 'YouTube Thumbnail',
    subtitleBn: 'যেকোনো ভিডিও বা Shorts-এর HD কভার ডাউনলোড',
    icon: ImageIcon,
  },
  {
    id: 'hashtag-caption',
    titleBn: 'হ্যাশট্যাগ ও ক্যাপশন জেনারেটর',
    titleEn: 'Hashtags & Captions',
    subtitleBn: 'Facebook, TikTok, YouTube ও Instagram',
    icon: Hash,
  },
  {
    id: 'stylish-font',
    titleBn: 'স্টাইলিশ ফন্ট ও বায়ো',
    titleEn: 'Stylish Fonts',
    subtitleBn: 'নাম, পেজ ও বায়োর জন্য ৮টি ইউনিকোড স্টাইল',
    icon: Type,
  },
  {
    id: 'earnings-calc',
    titleBn: 'আয় ক্যালকুলেটর',
    titleEn: 'Earnings Calculator',
    subtitleBn: 'YouTube ও Facebook আনুমানিক মাসিক আয়',
    icon: Calculator,
  },
  {
    id: 'whatsapp-qr',
    titleBn: 'WhatsApp লিংক ও QR',
    titleEn: 'WhatsApp Link & QR',
    subtitleBn: 'ডাইরেক্ট চ্যাট লিংক ও ডাউনলোডেবল QR কোড',
    icon: QrCode,
  },
  {
    id: 'monetization-tracker',
    titleBn: 'মনিটাইজেশন চেকার',
    titleEn: 'Monetization Checker',
    subtitleBn: 'কত ফলোয়ার ও ওয়াচটাইম বাকি হিসাব করুন',
    icon: Target,
  },
];

function isValidToolId(raw?: string): raw is ToolId {
  return TOOL_LIST.some((t) => t.id === raw);
}

export const FreeToolsView: React.FC<FreeToolsViewProps> = ({
  siteSettings,
  isPublicStandalone = false,
  initialTool,
  onNavigateTab,
  onOpenAuth,
  onShowToast,
}) => {
  const [activeTool, setActiveTool] = useState<ToolId>(() =>
    isValidToolId(initialTool) ? initialTool : 'youtube-thumbnail'
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tool 1: YouTube Thumbnail
  const [ytInput, setYtInput] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const ytVideoId = useMemo(() => extractYouTubeVideoId(ytInput), [ytInput]);

  // Tool 2: Hashtag & Caption
  const [tagTopic, setTagTopic] = useState('ফেসবুক পেজ মনিটাইজেশন');
  const [tagPlatform, setTagPlatform] = useState<HashtagPlatform>('facebook');
  const [tagNiche, setTagNiche] = useState<HashtagNiche>('monetization');
  const generatedTags = useMemo(
    () => generateHashtagsAndCaptions(tagTopic, tagPlatform, tagNiche),
    [tagTopic, tagPlatform, tagNiche]
  );

  // Tool 3: Stylish Font
  const [fontInput, setFontInput] = useState('Digital Creator BD');
  const fontStyles = useMemo(() => generateStylishFonts(fontInput), [fontInput]);

  // Tool 4: Earnings Calculator
  const [monthlyViews, setMonthlyViews] = useState<number>(150000);
  const [earnPlatform, setEarnPlatform] = useState<EarningsPlatform>('youtube-long');
  const [earnRegion, setEarnRegion] = useState<AudienceRegion>('bd');
  const usdToBdt = siteSettings.usdToBdtRate || 122;
  const earnings = useMemo(
    () => estimateCreatorEarnings(monthlyViews, earnPlatform, earnRegion, usdToBdt),
    [monthlyViews, earnPlatform, earnRegion, usdToBdt]
  );

  // Tool 5: WhatsApp Link & QR Code
  const [waPhone, setWaPhone] = useState('01700000000');
  const [waMessage, setWaMessage] = useState('আসসালামু আলাইকুম, আমি আপনার সার্ভিস সম্পর্কে জানতে চাই।');
  const waLink = useMemo(() => buildWhatsAppLink(waPhone, waMessage), [waPhone, waMessage]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!waLink) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(waLink, {
      width: 320,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [waLink]);

  // Tool 6: Monetization Tracker
  const [monTargetId, setMonTargetId] = useState<'youtube' | 'facebook' | 'tiktok'>('facebook');
  const [currentFollowers, setCurrentFollowers] = useState<number>(1850);
  const [currentWatch, setCurrentWatch] = useState<number>(21500);
  const activeTarget = useMemo(
    () => MONETIZATION_TARGETS.find((t) => t.id === monTargetId) || MONETIZATION_TARGETS[1],
    [monTargetId]
  );

  useEffect(() => {
    if (!isPublicStandalone) return;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
    }
  }, [isDark, isPublicStandalone]);

  useEffect(() => {
    if (isValidToolId(initialTool)) {
      setActiveTool(initialTool);
    }
  }, [initialTool]);

  const handleCopy = async (value: string, key: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onShowToast?.('সফলভাবে কপি হয়েছে!', 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onShowToast?.('কপি করা যায়নি, ম্যানুয়ালি কপি করুন।', 'error');
    }
  };

  const handleDownloadThumbnail = async (videoId: string, variant: string) => {
    const url = `https://img.youtube.com/vi/${videoId}/${variant}.jpg`;
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('unavailable');
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `youtube-${videoId}-${variant}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      onShowToast?.('থাম্বনেইল ডাউনলোড শুরু হয়েছে।', 'success');
    } catch {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  const liveHost = getLiveSiteHost(siteSettings);
  const currentToolMeta = TOOL_LIST.find((t) => t.id === activeTool) || TOOL_LIST[0];
  const currentToolSeo = TOOL_SEO_CONTENT[activeTool];
  const currentOtpbdCompanion = TOOL_OTPBD_COMPANION[activeTool];
  const otherTools = TOOL_LIST.filter((t) => t.id !== activeTool);

  const surfaceCard = 'bg-white dark:bg-[#0E1422] border border-slate-200 dark:border-slate-800';
  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500';
  const mutedText = 'text-slate-600 dark:text-slate-400';

  const followerPct = Math.min(
    100,
    Math.round((Math.max(0, currentFollowers) / activeTarget.followersGoal) * 100)
  );
  const watchPct = Math.min(
    100,
    Math.round((Math.max(0, currentWatch) / activeTarget.watchGoal) * 100)
  );
  const followerRemaining = Math.max(0, activeTarget.followersGoal - Math.max(0, currentFollowers));
  const watchRemaining = Math.max(0, activeTarget.watchGoal - Math.max(0, currentWatch));

  const wrapperClass = isPublicStandalone
    ? 'min-h-screen bg-[#F8FAFC] dark:bg-[#070B14] text-slate-900 dark:text-slate-100'
    : 'space-y-6 pb-8';

  return (
    <div className={wrapperClass}>
      {isPublicStandalone && (
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B0F1A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => onNavigateTab('landing')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <img
                src={BRAND_LOGO_URL}
                alt={liveHost}
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shrink-0"
              />
              <span className="font-bold text-sm sm:text-base tracking-tight truncate">
                {liveHost}
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => onNavigateTab('landing')}
                className={`${mutedText} hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer`}
              >
                হোম
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('blog')}
                className={`${mutedText} hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer`}
              >
                ব্লগ ও গাইড
              </button>
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                ফ্রি টুলস
              </span>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Toggle theme"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.('login')}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                লগইন
              </button>
            </div>
          </div>
        </header>
      )}

      <main className={isPublicStandalone ? 'max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8' : 'space-y-6'}>
        {/* Header section — clean editorial prose, no pill spam */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="space-y-2 max-w-2xl">
            {isPublicStandalone && (
              <button
                type="button"
                onClick={() => onNavigateTab('landing')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> মূল পেজে ফিরুন
              </button>
            )}
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              ফ্রি ক্রিয়েটর টুলস হাব
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              {currentToolSeo.h1}
            </h1>
            <p className={`text-sm sm:text-base leading-relaxed ${mutedText}`}>
              {currentToolSeo.intro}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>৬টি টুল</span>
              <span aria-hidden="true">·</span>
              <span>১০০% ফ্রি</span>
              <span aria-hidden="true">·</span>
              <span>কোনো ওয়াটারমার্ক বা সাইনআপ নেই</span>
            </div>
          </div>
        </div>

        {/* Workspace Layout: Sidebar selector + Single Focused Tool */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Tool Navigation */}
          <aside className="lg:col-span-4 space-y-2">
            <div className="flex lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0">
              {TOOL_LIST.map((tool) => {
                const Icon = tool.icon;
                const active = tool.id === activeTool;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveTool(tool.id);
                      onNavigateTab('tools', { tool: tool.id });
                    }}
                    className={`shrink-0 lg:w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-[#0E1422] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-snug whitespace-nowrap lg:whitespace-normal">
                        {tool.titleBn}
                      </div>
                      <div
                        className={`hidden lg:block text-xs mt-0.5 leading-snug ${
                          active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {tool.subtitleBn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Tool Panel */}
          <section className={`lg:col-span-8 rounded-2xl p-5 sm:p-7 space-y-6 ${surfaceCard}`}>
            <div className="space-y-1 border-b border-slate-100 dark:border-slate-800/80 pb-4">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                {currentToolMeta.titleBn}
              </h2>
              <p className={`text-sm ${mutedText}`}>{currentToolMeta.subtitleBn}</p>
            </div>

            {/* 1. YouTube Thumbnail Downloader */}
            {activeTool === 'youtube-thumbnail' && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <label htmlFor="yt-url-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    YouTube ভিডিও বা Shorts লিংক পেস্ট করুন
                  </label>
                  <input
                    id="yt-url-input"
                    type="url"
                    value={ytInput}
                    onChange={(e) => setYtInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... বা https://youtu.be/..."
                    className={inputClass}
                  />
                </div>

                {ytVideoId ? (
                  <div className="space-y-5">
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 aspect-video">
                      <img
                        src={`https://img.youtube.com/vi/${ytVideoId}/maxresdefault.jpg`}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = `https://img.youtube.com/vi/${ytVideoId}/hqdefault.jpg`;
                        }}
                        alt="YouTube Thumbnail Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { key: 'maxresdefault', label: 'Full HD (1280 × 720)' },
                        { key: 'sddefault', label: 'Standard HD (640 × 480)' },
                        { key: 'hqdefault', label: 'High Quality (480 × 360)' },
                        { key: 'mqdefault', label: 'Medium (320 × 180)' },
                      ].map((opt) => (
                        <div
                          key={opt.key}
                          className="flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D16]"
                        >
                          <span className="text-xs sm:text-sm font-medium">{opt.label}</span>
                          <button
                            type="button"
                            onClick={() => handleDownloadThumbnail(ytVideoId, opt.key)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" /> ডাউনলোড
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    সঠিক YouTube ভিডিও বা Shorts লিংক দিন (যেমন: https://youtu.be/VIDEO_ID)।
                  </p>
                )}
              </div>
            )}

            {/* 2. Hashtag & Caption Generator */}
            {activeTool === 'hashtag-caption' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-3 space-y-1.5">
                    <label htmlFor="tag-topic" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      ভিডিও বা পোস্টের বিষয়
                    </label>
                    <input
                      id="tag-topic"
                      type="text"
                      value={tagTopic}
                      onChange={(e) => setTagTopic(e.target.value)}
                      placeholder="যেমন: ঢাকার স্ট্রিট ফুড বা পাঞ্জাবি কালেকশন"
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="tag-platform" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      প্ল্যাটফর্ম
                    </label>
                    <select
                      id="tag-platform"
                      value={tagPlatform}
                      onChange={(e) => setTagPlatform(e.target.value as HashtagPlatform)}
                      className={inputClass}
                    >
                      <option value="facebook">Facebook / Reels</option>
                      <option value="tiktok">TikTok</option>
                      <option value="youtube">YouTube / Shorts</option>
                      <option value="instagram">Instagram</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <label htmlFor="tag-niche" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      ক্যাটাগরি / নিশ
                    </label>
                    <select
                      id="tag-niche"
                      value={tagNiche}
                      onChange={(e) => setTagNiche(e.target.value as HashtagNiche)}
                      className={inputClass}
                    >
                      <option value="monetization">মনিটাইজেশন ও গ্রোথ</option>
                      <option value="fcommerce">F-Commerce / অনলাইন শপ</option>
                      <option value="vlog">ভ্লগ ও বিনোদন</option>
                      <option value="tech">টেক ও ফ্রিল্যান্সিং</option>
                      <option value="food">ফুড ও রেসিপি</option>
                      <option value="islamic">ইসলামিক রিমাইন্ডার</option>
                      <option value="gaming">গেমিং (Free Fire / PUBG)</option>
                      <option value="education">শিক্ষা ও স্কিল</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">প্রস্তাবিত হ্যাশট্যাগ</h3>
                    <button
                      type="button"
                      onClick={() => handleCopy(generatedTags.hashtags.join(' '), 'all-tags')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedKey === 'all-tags' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      সব কপি করুন
                    </button>
                  </div>
                  <p className="p-4 rounded-xl bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 text-sm leading-relaxed text-indigo-700 dark:text-indigo-300 font-medium">
                    {generatedTags.hashtags.join(' ')}
                  </p>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold">রেডি বাংলা ক্যাপশন</h3>
                  {generatedTags.captions.map((cap, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <p className="text-sm whitespace-pre-line leading-relaxed">{cap}</p>
                      <button
                        type="button"
                        onClick={() => handleCopy(cap, `cap-${idx}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {copiedKey === `cap-${idx}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === `cap-${idx}` ? 'কপি হয়েছে' : 'ক্যাপশন কপি করুন'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Stylish Font & Bio Generator */}
            {activeTool === 'stylish-font' && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor="font-text-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    আপনার নাম বা বায়ো লিখুন (ইংরেজি অক্ষরে সেরা ফলাফল)
                  </label>
                  <input
                    id="font-text-input"
                    type="text"
                    value={fontInput}
                    onChange={(e) => setFontInput(e.target.value)}
                    placeholder="যেমন: Rahat Official BD"
                    className={inputClass}
                  />
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {fontStyles.map((item, idx) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-4 px-4 py-3.5 bg-slate-50/40 dark:bg-[#090D16]"
                    >
                      <div className="min-w-0">
                        <span className="text-xs text-slate-500 dark:text-slate-400 block">
                          {item.name}
                        </span>
                        <span className="text-base sm:text-lg font-medium break-words">
                          {item.text}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.text, `font-${idx}`)}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1422] hover:border-indigo-500 text-xs font-semibold cursor-pointer"
                      >
                        {copiedKey === `font-${idx}` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === `font-${idx}` ? 'কপি হয়েছে' : 'কপি'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Earnings Calculator */}
            {activeTool === 'earnings-calc' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="earn-platform" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      প্ল্যাটফর্ম ও ফরম্যাট
                    </label>
                    <select
                      id="earn-platform"
                      value={earnPlatform}
                      onChange={(e) => setEarnPlatform(e.target.value as EarningsPlatform)}
                      className={inputClass}
                    >
                      <option value="youtube-long">YouTube লং ভিডিও</option>
                      <option value="youtube-shorts">YouTube Shorts</option>
                      <option value="facebook-video">Facebook ইন-স্ট্রিম ভিডিও</option>
                      <option value="facebook-reels">Facebook Reels</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="earn-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      দর্শকের অঞ্চল (Audience)
                    </label>
                    <select
                      id="earn-region"
                      value={earnRegion}
                      onChange={(e) => setEarnRegion(e.target.value as AudienceRegion)}
                      className={inputClass}
                    >
                      <option value="bd">বাংলাদেশ (BD Audience)</option>
                      <option value="mixed">মিশ্র (BD + প্রবাসী)</option>
                      <option value="tier1">আন্তর্জাতিক (USA / UK / Canada)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <label htmlFor="monthly-views" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      মাসিক ভিউ সংখ্যা
                    </label>
                    <input
                      id="monthly-views"
                      type="number"
                      min={0}
                      step={5000}
                      value={monthlyViews}
                      onChange={(e) => setMonthlyViews(Math.max(0, Number(e.target.value) || 0))}
                      className="w-36 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 text-sm font-mono tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>
                  <input
                    type="range"
                    min={10000}
                    max={5000000}
                    step={10000}
                    value={Math.min(5000000, Math.max(10000, monthlyViews))}
                    onChange={(e) => setMonthlyViews(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-slate-500 font-mono tabular-nums">
                    <span>10K</span>
                    <span>1M</span>
                    <span>5M</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">আনুমানিক মাসিক আয় (BDT)</span>
                    <div className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                      ৳{Math.round(earnings.lowBdt).toLocaleString()} – ৳{Math.round(earnings.highBdt).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs text-slate-500 dark:text-slate-400">আনুমানিক মাসিক আয় (USD)</span>
                    <div className="text-2xl font-bold font-mono tabular-nums">
                      ${earnings.lowUsd.toFixed(0)} – ${earnings.highUsd.toFixed(0)}
                    </div>
                  </div>
                </div>

                <p className={`text-xs leading-relaxed ${mutedText}`}>
                  আনুমানিক RPM: ${earnings.lowRpm.toFixed(2)} – ${earnings.highRpm.toFixed(2)} · বিনিময় হার 1 USD = ৳{usdToBdt}। প্রকৃত আয় নিশ, বিজ্ঞাপনের চাহিদা ও ভিডিওর দৈর্ঘ্য অনুযায়ী কমবেশি হতে পারে।
                </p>
              </div>
            )}

            {/* 5. WhatsApp Direct Link & QR Code */}
            {activeTool === 'whatsapp-qr' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-7 space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="wa-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      WhatsApp নম্বর (বাংলাদেশ বা আন্তর্জাতিক)
                    </label>
                    <input
                      id="wa-phone"
                      type="tel"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wa-msg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      স্বয়ংক্রিয় মেসেজ (ঐচ্ছিক)
                    </label>
                    <textarea
                      id="wa-msg"
                      rows={3}
                      value={waMessage}
                      onChange={(e) => setWaMessage(e.target.value)}
                      placeholder="কাস্টমার ক্লিক করলে যে মেসেজটি তৈরি থাকবে..."
                      className={inputClass}
                    />
                  </div>

                  {waLink && (
                    <div className="space-y-2.5 pt-1">
                      <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 text-xs font-mono break-all">
                        {waLink}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(waLink, 'wa-link')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          {copiedKey === 'wa-link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedKey === 'wa-link' ? 'কপি হয়েছে' : 'লিংক কপি করুন'}
                        </button>
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> টেস্ট করুন
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 flex flex-col items-center justify-center p-5 rounded-xl bg-slate-50 dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 space-y-4">
                  {qrDataUrl ? (
                    <>
                      <img
                        src={qrDataUrl}
                        alt="WhatsApp QR Code"
                        className="w-48 h-48 rounded-lg bg-white p-2 border border-slate-200"
                      />
                      <a
                        href={qrDataUrl}
                        download={`whatsapp-qr-${waPhone.replace(/\D+/g, '') || 'link'}.png`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity"
                      >
                        <Download className="w-3.5 h-3.5" /> QR PNG ডাউনলোড
                      </a>
                    </>
                  ) : (
                    <p className={`text-xs text-center ${mutedText}`}>
                      সঠিক ফোন নম্বর দিলে এখানে QR কোড তৈরি হবে।
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* 6. Monetization Progress Tracker */}
            {activeTool === 'monetization-tracker' && (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-2">
                  {MONETIZATION_TARGETS.map((item) => {
                    const active = item.id === monTargetId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMonTargetId(item.id);
                          if (item.id === 'youtube') {
                            setCurrentFollowers(420);
                            setCurrentWatch(1250);
                          } else if (item.id === 'facebook') {
                            setCurrentFollowers(1850);
                            setCurrentWatch(21500);
                          } else {
                            setCurrentFollowers(3200);
                            setCurrentWatch(28000);
                          }
                        }}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-[#090D16] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                        }`}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="mon-followers" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      বর্তমান {activeTarget.followersLabel} (লক্ষ্য: {activeTarget.followersGoal.toLocaleString()})
                    </label>
                    <input
                      id="mon-followers"
                      type="number"
                      min={0}
                      value={currentFollowers}
                      onChange={(e) => setCurrentFollowers(Math.max(0, Number(e.target.value) || 0))}
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="mon-watch" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      বর্তমান {activeTarget.watchLabel} ({activeTarget.watchUnit})
                    </label>
                    <input
                      id="mon-watch"
                      type="number"
                      min={0}
                      value={currentWatch}
                      onChange={(e) => setCurrentWatch(Math.max(0, Number(e.target.value) || 0))}
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{activeTarget.followersLabel} অগ্রগতি</span>
                      <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400 font-semibold">
                        {followerPct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{ width: `${followerPct}%` }}
                      />
                    </div>
                    <p className={`text-xs font-mono tabular-nums ${mutedText}`}>
                      {followerRemaining === 0
                        ? 'লক্ষ্যমাত্রা পূর্ণ হয়েছে।'
                        : `আরও ${followerRemaining.toLocaleString()} জন ${activeTarget.followersLabel} প্রয়োজন।`}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{activeTarget.watchLabel} অগ্রগতি</span>
                      <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                        {watchPct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{ width: `${watchPct}%` }}
                      />
                    </div>
                    <p className={`text-xs font-mono tabular-nums ${mutedText}`}>
                      {watchRemaining === 0
                        ? 'লক্ষ্যমাত্রা পূর্ণ হয়েছে।'
                        : `আরও ${watchRemaining.toLocaleString()} ${activeTarget.watchUnit} প্রয়োজন।`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Quiet conversion footer connecting back to main SMM services */}
            <div className="pt-5 mt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className={`text-xs sm:text-sm ${mutedText}`}>
                আপনার পেজ বা চ্যানেল দ্রুত গ্রো করতে চান? বিকাশ ও নগদে ইনস্ট্যান্ট সার্ভিস দেখুন।
              </p>
              <button
                type="button"
                onClick={() =>
                  isPublicStandalone && onOpenAuth
                    ? onNavigateTab('landing')
                    : onNavigateTab(currentToolSeo.relatedServiceTab)
                }
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 cursor-pointer"
              >
                {currentToolSeo.relatedServiceLabel} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </div>

        {/* Tool Guide & FAQ (matches JSON-LD FAQPage 1:1) */}
        <section className={`rounded-2xl p-5 sm:p-7 space-y-6 ${surfaceCard}`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              <h2 className="text-lg font-bold tracking-tight">কিভাবে ব্যবহার করবেন</h2>
              <ol className="space-y-3">
                {currentToolSeo.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm leading-relaxed">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-xs font-mono font-semibold tabular-nums">
                      {idx + 1}
                    </span>
                    <span className={mutedText}>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <h2 className="text-lg font-bold tracking-tight">সাধারণ প্রশ্নোত্তর (FAQ)</h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {currentToolSeo.faqs.map((faq, idx) => (
                  <details key={idx} className="group py-3.5" open={idx === 0}>
                    <summary className="flex items-center justify-between gap-3 cursor-pointer list-none text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span>{faq.question}</span>
                      <ChevronDown className="w-4 h-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                    </summary>
                    <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>

          {/* Internal cross-links to other 5 free tools */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              আরও ফ্রি ক্রিয়েটর টুলস
            </h2>
            <nav aria-label="Related free tools" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {otherTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveTool(tool.id);
                      onNavigateTab('tools', { tool: tool.id });
                      if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D16] hover:border-indigo-400 dark:hover:border-indigo-600 text-left text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span className="truncate">{tool.titleBn}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </section>

        {/* Partner Ecosystem: OTPBD (verified from https://otpbd.com/) */}
        <section
          aria-label="Partner platform OTPBD"
          className={`rounded-2xl p-5 sm:p-7 space-y-5 ${surfaceCard}`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 max-w-2xl">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  পার্টনার প্ল্যাটফর্ম · OTPBD
                </p>
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  OTPBD — ভার্চুয়াল নম্বর ও SMS OTP ভেরিফিকেশন (otpbd.com)
                </h2>
                <p className={`text-sm leading-relaxed ${mutedText}`}>
                  {currentOtpbdCompanion.hint} ১৮০+ দেশের ৮০০+ অ্যাপে ৳১৫ থেকে শুরু, বিকাশ/নগদ/রকেট অটো-পেমেন্ট এবং ১৫ মিনিটে SMS না এলে ১০০% অটো রিফান্ড।
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <a
                href={currentOtpbdCompanion.url}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                {currentOtpbdCompanion.label} <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={PARTNER_OTPBD_URL}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-xs sm:text-sm font-semibold transition-colors"
              >
                otpbd.com
              </a>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              জনপ্রিয় OTPBD পেজ ও গাইডসমূহ
            </p>
            <div className="flex flex-wrap gap-2">
              {OTPBD_PARTNER_LINKS.slice(0, 12).map((item) => (
                <a
                  key={item.url}
                  href={item.url}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D16] hover:border-indigo-400 dark:hover:border-indigo-600 text-xs font-medium transition-colors"
                >
                  <span>{item.labelBn}</span>
                  <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
