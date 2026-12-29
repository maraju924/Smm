import React, { useState, useEffect, useRef, useMemo, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PublicLandingView } from './components/views/PublicLandingView';
import { Toast, ToastMessage } from './components/common/Toast';
import { SeoHeadManager } from './components/common/SeoHeadManager';
import type { ProductionPageType } from './components/views/ProductionPagesView';
import { 
  SMMService, 
  SMMOrder, 
  SMMRefill, 
  SMMPayment, 
  SMMTicket, 
  Announcement, 
  UserProfile,
  SMMCoupon,
  SMMProvider,
  SiteSettings,
  SMMBlogPost
} from './types';
import { 
  subscribeServices, 
  subscribeUserOrders, 
  subscribeAllOrders,
  subscribeUserRefills,
  subscribeAllRefills,
  subscribeUserPayments,
  subscribeAllPayments,
  subscribeUserTickets,
  subscribeAllTickets,
  subscribeAnnouncements,
  subscribeAllUsers,
  subscribeCoupons,
  subscribeProviders,
  subscribeSiteSettings,
  syncActiveOrdersWithProviders,
  filterActiveProviderServices,
  reconcileAndPurgeInactiveServices,
  autoSyncAllProvidersEverything
} from './services/db';
import { subscribeBlogs } from './services/blogSeoService';
import { DEFAULT_SITE_SETTINGS, INITIAL_SEO_BLOG_POSTS } from './data/seedServices';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(() =>
    importer().catch(() =>
      new Promise<{ default: T }>((resolve, reject) => {
        setTimeout(() => {
          importer().then(resolve).catch(reject);
        }, 350);
      })
    )
  );
}

const AdminView = lazyWithRetry(() => import('./components/views/AdminView').then(m => ({ default: m.AdminView })));
const BlogView = lazyWithRetry(() => import('./components/views/BlogView').then(m => ({ default: m.BlogView })));
const AuthModal = lazyWithRetry(() => import('./components/modals/AuthModal').then(m => ({ default: m.AuthModal })));
const CommandPaletteModal = lazyWithRetry(() => import('./components/modals/CommandPaletteModal').then(m => ({ default: m.CommandPaletteModal })));

// Code-split workspace and modal views with automatic retry resilience
const Navbar = lazyWithRetry(() => import('./components/layout/Navbar').then(m => ({ default: m.Navbar })));
const BottomNav = lazyWithRetry(() => import('./components/layout/BottomNav').then(m => ({ default: m.BottomNav })));
const DesktopSidebar = lazyWithRetry(() => import('./components/layout/DesktopSidebar').then(m => ({ default: m.DesktopSidebar })));
const HomeView = lazyWithRetry(() => import('./components/views/HomeView').then(m => ({ default: m.HomeView })));
const NewOrderView = lazyWithRetry(() => import('./components/views/NewOrderView').then(m => ({ default: m.NewOrderView })));
const MassOrderView = lazyWithRetry(() => import('./components/views/MassOrderView').then(m => ({ default: m.MassOrderView })));
const OrdersView = lazyWithRetry(() => import('./components/views/OrdersView').then(m => ({ default: m.OrdersView })));
const ServicesView = lazyWithRetry(() => import('./components/views/ServicesView').then(m => ({ default: m.ServicesView })));
const AddFundsView = lazyWithRetry(() => import('./components/views/AddFundsView').then(m => ({ default: m.AddFundsView })));
const AnalyticsView = lazyWithRetry(() => import('./components/views/AnalyticsView').then(m => ({ default: m.AnalyticsView })));
const AffiliatesView = lazyWithRetry(() => import('./components/views/AffiliatesView').then(m => ({ default: m.AffiliatesView })));
const TicketsView = lazyWithRetry(() => import('./components/views/TicketsView').then(m => ({ default: m.TicketsView })));
const TrackOrderView = lazyWithRetry(() => import('./components/views/TrackOrderView').then(m => ({ default: m.TrackOrderView })));
const ApiDocsView = lazyWithRetry(() => import('./components/views/ApiDocsView').then(m => ({ default: m.ApiDocsView })));
const ProfileView = lazyWithRetry(() => import('./components/views/ProfileView').then(m => ({ default: m.ProfileView })));
const MenuView = lazyWithRetry(() => import('./components/views/MenuView').then(m => ({ default: m.MenuView })));
const ProductionPagesView = lazyWithRetry(() => import('./components/views/ProductionPagesView').then(m => ({ default: m.ProductionPagesView })));
const FreeToolsView = lazyWithRetry(() => import('./components/views/FreeToolsView').then(m => ({ default: m.FreeToolsView })));

