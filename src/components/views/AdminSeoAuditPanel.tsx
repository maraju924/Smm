import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  Info,
  CheckCircle2,
  Sparkles,
  Globe,
  Bot,
  Rss
} from 'lucide-react';

type AuditSeverity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';

interface SeoAuditFinding {
  title: string;
  severity: AuditSeverity;
  description: string;
  recommendation: string;
  effort: 'Low' | 'Medium' | 'High';
  surface: string;
  verify_check: string;
  category?: string;
}

interface SeoAuditCategory {
  name: string;
  score: number;
  weight: number;
  what_works: string[];
  findings: SeoAuditFinding[];
}

interface SeoAuditResponse {
  meta: {
    domain: string;
    url: string;
    audit_date: string;
    html_source: string;
    blog_source: string;
    published_blogs: number;
    sitemap_url: string;
    robots_url: string;
    llms_url: string;
    rss_url: string;
    data_sources: string[];
    unavailable: string[];
  };
  summary: {
    health_score: number;
    business_type: string;
    severity_counts: Record<AuditSeverity, number>;
    top_findings: SeoAuditFinding[];
    quick_wins: SeoAuditFinding[];
  };
  categories: SeoAuditCategory[];
}

const SEVERITY_ORDER: Record<AuditSeverity, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
  Info: 4
};

function getScoreTone(score: number) {
  if (score >= 85) {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      bar: 'bg-emerald-500',
      badge: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
      label: 'Excellent'
    };
  }
  if (score >= 70) {
    return {
      text: 'text-indigo-700 dark:text-indigo-400',
      bar: 'bg-indigo-500',
      badge: 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
      label: 'Good'
    };
  }
  if (score >= 55) {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      bar: 'bg-amber-500',
      badge: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300',
      label: 'Needs Work'
    };
  }
  return {
    text: 'text-rose-700 dark:text-rose-400',
    bar: 'bg-rose-500',
    badge: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300',
    label: 'Critical'
  };
}

function getSeverityBadge(severity: AuditSeverity) {
  switch (severity) {
    case 'Critical':
      return 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
    case 'High':
      return 'bg-orange-100 dark:bg-orange-500/20 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-500/30';
    case 'Medium':
      return 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
    case 'Low':
      return 'bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30';
    default:
      return 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600';
  }
}

