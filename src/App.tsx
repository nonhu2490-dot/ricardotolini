import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  fetchConfig,
  fetchDevelopments,
  fetchLandingPages,
  fetchProperties,
  getAuthEmail,
  verifyAdminSession,
} from './lib/api';
import {
  createInitialBrokerConfig,
  LIGHT_THEMES,
  type BrokerConfig,
  type Development,
  type LandingPage,
  type Property,
} from './types/realestate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Preloader } from './components/Preloader';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { FloatingConciergeAndSocial } from './components/FloatingConciergeAndSocial';
import { PublicSite } from './components/PublicSite';

const PropertyDetailPage = lazy(() =>
  import('./components/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage }))
);
const DevelopmentDetailPage = lazy(() =>
  import('./components/DevelopmentDetailPage').then((m) => ({ default: m.DevelopmentDetailPage }))
);
const LandingOfferPage = lazy(() =>
  import('./components/LandingOfferPage').then((m) => ({ default: m.LandingOfferPage }))
);
const PrivacyPage = lazy(() =>
  import('./components/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const AdminLogin = lazy(() =>
  import('./components/admin/AdminLogin').then((m) => ({ default: m.AdminLogin }))
);
const AdminPanel = lazy(() =>
  import('./components/admin/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);

function RouteFallback() {
  return (
    <div className="min-h-[70vh] bg-[#FAF7F1] flex items-center justify-center px-6">
      <div className="w-8 h-8 rounded-full border-2 border-[#EFE7DA] border-t-[#B08D4C] animate-spin" />
    </div>
  );
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [config, setConfig] = useState<BrokerConfig>(() => createInitialBrokerConfig());
  const [storageMode, setStorageMode] = useState<string>('local-dev');
  const [properties, setProperties] = useState<Property[]>([]);
  const [developments, setDevelopments] = useState<Development[]>([]);
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [adminEmail, setAdminEmail] = useState<string | null>(() => getAuthEmail());

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const [cfgRes, props, devs, lps] = await Promise.all([
        fetchConfig(),
        fetchProperties(false),
        fetchDevelopments(false),
        fetchLandingPages(false),
      ]);
      if (cfgRes?.config) {
        setConfig(cfgRes.config);
        setStorageMode(cfgRes.storageMode);
      }
      setProperties(props);
      setDevelopments(devs);
      setLandingPages(lps);
    } catch {
      // Keep safe initial config
    }
  }, []);

  useEffect(() => {
    loadPublicCatalog();
    if (getAuthEmail()) {
      verifyAdminSession().then((s) => {
        if (s.authenticated && s.email) {
          setAdminEmail(s.email);
        } else {
          setAdminEmail(null);
        }
      });
    }
  }, [loadPublicCatalog]);

  // Apply active Light Theme CSS variables dynamically
  useEffect(() => {
    const palette =
      config.temaCustom || LIGHT_THEMES[config.tema] || LIGHT_THEMES['luxo-contemporaneo'];
    const root = document.documentElement;
    root.style.setProperty('--bg-ivory', palette.corFundo);
    root.style.setProperty('--bg-surface', palette.corSuperficie);
    root.style.setProperty('--border-sand', palette.corBorda);
    root.style.setProperty('--text-ink', palette.corTexto);
    root.style.setProperty('--accent-gold', palette.corDestaque);
    root.style.setProperty('--text-stone', palette.corPedra);
    root.style.setProperty('--font-display', `'${palette.fonteTitulo}', Georgia, serif`);
    root.style.setProperty('--font-body', `'${palette.fonteTexto}', system-ui, sans-serif`);
  }, [config]);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdminRoute) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          {adminEmail ? (
            <AdminPanel
              adminEmail={adminEmail}
              config={config}
              storageMode={storageMode}
              onConfigUpdated={setConfig}
              onCatalogChanged={loadPublicCatalog}
              onLogout={() => setAdminEmail(null)}
              onNavigate={navigate}
            />
          ) : (
            <AdminLogin
              config={config}
              onSuccess={(email) => setAdminEmail(email)}
              onNavigate={navigate}
            />
          )}
        </Suspense>
      </ErrorBoundary>
    );
  }

  const renderPublicView = () => {
    if (pathname.startsWith('/imovel/')) {
      const slug = decodeURIComponent(pathname.replace('/imovel/', '').split('/')[0]);
      const prop = properties.find((p) => p.slug === slug);
      return (
        <Suspense fallback={<RouteFallback />}>
          <PropertyDetailPage
            property={prop}
            allPublished={properties}
            config={config}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }

    if (pathname.startsWith('/empreendimento/')) {
      const slug = decodeURIComponent(pathname.replace('/empreendimento/', '').split('/')[0]);
      const dev = developments.find((d) => d.slug === slug);
      return (
        <Suspense fallback={<RouteFallback />}>
          <DevelopmentDetailPage development={dev} config={config} onNavigate={navigate} />
        </Suspense>
      );
    }

    if (pathname.startsWith('/oferta/')) {
      const slug = decodeURIComponent(pathname.replace('/oferta/', '').split('/')[0]);
      const lp = landingPages.find((l) => l.slug === slug);
      return (
        <Suspense fallback={<RouteFallback />}>
          <LandingOfferPage
            landing={lp}
            properties={properties}
            developments={developments}
            config={config}
            onNavigate={navigate}
          />
        </Suspense>
      );
    }

    if (pathname === '/privacidade') {
      return (
        <Suspense fallback={<RouteFallback />}>
          <PrivacyPage config={config} onNavigate={navigate} />
        </Suspense>
      );
    }

    return (
      <PublicSite
        config={config}
        properties={properties}
        developments={developments}
        onNavigate={navigate}
      />
    );
  };

  return (
    <ErrorBoundary>
      <Preloader brokerName={config.nomeCorretor} creci={config.creci} />
      <Navbar
        config={config}
        hasDevelopments={developments.some((d) => d.status === 'publicado')}
        onNavigate={navigate}
        onVisitClick={() => {
          if (pathname !== '/') {
            navigate('/');
            window.setTimeout(() => {
              document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' });
            }, 120);
          } else {
            document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' });
          }
        }}
      />
      {renderPublicView()}
      <Footer config={config} onNavigate={navigate} />
      <FloatingConciergeAndSocial
        config={config}
        properties={properties}
        developments={developments}
        onNavigate={navigate}
      />
    </ErrorBoundary>
  );
}