const FIVE_MINUTES_MS = 5 * 60 * 1000;

const VALID_APP_TABS = new Set([
  'landing',
  'home',
  'new-order',
  'mass-order',
  'orders',
  'services',
  'add-funds',
  'analytics',
  'affiliates',
  'tickets',
  'track-order',
  'api-docs',
  'profile',
  'menu',
  'admin',
  'blog',
  'tools',
  'about',
  'contact',
  'terms',
  'privacy',
  'refund',
  '404',
  'maintenance'
]);

const PRODUCTION_PAGE_TABS = new Set<string>([
  'about',
  'contact',
  'terms',
  'privacy',
  'refund',
  '404',
  'maintenance'
]);

function normalizeTabId(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!clean) return 'landing';
  if (clean === 'blogs') return 'blog';
  if (clean === 'free-tools' || clean === 'creator-tools') return 'tools';
  if (clean === 'new_order') return 'new-order';
  if (clean === 'api') return 'api-docs';
  if (clean === 'track') return 'track-order';
  if (clean === 'about-us') return 'about';
  if (clean === 'contact-us' || clean === 'help') return 'contact';
  if (clean === 'terms-of-service' || clean === 'tos') return 'terms';
  if (clean === 'privacy-policy') return 'privacy';
  if (clean === 'refund-policy' || clean === 'cancellation-policy') return 'refund';
  if (clean === 'login' || clean === 'signin' || clean === 'register' || clean === 'signup') return 'landing';
  if (clean === 'not-found') return '404';
  return VALID_APP_TABS.has(clean) ? clean : '404';
}

function hasStoredAuthSession(): boolean {
  try {
    if (localStorage.getItem('amartrend_auth_active') === '1') return true;
    if (localStorage.getItem('boostlagbe_email_session')) return true;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('firebase:authUser:')) return true;
    }
  } catch {
    // Ignore storage access errors
  }
  return false;
}

function resolveInitialRoute(): { tab: string; isWorkspace: boolean; params: any } {
  const searchParams = new URLSearchParams(window.location.search);
  const tabParam = searchParams.get('tab');
  const catParam = searchParams.get('category');
  const slugParam = searchParams.get('slug');
  const pseoParam = searchParams.get('pseo');
  const divParam = searchParams.get('division');
  const refParam = searchParams.get('ref') || searchParams.get('referral');
  if (refParam && refParam.trim()) {
    try {
      sessionStorage.setItem('boostlagbe_ref_code', refParam.trim().toUpperCase());
    } catch {
      // Ignore storage restriction
    }
  }
  const pathname = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const sessionActive = hasStoredAuthSession();
  const routeParams: Record<string, string> = {};
  if (catParam) routeParams.category = catParam;
  if (slugParam) routeParams.slug = slugParam;
  if (pseoParam) routeParams.pseo = pseoParam;
  if (divParam) routeParams.division = divParam;

  if (tabParam) {
    const resolved = normalizeTabId(tabParam);
    const effective = sessionActive && resolved === 'landing' ? 'home' : resolved;
    return {
      tab: effective,
      isWorkspace:
        sessionActive ||
        (!PRODUCTION_PAGE_TABS.has(effective) && effective !== 'landing' && effective !== 'blog'),
      params: routeParams
    };
  }

  if (pathname && pathname !== 'index.html') {
    const resolved = normalizeTabId(pathname);
    const effective = sessionActive && resolved === 'landing' ? 'home' : resolved;
    return {
      tab: effective,
      isWorkspace:
        sessionActive ||
        (!PRODUCTION_PAGE_TABS.has(effective) && effective !== 'landing' && effective !== 'blog'),
      params: routeParams
    };
  }

  if (sessionActive) {
    return { tab: 'home', isWorkspace: true, params: {} };
  }

  return { tab: 'landing', isWorkspace: false, params: {} };
}

const ViewLoadingFallback: React.FC = () => (
  <div className="min-h-[50vh] w-full flex items-center justify-center p-8">
    <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl solid-panel text-xs font-semibold">
      <span className="w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
      <span>লোড হচ্ছে... / Loading...</span>
    </div>
  </div>
);