export const AdminSeoAuditPanel: React.FC = () => {
  const [audit, setAudit] = useState<SeoAuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | AuditSeverity>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [copiedJson, setCopiedJson] = useState(false);

  const runAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/seo/audit', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data: SeoAuditResponse = await res.json();
      setAudit(data);
    } catch (err: any) {
      setError(err?.message || 'অডিট রান করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runAudit();
  }, [runAudit]);

  const allFindings = useMemo(() => {
    if (!audit) return [];
    return audit.categories
      .flatMap((c) => c.findings.map((f) => ({ ...f, category: c.name })))
      .filter((f) => (selectedCategory === 'ALL' ? true : f.category === selectedCategory))
      .filter((f) => (severityFilter === 'ALL' ? true : f.severity === severityFilter))
      .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));
  }, [audit, selectedCategory, severityFilter]);

  const handleCopyJson = async () => {
    if (!audit) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(audit, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2500);
    } catch {
      // clipboard unavailable
    }
  };

  if (loading && !audit) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
        <RefreshCw className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400 mx-auto mb-3" />
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          ৭-ক্যাটাগরি SEO, GEO ও Agentic অডিট চলছে...
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
          লাইভ HTML, robots.txt, sitemap.xml, llms.txt ও প্রকাশিত ব্লগ যাচাই করা হচ্ছে
        </p>
      </div>
    );
  }

  if (error && !audit) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 rounded-2xl p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              SEO অডিট লোড করা যায়নি
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{error}</p>
            <button
              type="button"
              onClick={runAudit}
              className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> আবার চেষ্টা করুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!audit) return null;

  const overallTone = getScoreTone(audit.summary.health_score);

  return (
    <div className="space-y-5">
      {/* Top Score Summary Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className={`w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${overallTone.badge}`}>
              <span className="text-2xl font-black leading-none">{audit.summary.health_score}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider mt-1">/ 100</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  Technical, GEO &amp; Agentic SEO Audit
                </h3>
                <span className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase ${overallTone.badge}`}>
                  {overallTone.label}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                ডোমেইন: <strong className="text-slate-900 dark:text-slate-200">{audit.meta.domain}</strong> · তারিখ: {audit.meta.audit_date} · প্রকাশিত ব্লগ: {audit.meta.published_blogs} টি
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[11px] font-bold">
                <span className="text-rose-700 dark:text-rose-400">
                  Critical: {audit.summary.severity_counts.Critical}
                </span>
                <span className="text-orange-700 dark:text-orange-400">
                  High: {audit.summary.severity_counts.High}
                </span>
                <span className="text-amber-700 dark:text-amber-400">
                  Medium: {audit.summary.severity_counts.Medium}
                </span>
                <span className="text-sky-700 dark:text-sky-400">
                  Low: {audit.summary.severity_counts.Low}
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  Info: {audit.summary.severity_counts.Info}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedJson ? 'JSON কপি হয়েছে' : 'Audit JSON কপি'}</span>
            </button>
            <button
              type="button"
              onClick={runAudit}
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'যাচাই চলছে...' : 'পুনরায় অডিট রান করুন'}</span>
            </button>
          </div>
        </div>

        {/* Live Discovery File Quick Links */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
            লাইভ ক্রলার ও AI ফাইল:
          </span>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>/sitemap.xml</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>/robots.txt</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Bot className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
            <span>/llms.txt</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Rss className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>/rss.xml</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/sitemap_index.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>/sitemap_index.xml</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/.well-known/ai-catalog.json"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Bot className="w-3.5 h-3.5 text-fuchsia-600 dark:text-fuchsia-400" />
            <span>/ai-catalog.json</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/.well-known/security.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>/security.txt</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href="/api/seo/indexnow-key"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>IndexNow Key</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
        </div>
      </div>

      {/* 7 Weighted Category Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`text-left p-4 rounded-2xl border transition-all ${
            selectedCategory === 'ALL'
              ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-400 dark:border-indigo-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900 dark:text-white">সব ক্যাটাগরি</span>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">100%</span>
          </div>
          <p className={`text-xl font-black mt-1.5 ${overallTone.text}`}>
            {audit.summary.health_score}/100
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
            মোট {audit.categories.reduce((a, c) => a + c.findings.length, 0)} টি পয়েন্ট
          </p>
        </button>

        {audit.categories.map((cat) => {
          const tone = getScoreTone(cat.score);
          const isSelected = selectedCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => setSelectedCategory(isSelected ? 'ALL' : cat.name)}
              className={`text-left p-4 rounded-2xl border transition-all ${
                isSelected
                  ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-400 dark:border-indigo-500'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {cat.name}
                </span>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                  {cat.weight}%
                </span>
              </div>
              <div className="flex items-baseline justify-between mt-1.5">
                <span className={`text-xl font-black ${tone.text}`}>{cat.score}</span>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {cat.findings.length} finding{cat.findings.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
                <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${cat.score}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Findings Filter & List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                অ্যাকশন প্ল্যান ও ফাইন্ডিংস ({allFindings.length})
              </span>
            </h4>
            {selectedCategory !== 'ALL' && (
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                ফিল্টার চালু আছে: <strong>{selectedCategory}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'Critical', 'High', 'Medium', 'Low', 'Info'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  severityFilter === sev
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {sev === 'ALL' ? 'সব' : sev}
              </button>
            ))}
          </div>
        </div>

        {allFindings.length === 0 ? (
          <div className="p-6 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
              এই ফিল্টারে কোনো সমস্যা পাওয়া যায়নি!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {allFindings.map((f, idx) => (
              <div
                key={`${f.category}-${f.title}-${idx}`}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase ${getSeverityBadge(f.severity)}`}>
                      {f.severity}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {f.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                    {f.category && <span>{f.category}</span>}
                    <span>·</span>
                    <span>Effort: {f.effort}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {f.description}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 block">
                      Recommendation
                    </span>
                    <span className="text-xs text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {f.recommendation}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                      Verify Check ({f.surface})
                    </span>
                    <span className="text-xs text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {f.verify_check}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* What's Working Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>যা ইতোমধ্যে সঠিকভাবে কনফিগার করা আছে</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {audit.categories
            .filter((c) => (selectedCategory === 'ALL' ? true : c.name === selectedCategory))
            .flatMap((c) => c.what_works.map((w) => ({ cat: c.name, text: w })))
            .map((item, i) => (
              <div
                key={`${item.cat}-${i}`}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
                    {item.cat}
                  </span>
                  <span className="text-xs text-slate-800 dark:text-slate-200 leading-snug">
                    {item.text}
                  </span>
                </div>
              </div>
            ))}
        </div>

        {audit.meta.unavailable.length > 0 && (
          <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-800 dark:text-slate-200">লোকাল অডিটে অনুপস্থিত এক্সটার্নাল ডেটা:</strong>{' '}
              {audit.meta.unavailable.join(', ')}। রিয়েল ফিল্ড ডেটার জন্য Google Search Console ও PageSpeed Insights চেক করুন।
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