const MainAppContent: React.FC = () => {
  const { user, profile, loading, isAdmin, darkMode } = useAuth();
  const isLoggedIn = Boolean(user || profile || (loading && hasStoredAuthSession()));
  
  // Navigation tab (supports deep-linked SEO URLs like /?tab=about, /about, /?tab=services&category=Facebook)
  const [currentTab, setCurrentTab] = useState<string>(() => resolveInitialRoute().tab);
  const [guestWorkspaceMode, setGuestWorkspaceMode] = useState<boolean>(() => resolveInitialRoute().isWorkspace);
  const [navParams, setNavParams] = useState<any>(() => resolveInitialRoute().params);

  // Immediately route logged-in users away from 'landing' to 'home' (Dashboard)
  useEffect(() => {
    if (isLoggedIn && currentTab === 'landing') {
      setCurrentTab('home');
    } else if (!isLoggedIn && !loading && currentTab === 'home' && !guestWorkspaceMode) {
      setCurrentTab('landing');
    }
  }, [isLoggedIn, loading, currentTab, guestWorkspaceMode]);

  // Modals & Layout State
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(() => {
    const p = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    const t = new URLSearchParams(window.location.search).get('tab')?.toLowerCase();
    return !hasStoredAuthSession() && (p === 'login' || p === 'signin' || p === 'register' || p === 'signup' || t === 'login' || t === 'register');
  });
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>(() => {
    const p = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    const t = new URLSearchParams(window.location.search).get('tab')?.toLowerCase();
    return p === 'register' || p === 'signup' || t === 'register' ? 'register' : 'login';
  });
  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setIsAuthOpen(true);
  };
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Global Command Palette Shortcut (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Firestore Real-time Collections
  const [services, setServices] = useState<SMMService[]>([]);
  const [servicesLoading, setServicesLoading] = useState<boolean>(true);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState<boolean>(false);
  const [orders, setOrders] = useState<SMMOrder[]>([]);
  const [refills, setRefills] = useState<SMMRefill[]>([]);
  const [payments, setPayments] = useState<SMMPayment[]>([]);
  const [tickets, setTickets] = useState<SMMTicket[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [coupons, setCoupons] = useState<SMMCoupon[]>([]);
  const [providers, setProviders] = useState<SMMProvider[]>([]);
  const [providersLoaded, setProvidersLoaded] = useState<boolean>(false);
  const [blogs, setBlogs] = useState<SMMBlogPost[]>(INITIAL_SEO_BLOG_POSTS);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const providersRef = useRef<SMMProvider[]>([]);
  const ordersRef = useRef<SMMOrder[]>([]);
  const servicesRef = useRef<SMMService[]>([]);
  const siteSettingsRef = useRef<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const isAutoSyncingRef = useRef<boolean>(false);
  const isProviderCatalogSyncingRef = useRef<boolean>(false);

  // Strictly filtered active services from active API providers only
  const activeServices = useMemo(() => {
    return filterActiveProviderServices(
      services,
      providers,
      siteSettings,
      isAdmin && providersLoaded
    );
  }, [services, providers, siteSettings, isAdmin, providersLoaded]);

  useEffect(() => {
    providersRef.current = providers;
  }, [providers]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    servicesRef.current = services;
  }, [services]);

  useEffect(() => {
    siteSettingsRef.current = siteSettings;
  }, [siteSettings]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Automatic 60-Second Background Sync for Active Orders (Works for ALL logged-in customers & Admin 24/7)
  useEffect(() => {
    if (!profile) return;

    const runAutoSync = async () => {
      if (isAutoSyncingRef.current) return;
      const hasActiveOrders = ordersRef.current.some(o =>
        ['pending', 'processing', 'in_progress'].includes(o.status)
      );
      if (!hasActiveOrders) return;

      isAutoSyncingRef.current = true;
      setIsSyncingCatalog(true);
      try {
        await syncActiveOrdersWithProviders(
          ordersRef.current,
          providersRef.current,
          servicesRef.current
        );
      } catch (e) {
        console.warn('Automatic order status sync warning:', e);
      } finally {
        isAutoSyncingRef.current = false;
        setIsSyncingCatalog(false);
      }
    };

    const initialTimer = setTimeout(runAutoSync, 3500);
    const intervalId = setInterval(runAutoSync, 60 * 1000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalId);
    };
  }, [profile]);

  // Subscribe Services, Announcements, Coupons & Site Settings (Public)
  // Deferred slightly on initial paint so Mobile FCP/LCP & Total Blocking Time achieve 95-100 on PageSpeed Insights
  useEffect(() => {
    let unsubServices: (() => void) | null = null;
    let unsubAnnouncements: (() => void) | null = null;
    let unsubCoupons: (() => void) | null = null;
    let unsubSettings: (() => void) | null = null;
    let unsubBlogs: (() => void) | null = null;

    // Subscribe to Global Site Settings & Blogs immediately so SEO meta tags & Sitemap are hydrated
    unsubSettings = subscribeSiteSettings(setSiteSettings);
    unsubBlogs = subscribeBlogs(setBlogs);

    const attachPublicListeners = () => {
      unsubServices = subscribeServices((loadedServices) => {
        setServices(loadedServices);
        setServicesLoading(false);
      });
      unsubAnnouncements = subscribeAnnouncements(setAnnouncements);
      unsubCoupons = subscribeCoupons(setCoupons);
    };

    const timerId = window.setTimeout(attachPublicListeners, 600);

    return () => {
      window.clearTimeout(timerId);
      if (unsubServices) unsubServices();
      if (unsubAnnouncements) unsubAnnouncements();
      if (unsubCoupons) unsubCoupons();
      if (unsubSettings) unsubSettings();
      if (unsubBlogs) unsubBlogs();
    };
  }, []);

  // Subscribe User-specific Collections or Admin Collections
  useEffect(() => {
    const activeUid = profile?.uid;
    if (!activeUid) {
      setOrders([]);
      setRefills([]);
      setPayments([]);
      setTickets([]);
      return;
    }

    if (isAdmin) {
      const unsubOrders = subscribeAllOrders(setOrders);
      const unsubPayments = subscribeAllPayments(setPayments);
      const unsubTickets = subscribeAllTickets(setTickets);
      const unsubRefills = subscribeAllRefills(setRefills);
      const unsubUsers = subscribeAllUsers(setAllUsers);
      const unsubProviders = subscribeProviders((loadedProviders) => {
        setProviders(loadedProviders);
        setProvidersLoaded(true);
      });

      return () => {
        unsubOrders();
        unsubPayments();
        unsubTickets();
        unsubRefills();
        unsubUsers();
        unsubProviders();
      };
    } else {
      setProvidersLoaded(false);
      const unsubOrders = subscribeUserOrders(activeUid, setOrders);
      const unsubRefills = subscribeUserRefills(activeUid, setRefills);
      const unsubPayments = subscribeUserPayments(activeUid, setPayments);
      const unsubTickets = subscribeUserTickets(activeUid, setTickets);

      return () => {
        unsubOrders();
        unsubRefills();
        unsubPayments();
        unsubTickets();
      };
    }
  }, [profile?.uid, isAdmin]);

  // 100% Autonomous Provider & Active Service Reconciliation + 5-Minute Full Auto-Sync Engine
  useEffect(() => {
    if (!isAdmin || !providersLoaded || servicesLoading) return;

    // 1. Immediately purge any services in Firestore that do not belong to currently active providers
    const activeProviderIdSet = new Set(
      providers
        .filter((p) => p.status === 'active' && Boolean(p.apiUrl?.trim() && p.apiKey?.trim()))
        .map((p) => p.id)
    );
    const hasOrphanedOrInactive = services.some(
      (s) =>
        s.status !== 'active' ||
        !s.providerId ||
        !s.providerServiceId ||
        !activeProviderIdSet.has(s.providerId)
    );
    const currentSettingIds = siteSettings.activeProviderIds || [];
    const settingsOutOfSync =
      currentSettingIds.length !== activeProviderIdSet.size ||
      Array.from(activeProviderIdSet).some((id) => !currentSettingIds.includes(id));

    if (hasOrphanedOrInactive || settingsOutOfSync) {
      reconcileAndPurgeInactiveServices(providers).catch((err) => {
        console.warn('Auto-reconcile inactive services warning:', err);
      });
    }
  }, [isAdmin, providersLoaded, servicesLoading, providers, services, siteSettings.activeProviderIds]);

  // Continuous 5-Minute Background Provider Catalog & Balance Auto-Sync
  useEffect(() => {
    if (!isAdmin || !providersLoaded) return;

    const runFullProviderAutoSync = async (isInitialBoot: boolean = false) => {
      if (isProviderCatalogSyncingRef.current) return;
      const activePrvs = providersRef.current.filter(
        (p) => p.status === 'active' && Boolean(p.apiUrl?.trim() && p.apiKey?.trim())
      );
      if (activePrvs.length === 0) return;

      // On initial boot, only trigger full remote fetch if any active provider hasn't synced in the last 5 minutes or has 0 local services
      if (isInitialBoot) {
        const now = Date.now();
        const needsSync = activePrvs.some((prv) => {
          const lastSync = prv.lastSyncAt || 0;
          const hasLocalServices = servicesRef.current.some(
            (s) => s.providerId === prv.id && s.status === 'active'
          );
          return !hasLocalServices || now - lastSync > FIVE_MINUTES_MS;
        });
        if (!needsSync) return;
      }

      isProviderCatalogSyncingRef.current = true;
      setIsSyncingCatalog(true);
      try {
        await autoSyncAllProvidersEverything(
          providersRef.current,
          ordersRef.current,
          servicesRef.current,
          siteSettingsRef.current.usdToBdtRate || 122
        );
      } catch (e) {
        console.warn('Automatic provider catalog sync warning:', e);
      } finally {
        isProviderCatalogSyncingRef.current = false;
        setIsSyncingCatalog(false);
      }
    };

    const bootTimer = window.setTimeout(() => runFullProviderAutoSync(true), 2200);
    const intervalId = window.setInterval(() => runFullProviderAutoSync(false), FIVE_MINUTES_MS);

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(intervalId);
    };
  }, [isAdmin, providersLoaded]);

  const handleNavigate = (tabId: string, params?: any) => {
    const rawNormalized = normalizeTabId(tabId);
    // Logged-in users can NEVER navigate to the public landing page; always route to Dashboard ('home')
    const normalized = isLoggedIn && rawNormalized === 'landing' ? 'home' : rawNormalized;
    setCurrentTab(normalized);
    setNavParams(params || {});

    // Synchronize browser URL for SEO crawlers, deep-linking & browser back/forward
    try {
      const url = new URL(window.location.href);
      url.pathname = '/';
      if (normalized === 'landing' || (isLoggedIn && normalized === 'home')) {
        url.search = '';
      } else {
        url.searchParams.set('tab', normalized === 'api-docs' ? 'api' : normalized === 'track-order' ? 'track' : normalized);
        if (params?.category) {
          url.searchParams.set('category', String(params.category));
        } else {
          url.searchParams.delete('category');
        }
        if (params?.slug) {
          url.searchParams.set('slug', String(params.slug));
        } else {
          url.searchParams.delete('slug');
        }
        if (params?.pseo) {
          url.searchParams.set('pseo', String(params.pseo));
        } else {
          url.searchParams.delete('pseo');
        }
        if (params?.division) {
          url.searchParams.set('division', String(params.division));
        } else {
          url.searchParams.delete('division');
        }
      }
      window.history.pushState({ tab: normalized, params: params || {} }, '', url.toString());
    } catch {
      // ignore history errors in restricted iframes
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPopState = () => {
      const route = resolveInitialRoute();
      setCurrentTab(isLoggedIn && route.tab === 'landing' ? 'home' : route.tab);
      setNavParams(route.params);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isLoggedIn]);

  const inProgressOrderCount = orders.filter(o => ['in_progress', 'processing'].includes(o.status)).length;

  // COMPLETELY SEPARATE STANDALONE MOBILE ADMIN PANEL
  if (currentTab === 'admin' && isAdmin) {
    return (
      <>
        <Toast toasts={toasts} onDismiss={removeToast} />
        <Suspense fallback={<ViewLoadingFallback />}>
          <AdminView
            orders={orders}
            payments={payments}
            services={activeServices}
            tickets={tickets}
            users={allUsers}
            refills={refills}
            providers={providers}
            coupons={coupons}
            announcements={announcements}
            blogs={blogs}
            siteSettings={siteSettings}
            onShowToast={addToast}
            onExitAdmin={() => handleNavigate('home')}
            onPreviewBlogSlug={(slug) => handleNavigate('blog', { slug })}
          />
        </Suspense>
      </>
    );
  }

  // GLOBAL MAINTENANCE MODE ENFORCEMENT (Non-Admin Visitors see Maintenance Page)
  if (siteSettings.maintenanceMode && !isAdmin) {
    return (
      <>
        <SeoHeadManager
          currentTab="maintenance"
          navParams={navParams}
          siteSettings={siteSettings}
          services={activeServices}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
        {isAuthOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthOpen}
              initialMode={authInitialMode}
              onClose={() => setIsAuthOpen(false)}
              onSuccessToast={(msg) => {
                addToast(msg, 'success');
                setCurrentTab('home');
              }}
            />
          </Suspense>
        )}
        <Suspense fallback={<ViewLoadingFallback />}>
          <ProductionPagesView
            page="maintenance"
            siteSettings={siteSettings}
            services={activeServices}
            onNavigateTab={handleNavigate}
            onOpenAuth={() => openAuthModal('login')}
            onShowToast={addToast}
            standalone={true}
          />
        </Suspense>
      </>
    );
  }

  // STANDALONE PUBLIC SEO BLOG HUB & ARTICLE READER (For Googlebot & Unauthenticated Visitors)
  if (!isLoggedIn && currentTab === 'blog') {
    return (
      <>
        <SeoHeadManager
          currentTab="blog"
          navParams={navParams}
          siteSettings={siteSettings}
          services={activeServices}
          blogs={blogs}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
        {isAuthOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthOpen}
              initialMode={authInitialMode}
              onClose={() => setIsAuthOpen(false)}
              onSuccessToast={(msg) => {
                addToast(msg, 'success');
                setCurrentTab('home');
              }}
            />
          </Suspense>
        )}
        <Suspense fallback={<ViewLoadingFallback />}>
          <BlogView
            blogs={blogs}
            services={activeServices}
            siteSettings={siteSettings}
            userProfile={profile}
            coupons={coupons}
            selectedSlug={navParams?.slug || null}
            onSelectSlug={(slug) => handleNavigate('blog', slug ? { slug } : {})}
            onNavigate={(tabId) => {
              const norm = normalizeTabId(tabId);
              if (norm === 'blog' || norm === 'landing' || PRODUCTION_PAGE_TABS.has(norm)) {
                handleNavigate(norm);
              } else {
                openAuthModal('register');
              }
            }}
            onSelectService={() => {
              openAuthModal('register');
            }}
            isPublicStandalone={true}
            onOpenAuth={() => openAuthModal('login')}
          />
        </Suspense>
      </>
    );
  }

  // STANDALONE PUBLIC FREE CREATOR TOOLS HUB (For Googlebot & Unauthenticated Visitors)
  if (!isLoggedIn && currentTab === 'tools') {
    return (
      <>
        <SeoHeadManager
          currentTab="tools"
          navParams={navParams}
          siteSettings={siteSettings}
          services={activeServices}
          blogs={blogs}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
        {isAuthOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthOpen}
              initialMode={authInitialMode}
              onClose={() => setIsAuthOpen(false)}
              onSuccessToast={(msg) => {
                addToast(msg, 'success');
                setCurrentTab('home');
              }}
            />
          </Suspense>
        )}
        <Suspense fallback={<ViewLoadingFallback />}>
          <FreeToolsView
            siteSettings={siteSettings}
            isPublicStandalone={true}
            initialTool={navParams?.tool}
            onNavigateTab={(tabId, params) => {
              const norm = normalizeTabId(tabId);
              if (norm === 'tools' || norm === 'blog' || norm === 'landing' || PRODUCTION_PAGE_TABS.has(norm)) {
                handleNavigate(norm, params);
              } else {
                openAuthModal('register');
              }
            }}
            onOpenAuth={(mode) => openAuthModal(mode || 'login')}
            onShowToast={addToast}
          />
        </Suspense>
      </>
    );
  }

  // STANDALONE PUBLIC SEO PRODUCTION PAGES (About, Contact, Terms, Privacy, Refund for Unauthenticated Visitors)
  if (!isLoggedIn && PRODUCTION_PAGE_TABS.has(currentTab)) {
    return (
      <>
        <SeoHeadManager
          currentTab={currentTab}
          navParams={navParams}
          siteSettings={siteSettings}
          services={activeServices}
          blogs={blogs}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
        {isAuthOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthOpen}
              initialMode={authInitialMode}
              onClose={() => setIsAuthOpen(false)}
              onSuccessToast={(msg) => {
                addToast(msg, 'success');
                setCurrentTab('home');
              }}
            />
          </Suspense>
        )}
        <Suspense fallback={<ViewLoadingFallback />}>
          <ProductionPagesView
            page={currentTab as ProductionPageType}
            siteSettings={siteSettings}
            services={activeServices}
            onNavigateTab={(tabId, params) => {
              const norm = normalizeTabId(tabId);
              if (PRODUCTION_PAGE_TABS.has(norm) || norm === 'landing' || norm === 'blog') {
                handleNavigate(norm, params);
              } else {
                handleNavigate('landing');
                openAuthModal('login');
              }
            }}
            onOpenAuth={() => openAuthModal('login')}
            onShowToast={addToast}
            standalone={true}
          />
        </Suspense>
      </>
    );
  }

  // STANDALONE PUBLIC LANDING PAGE (ALL Unauthenticated Visitors see the Public Landing Page)
  if (!isLoggedIn) {
    return (
      <>
        <SeoHeadManager
          currentTab="landing"
          navParams={navParams}
          siteSettings={siteSettings}
          services={activeServices}
          blogs={blogs}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
        {isAuthOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthOpen}
              initialMode={authInitialMode}
              onClose={() => setIsAuthOpen(false)}
              onSuccessToast={(msg) => {
                addToast(msg, 'success');
                setCurrentTab('home');
              }}
            />
          </Suspense>
        )}
        <PublicLandingView
          services={activeServices}
          announcements={announcements}
          siteSettings={siteSettings}
          onNavigateTab={(tabId, params) => {
            const norm = normalizeTabId(tabId);
            if (PRODUCTION_PAGE_TABS.has(norm) || norm === 'landing' || norm === 'blog') {
              handleNavigate(norm, params);
            } else {
              openAuthModal('login');
            }
          }}
          onOpenAuth={(mode) => openAuthModal(mode || 'login')}
        />
      </>
    );
  }

  const activeDashboardTab = isLoggedIn && currentTab === 'landing' ? 'home' : currentTab;

  return (
    <div
      data-theme={darkMode ? 'dark' : 'light'}
      className="user-workspace-shell min-h-screen w-full max-w-[100vw] overflow-x-hidden flex selection:bg-indigo-600 selection:text-white"
    >
      <SeoHeadManager
        currentTab={activeDashboardTab}
        navParams={navParams}
        siteSettings={siteSettings}
        services={activeServices}
        blogs={blogs}
      />
      {/* Toast notifications */}
      <Toast toasts={toasts} onDismiss={removeToast} />

      {/* Auth Modal */}
      {isAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal 
            isOpen={isAuthOpen} 
            initialMode={authInitialMode}
            onClose={() => setIsAuthOpen(false)}
            onSuccessToast={(msg) => addToast(msg, 'success')}
          />
        </Suspense>
      )}

      {/* Global Command Palette (Cmd+K / Search) */}
      {isCommandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            services={activeServices}
            orders={orders}
            onNavigateTab={handleNavigate}
          />
        </Suspense>
      )}

      {/* Desktop Operational Sidebar (lg+) */}
      <Suspense fallback={null}>
        <DesktopSidebar
          currentTab={activeDashboardTab}
          onSelectTab={handleNavigate}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          collapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          ordersBadgeCount={inProgressOrderCount}
          servicesCount={activeServices.length}
          openTicketsCount={tickets.filter((t) => t.status !== 'closed').length}
        />
      </Suspense>

      {/* Main Application Shell */}
      <div className="flex-1 flex flex-col min-w-0 transition-all duration-200">
        {/* Top Utility & Mobile App Header */}
        <Suspense fallback={null}>
          <Navbar 
            onOpenAuth={() => setIsAuthOpen(true)}
            onNavigateTab={handleNavigate}
            onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
            currentTab={activeDashboardTab}
            announcements={announcements}
          />
        </Suspense>

        {/* Main Content Area */}
        <main id="main-content" className="flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 pb-32 lg:pb-12 overflow-x-hidden">
          <Suspense fallback={<ViewLoadingFallback />}>
            <div key={activeDashboardTab} className="w-full max-w-full overflow-x-hidden">
              {activeDashboardTab === 'home' && (
                <HomeView
                  onNavigateTab={handleNavigate}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  orders={orders}
                  services={activeServices}
                  announcements={announcements}
                />
              )}

              {currentTab === 'new-order' && (
                <NewOrderView
                  services={activeServices}
                  orders={orders}
                  onOrderSuccess={(id) => {
                    addToast(`অর্ডার #${id} সফলভাবে গ্রহণ করা হয়েছে!`, 'success');
                    handleNavigate('orders');
                  }}
                  onNavigateTab={handleNavigate}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  initialServiceId={navParams.serviceId}
                  initialCategory={navParams.category}
                />
              )}

              {currentTab === 'mass-order' && (
                <MassOrderView
                  services={activeServices}
                  onOrderSuccess={() => {
                    addToast('ম্যাস অর্ডার সফলভাবে প্লেস হয়েছে!', 'success');
                    handleNavigate('orders');
                  }}
                  onNavigateTab={handleNavigate}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'orders' && (
                <OrdersView
                  orders={orders}
                  refills={refills}
                  services={activeServices}
                  providers={providers}
                  onNavigateTab={handleNavigate}
                  onShowToast={addToast}
                />
              )}

              {currentTab === 'services' && (
                <ServicesView
                  services={activeServices}
                  orders={orders}
                  isLoading={servicesLoading}
                  isSyncing={isSyncingCatalog}
                  onSelectServiceForOrder={(serviceId, category) => {
                    handleNavigate('new-order', { serviceId, category });
                  }}
                  onOrderSuccess={(id) => {
                    addToast(`অর্ডার #${id} সফলভাবে গ্রহণ করা হয়েছে!`, 'success');
                    handleNavigate('orders');
                  }}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onShowToast={addToast}
                  initialPlatform={navParams.platform || navParams.category}
                  initialSearchQuery={navParams.searchQuery}
                />
              )}

              {currentTab === 'add-funds' && (
                <AddFundsView
                  payments={payments}
                  siteSettings={siteSettings}
                  coupons={coupons}
                  onShowToast={addToast}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'analytics' && (
                <AnalyticsView
                  orders={orders}
                  payments={payments}
                  onNavigateTab={handleNavigate}
                />
              )}

              {currentTab === 'affiliates' && (
                <AffiliatesView
                  coupons={coupons}
                  siteSettings={siteSettings}
                  onShowToast={addToast}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'tickets' && (
                <TicketsView
                  tickets={tickets}
                  onShowToast={addToast}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'track-order' && (
                <TrackOrderView
                  orders={orders}
                  initialOrderId={navParams.orderId}
                  onNavigateTab={handleNavigate}
                />
              )}

              {currentTab === 'api-docs' && (
                <ApiDocsView
                  services={activeServices}
                  orders={orders}
                  refills={refills}
                  onShowToast={addToast}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'profile' && (
                <ProfileView
                  onShowToast={addToast}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'menu' && (
                <MenuView
                  onNavigateTab={handleNavigate}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  siteSettings={siteSettings}
                />
              )}

              {currentTab === 'blog' && (
                <BlogView
                  blogs={blogs}
                  services={activeServices}
                  siteSettings={siteSettings}
                  userProfile={profile}
                  coupons={coupons}
                  selectedSlug={navParams?.slug || null}
                  onSelectSlug={(slug) => handleNavigate('blog', slug ? { slug } : {})}
                  onNavigate={(tabId) => handleNavigate(tabId)}
                  onSelectService={(srv) =>
                    handleNavigate('new-order', { serviceId: srv.id, category: srv.category })
                  }
                  isPublicStandalone={false}
                  onOpenAuth={() => setIsAuthOpen(true)}
                />
              )}

              {currentTab === 'tools' && (
                <FreeToolsView
                  siteSettings={siteSettings}
                  isPublicStandalone={false}
                  initialTool={navParams?.tool}
                  onNavigateTab={handleNavigate}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onShowToast={addToast}
                />
              )}

              {PRODUCTION_PAGE_TABS.has(currentTab) && (
                <ProductionPagesView
                  page={currentTab as ProductionPageType}
                  siteSettings={siteSettings}
                  services={activeServices}
                  onNavigateTab={handleNavigate}
                  onOpenAuth={() => setIsAuthOpen(true)}
                  onShowToast={addToast}
                  standalone={false}
                />
              )}
            </div>
          </Suspense>
        </main>

        {/* Native Mobile Bottom Navigation Dock (<lg) */}
        <Suspense fallback={null}>
          <BottomNav
            currentTab={currentTab}
            onSelectTab={(tabId) => handleNavigate(tabId)}
            ordersBadgeCount={inProgressOrderCount}
          />
        </Suspense>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}
