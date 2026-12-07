import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { buildWhatsAppLink, formatBRL, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig, Development, Property } from '../types/realestate';
import { LeadForm } from './LeadForm';
import { PropertyCard } from './PropertyCard';

interface PublicSiteProps {
  config: BrokerConfig;
  properties: Property[];
  developments: Development[];
  onNavigate: (path: string) => void;
}

interface HeroSlide {
  id: string;
  imageUrl: string;
  locationLabel: string;
  titleLabel: string;
  priceLabel?: string;
  targetUrl?: string;
  isDefaultShowcase: boolean;
}

const RIO_CLARO_SHOWCASE_SLIDES: HeroSlide[] = [
  {
    id: 'showcase-rc-facade',
    imageUrl: '/src/assets/images/rio_claro_estate_facade_1796677766894.jpg',
    locationLabel: 'Rio Claro, SP',
    titleLabel: 'Residência contemporânea em condomínio arborizado',
    isDefaultShowcase: true,
  },
  {
    id: 'showcase-rc-veranda',
    imageUrl: '/src/assets/images/rio_claro_pool_veranda_1796677766415.jpg',
    locationLabel: 'Rio Claro, SP',
    titleLabel: 'Área gourmet integrada com deck em travertino',
    isDefaultShowcase: true,
  },
  {
    id: 'showcase-rc-living',
    imageUrl: '/src/assets/images/rio_claro_living_double_height_1796677767241.jpg',
    locationLabel: 'Rio Claro, SP',
    titleLabel: 'Living com pé-direito amplo e iluminação natural',
    isDefaultShowcase: true,
  },
  {
    id: 'showcase-rc-courtyard',
    imageUrl: '/src/assets/images/rio_claro_architectural_courtyard_1796677767940.jpg',
    locationLabel: 'Rio Claro, SP',
    titleLabel: 'Arquitetura autoral em pedra natural e madeira',
    isDefaultShowcase: true,
  },
];

const DEFAULT_BROKER_PORTRAIT =
  'https://i.postimg.cc/Dzdf7m3M/5519991437900-s-whatsapp-net-A5D538C2DBA7255255068FF26126F440.jpg';
const BROKER_PORTRAIT_FALLBACK = '/assets/corretor-ricardo-tolini.jpg';

export function PublicSite({ config, properties, developments, onNavigate }: PublicSiteProps) {
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  const [isMobile, setIsMobile] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState<Record<string, boolean>>({});
  const [brokerPhotoError, setBrokerPhotoError] = useState(false);

  useEffect(() => {
    setBrokerPhotoError(false);
  }, [config.fotoCorretorUrl]);

  // Real catalog filters
  const [searchText, setSearchText] = useState('');
  const [filterPurpose, setFilterPurpose] = useState('todos');
  const [filterType, setFilterType] = useState('todos');
  const [filterCity, setFilterCity] = useState('todas');
  const [filterNeighborhood, setFilterNeighborhood] = useState('todos');
  const [filterBedrooms, setFilterBedrooms] = useState('0');
  const [filterSuites, setFilterSuites] = useState('0');
  const [filterParking, setFilterParking] = useState('0');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'ordem' | 'preco-asc' | 'preco-desc' | 'area-desc' | 'recentes'>('ordem');
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  useEffect(() => {
    trackAnalyticsEvent('page_view', '/', document.referrer || 'direto');
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const publishedProperties = useMemo(
    () => properties.filter((p) => p.status === 'publicado'),
    [properties]
  );
  const publishedDevelopments = useMemo(
    () => developments.filter((d) => d.status === 'publicado'),
    [developments]
  );

  // Build dynamic hero slides: ONLY registered properties/developments photos once available;
  // falls back to Rio Claro, SP showcase photos ONLY when zero registered photos exist.
  const heroSlides = useMemo<HeroSlide[]>(() => {
    const registered: HeroSlide[] = [];

    for (const p of publishedProperties) {
      const sortedFotos = [...(p.fotos || [])].sort((a, b) => {
        if (a.capa && !b.capa) return -1;
        if (!a.capa && b.capa) return 1;
        return (a.ordem ?? 0) - (b.ordem ?? 0);
      });
      for (const foto of sortedFotos) {
        const src = foto.publicaUrl || foto.originalUrl;
        if (!src) continue;
        registered.push({
          id: `${p.id}-${foto.id}`,
          imageUrl: src,
          locationLabel: [p.bairro, p.cidade].filter(Boolean).join(' · ') || p.tipo,
          titleLabel: p.titulo,
          priceLabel: formatBRL(p.preco, p.sobConsulta),
          targetUrl: `/imovel/${p.slug}`,
          isDefaultShowcase: false,
        });
      }
    }

    if (registered.length === 0) {
      for (const d of publishedDevelopments) {
        const sortedFotos = [...(d.fotos || [])].sort((a, b) => {
          if (a.capa && !b.capa) return -1;
          if (!a.capa && b.capa) return 1;
          return (a.ordem ?? 0) - (b.ordem ?? 0);
        });
        for (const foto of sortedFotos) {
          const src = foto.publicaUrl || foto.originalUrl;
          if (!src) continue;
          registered.push({
            id: `${d.id}-${foto.id}`,
            imageUrl: src,
            locationLabel: [d.bairro, d.cidade].filter(Boolean).join(' · ') || 'Empreendimento',
            titleLabel: d.nome,
            priceLabel:
              d.precoAPartir && !d.sobConsulta
                ? `A partir de ${formatBRL(d.precoAPartir)}`
                : 'Sob consulta',
            targetUrl: `/empreendimento/${d.slug}`,
            isDefaultShowcase: false,
          });
        }
      }
    }

    return registered.length > 0 ? registered : RIO_CLARO_SHOWCASE_SLIDES;
  }, [publishedProperties, publishedDevelopments]);

  useEffect(() => {
    if (activeSlideIndex >= heroSlides.length) {
      setActiveSlideIndex(0);
    }
  }, [heroSlides.length, activeSlideIndex]);

  // Automatic smooth crossfade timer for Hero slideshow
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  const activeHeroVideo = isMobile
    ? config.heroVideoMobileUrl || config.heroVideoDesktopUrl
    : config.heroVideoDesktopUrl || config.heroVideoMobileUrl;

  useEffect(() => {
    if (!activeHeroVideo || !heroVideoRef.current) return;
    heroVideoRef.current.play().catch(() => setAutoplayBlocked(true));
  }, [activeHeroVideo]);

  useEffect(() => {
    const videos = Array.from(document.querySelectorAll('video[data-autopause="true"]')) as HTMLVideoElement[];
    if (videos.length === 0 || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const vid = entry.target as HTMLVideoElement;
          if (!entry.isIntersecting && !vid.paused) {
            vid.pause();
          } else if (entry.isIntersecting && vid.paused && !autoplayBlocked) {
            vid.play().catch(() => {});
          }
        });
      },
      { threshold: 0.1 }
    );
    videos.forEach((v) => observer.observe(v));
    return () => observer.disconnect();
  }, [activeHeroVideo, autoplayBlocked]);

  const featuredItems = useMemo(() => {
    const featProps = publishedProperties
      .filter((p) => p.destaque)
      .map((p) => ({
        kind: 'imovel' as const,
        id: p.id,
        slug: p.slug,
        title: p.titulo,
        subtitle: [p.bairro, p.cidade].filter(Boolean).join(' · ') || p.tipo,
        price: formatBRL(p.preco, p.sobConsulta),
        cover: (p.fotos?.find((f) => f.capa) || p.fotos?.[0])?.publicaUrl || p.fotos?.[0]?.originalUrl || '',
        url: `/imovel/${p.slug}`,
      }));
    const featDevs = publishedDevelopments
      .filter((d) => d.destaque)
      .map((d) => ({
        kind: 'empreendimento' as const,
        id: d.id,
        slug: d.slug,
        title: d.nome,
        subtitle: [d.bairro, d.cidade].filter(Boolean).join(' · ') || 'Empreendimento',
        price: d.precoAPartir && !d.sobConsulta ? `A partir de ${formatBRL(d.precoAPartir)}` : 'Sob consulta',
        cover: (d.fotos?.find((f) => f.capa) || d.fotos?.[0])?.publicaUrl || d.fotos?.[0]?.originalUrl || '',
        url: `/empreendimento/${d.slug}`,
      }));
    return [...featProps, ...featDevs];
  }, [publishedProperties, publishedDevelopments]);

  const signatureProperty = useMemo(
    () =>
      publishedProperties.find(
        (p) => p.destaque && p.fotos && p.fotos.length > 0
      ),
    [publishedProperties]
  );

  const neighborhoods = useMemo(() => {
    const map = new Map<string, { bairro: string; cidade: string; count: number; cover: string }>();
    for (const p of publishedProperties) {
      if (!p.bairro) continue;
      const key = `${p.bairro.toLowerCase()}|${(p.cidade || '').toLowerCase()}`;
      const cover =
        (p.fotos?.find((f) => f.capa) || p.fotos?.[0])?.publicaUrl ||
        p.fotos?.[0]?.originalUrl ||
        '';
      const prev = map.get(key);
      if (!prev) {
        map.set(key, { bairro: p.bairro, cidade: p.cidade || '', count: 1, cover });
      } else {
        prev.count += 1;
        if (!prev.cover && cover) prev.cover = cover;
      }
    }
    return Array.from(map.values());
  }, [publishedProperties]);

  const availableCities = useMemo(
    () => Array.from(new Set(publishedProperties.map((p) => p.cidade).filter(Boolean))).sort(),
    [publishedProperties]
  );
  const availableNeighborhoods = useMemo(
    () => Array.from(new Set(publishedProperties.map((p) => p.bairro).filter(Boolean))).sort(),
    [publishedProperties]
  );

  const filteredProperties = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const minBeds = Number(filterBedrooms) || 0;
    const minSuites = Number(filterSuites) || 0;
    const minParking = Number(filterParking) || 0;
    const maxP = Number(maxPrice) || 0;

    const result = publishedProperties.filter((p) => {
      if (filterPurpose !== 'todos' && p.finalidade !== filterPurpose) return false;
      if (filterType !== 'todos' && p.tipo !== filterType) return false;
      if (filterCity !== 'todas' && p.cidade !== filterCity) return false;
      if (filterNeighborhood !== 'todos' && p.bairro !== filterNeighborhood) return false;
      if (minBeds > 0 && (p.quartos || 0) < minBeds) return false;
      if (minSuites > 0 && (p.suites || 0) < minSuites) return false;
      if (minParking > 0 && (p.vagas || 0) < minParking) return false;
      if (maxP > 0 && p.preco && p.preco > maxP) return false;
      if (q) {
        const hay = `${p.titulo} ${p.codigo} ${p.bairro} ${p.cidade} ${p.descricao}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'preco-asc') {
      return [...result].sort((a, b) => (a.preco || Number.MAX_SAFE_INTEGER) - (b.preco || Number.MAX_SAFE_INTEGER));
    }
    if (sortBy === 'preco-desc') {
      return [...result].sort((a, b) => (b.preco || 0) - (a.preco || 0));
    }
    if (sortBy === 'area-desc') {
      return [...result].sort((a, b) => (b.areaConstruida || b.areaTotal || 0) - (a.areaConstruida || a.areaTotal || 0));
    }
    if (sortBy === 'recentes') {
      return [...result].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return [...result].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  }, [
    publishedProperties,
    searchText,
    filterPurpose,
    filterType,
    filterCity,
    filterNeighborhood,
    filterBedrooms,
    filterSuites,
    filterParking,
    maxPrice,
    sortBy,
  ]);

  // Native browser scrolling ensures zero lag across mobile & desktop.

  const waGeneral = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, gostaria de agendar um atendimento reservado.`
  );

  const manifestoText =
    config.bio?.trim() ||
    config.textoInstitucional?.trim() ||
    'Assessoria imobiliária conduzida com critério, transparência documental e atendimento pessoal direto do início à escritura.';

  const manifestoWords = manifestoText.split(/\s+/);
  const currentSlide = heroSlides[activeSlideIndex] || heroSlides[0];
  const creciLabel = config.creci || '122.471-F';

  const hasFiltersActive =
    searchText ||
    filterPurpose !== 'todos' ||
    filterType !== 'todos' ||
    filterCity !== 'todas' ||
    filterNeighborhood !== 'todos' ||
    filterBedrooms !== '0' ||
    filterSuites !== '0' ||
    filterParking !== '0' ||
    maxPrice !== '';

  const resetFilters = () => {
    setSearchText('');
    setFilterPurpose('todos');
    setFilterType('todos');
    setFilterCity('todas');
    setFilterNeighborhood('todos');
    setFilterBedrooms('0');
    setFilterSuites('0');
    setFilterParking('0');
    setMaxPrice('');
    setSortBy('ordem');
  };

  return (
    <div className="bg-[var(--bg-ivory)] text-[var(--text-ink)]">
      {/* 1. HERO ARQUITETÔNICO AMERICANO COM CARROSSEL DE FOTOS NO FUNDO */}
      <section
        id="hero-section"
        className="relative min-h-[92vh] flex flex-col justify-between pt-28 pb-10 px-5 sm:px-8 overflow-hidden border-b border-[var(--border-sand)]"
      >
        {/* Background Media Layer: Registered Properties Photos (priority), or Hero Video, or Rio Claro SP Showcase */}
        <div className="absolute inset-0 z-0 overflow-hidden bg-[#FAF7F1]">
          {activeHeroVideo ? (
            <video
              ref={heroVideoRef}
              data-autopause="true"
              src={activeHeroVideo}
              poster={config.heroPosterUrl || currentSlide?.imageUrl}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            heroSlides.map((slide, idx) => {
              const nextIdx = (activeSlideIndex + 1) % heroSlides.length;
              const shouldRender = idx === activeSlideIndex || idx === nextIdx;
              if (!shouldRender) return null;

              const isActive = idx === activeSlideIndex;
              const failed = heroImgFailed[slide.id];
              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                    isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  {!failed ? (
                    <img
                      src={slide.imageUrl}
                      alt={`${slide.titleLabel} — ${slide.locationLabel}`}
                      decoding="async"
                      fetchPriority={isActive ? 'high' : 'low'}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setHeroImgFailed((prev) => ({ ...prev, [slide.id]: true }))
                      }
                      className={`w-full h-full object-cover ${
                        isActive ? 'animate-ken-burns' : ''
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#FAF7F1] via-[#EFE7DA] to-[#FAF7F1]" />
                  )}
                </div>
              );
            })
          )}

          {/* Measured dual-scrim guaranteeing WCAG AA contrast on sunlit architecture while keeping Light Ivory aesthetic */}
          <div className="absolute inset-0 z-[2] bg-gradient-to-b from-[#FAF7F1]/86 via-[#FAF7F1]/48 to-[#FAF7F1]/94" />
          <div className="absolute inset-0 z-[2] bg-gradient-to-r from-[#FAF7F1]/82 via-[#FAF7F1]/42 to-transparent" />
        </div>

        {/* Play fallback button if browser blocks hero video autoplay */}
        {activeHeroVideo && autoplayBlocked && (
          <button
            type="button"
            onClick={() => {
              heroVideoRef.current?.play().catch(() => {});
              setAutoplayBlocked(false);
            }}
            className="relative z-20 self-end inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FAF7F1]/92 border border-[#EFE7DA] text-xs uppercase tracking-[0.18em] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Reproduzir entrada
          </button>
        )}

        {/* Monumental American Luxury Brokerage Hero Framing */}
        <div className="relative z-10 max-w-[1380px] w-full mx-auto flex-1 flex flex-col justify-center py-8 sm:py-12">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] uppercase tracking-[0.22em] text-[#14161A] mb-6">
            <span>Assessoria Imobiliária Privada</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#14161A]">CRECI {creciLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#8A8378]">
              {config.cidadeRegioes ||
                (!currentSlide?.isDefaultShowcase && currentSlide?.locationLabel
                  ? currentSlide.locationLabel
                  : 'Rio Claro, SP')}
            </span>
          </div>

          <h1 className="font-display text-[clamp(3.2rem,9vw,8rem)] leading-[0.94] tracking-tight text-[#14161A] text-balance max-w-6xl">
            {config.nomeCorretor.split(' ')[0]}{' '}
            <span className="italic font-normal text-[#B08D4C]">
              {config.nomeCorretor.split(' ').slice(1).join(' ')}
            </span>
          </h1>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-t border-[#14161A]/15 pt-8">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-sm sm:text-base text-[#14161A]/90 max-w-xl leading-relaxed font-medium">
                {config.textoInstitucional?.trim() ||
                  'Consultoria imobiliária de alto padrão com seleção criteriosa, apresentação em vídeo real e negociação conduzida diretamente pelo corretor.'}
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center justify-center px-7 min-h-[48px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Agendar visita privada
                </button>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center gap-2 px-6 min-h-[48px] rounded-full border border-[#14161A]/25 bg-[#FFFDF9]/95 text-xs uppercase tracking-[0.18em] text-[#14161A] hover:border-[#B08D4C] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Explorar portfólio
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Active Hero Slide Architectural Navigator Bar */}
            {!activeHeroVideo && currentSlide && (
              <div className="lg:col-span-6 lg:flex lg:justify-end">
                <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9]/96 border border-[#EFE7DA] p-4 sm:p-5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#B08D4C] font-semibold">
                      {currentSlide.isDefaultShowcase ? 'Vitrine Arquitetônica' : 'Imóvel em Carteira'}
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378] tabular-nums">
                      {String(activeSlideIndex + 1).padStart(2, '0')} /{' '}
                      {String(heroSlides.length).padStart(2, '0')}
                    </span>
                  </div>

                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#8A8378]">
                      {currentSlide.locationLabel}
                    </p>
                    <p className="mt-0.5 font-display text-xl sm:text-2xl text-[#14161A] truncate">
                      {currentSlide.titleLabel}
                    </p>
                    {currentSlide.priceLabel && (
                      <p className="mt-0.5 font-display text-lg text-[#B08D4C] tabular-nums">
                        {currentSlide.priceLabel}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#EFE7DA] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Foto anterior"
                        onClick={() =>
                          setActiveSlideIndex(
                            (prev) => (prev - 1 + heroSlides.length) % heroSlides.length
                          )
                        }
                        className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FAF7F1] text-[#14161A] hover:border-[#B08D4C] transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Próxima foto"
                        onClick={() =>
                          setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length)
                        }
                        className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FAF7F1] text-[#14161A] hover:border-[#B08D4C] transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <div className="hidden sm:flex items-center gap-1.5 ml-2">
                        {heroSlides.slice(0, 6).map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-label={`Selecionar slide ${idx + 1}`}
                            onClick={() => setActiveSlideIndex(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === activeSlideIndex
                                ? 'w-6 bg-[#B08D4C]'
                                : 'w-2 bg-[#EFE7DA] hover:bg-[#8A8378]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {currentSlide.targetUrl ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(currentSlide.targetUrl!)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-[11px] uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] whitespace-nowrap cursor-pointer"
                      >
                        Ver imóvel
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-[11px] uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] whitespace-nowrap cursor-pointer"
                      >
                        Consultar região
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="relative z-10 max-w-[1380px] w-full mx-auto flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#8A8378]">
          <span>
            {config.nomeCorretor} · CRECI {creciLabel}
          </span>
          <span>Role para explorar</span>
        </div>
      </section>

      {/* EDITORIAL ARCHITECTURAL RIBBON DIVIDER */}
      <div
        aria-hidden="true"
        className="border-b border-[#EFE7DA] bg-[#FFFDF9] overflow-hidden py-3.5 select-none"
      >
        <div className="flex whitespace-nowrap animate-marquee text-[11px] uppercase tracking-[0.24em] text-[#8A8378]">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8">
              <span className="text-[#14161A]">Imóveis Tolini</span>
              <span className="text-[#B08D4C]">·</span>
              <span>{config.nomeCorretor}</span>
              <span className="text-[#B08D4C]">·</span>
              <span className="text-[#14161A]">CRECI {creciLabel}</span>
              <span className="text-[#B08D4C]">·</span>
              <span>Seu Sonho, Nosso Compromisso</span>
              <span className="text-[#B08D4C]">·</span>
              <span>Atendimento Reservado Direto</span>
              <span className="text-[#B08D4C]">·</span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. MANIFESTO EDITORIAL */}
      <section
        id="manifesto-section"
        className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)]"
      >
        <div className="max-w-[1220px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-3 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
              01 · Visão Editorial
            </p>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-stone)]">
              CRECI {creciLabel}
            </p>
          </div>
          <p className="lg:col-span-9 font-display text-3xl sm:text-5xl lg:text-[3.35rem] leading-[1.15] text-balance">
            {manifestoWords.map((word, idx) => (
              <span key={idx} className="manifesto-word inline-block mr-[0.28em]">
                {word}
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* 3. COLEÇÃO EM DESTAQUE (RAIL HORIZONTAL LEVE E RESPONSIVO — SOMENTE SE HOUVER DESTAQUE PUBLICADO) */}
      {featuredItems.length > 0 && (
        <section className="py-20 sm:py-28 px-5 sm:px-8 border-b border-[var(--border-sand)] overflow-hidden bg-[#FFFDF9]">
          <div className="max-w-[1380px] mx-auto mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                02 · Seleção em Destaque
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl text-[var(--text-ink)]">
                Imóveis <span className="italic text-[var(--accent-gold)]">selecionados</span>
              </h2>
            </div>
            <span className="text-xs uppercase tracking-[0.18em] text-[var(--text-stone)] tabular-nums">
              {featuredItems.length} {featuredItems.length === 1 ? 'destaque' : 'destaques'}
            </span>
          </div>

          <div className="max-w-[1380px] mx-auto flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4">
            {featuredItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.url)}
                className="luxury-card snap-start shrink-0 w-[84vw] sm:w-[400px] lg:w-[420px] rounded-2xl overflow-hidden text-left group bg-[var(--bg-ivory)] border border-[var(--border-sand)] hover:border-[var(--accent-gold)] cursor-pointer"
              >
                <div className="relative aspect-[4/5] overflow-hidden bg-[#EFE7DA]/40">
                  {item.cover ? (
                    <img
                      src={item.cover}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display text-4xl text-[var(--text-stone)] italic">
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                  )}
                  <span className="absolute top-4 left-4 rounded-full font-display text-2xl text-[var(--accent-gold)] bg-[#FAF7F1]/92 px-3.5 py-1 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="p-6 space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--text-stone)] truncate">
                    {item.subtitle}
                  </p>
                  <h3 className="font-display text-2xl text-[var(--text-ink)] truncate">{item.title}</h3>
                  <p className="font-display text-xl text-[var(--accent-gold)] tabular-nums">{item.price}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. PORTFÓLIO DE IMÓVEIS COM BUSCA, TABS SEGMENTADOS E FILTROS REAIS */}
      <section id="portfolio" className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)]">
        <div className="max-w-[1380px] mx-auto space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[var(--border-sand)] pb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                Portfólio Selecionado
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-6xl text-[var(--text-ink)] text-balance">
                Acervo de <span className="italic text-[var(--accent-gold)]">Imóveis</span>
              </h2>
            </div>

            {publishedProperties.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                {/* Interactive Rounded Segmented Purpose Tabs */}
                <div className="inline-flex items-center p-1 rounded-full bg-[#FFFDF9] border border-[#EFE7DA]">
                  {[
                    { key: 'todos', label: 'Todos' },
                    { key: 'venda', label: 'Venda' },
                    { key: 'aluguel', label: 'Aluguel' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilterPurpose(tab.key)}
                      className={`px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.16em] whitespace-nowrap transition-colors cursor-pointer ${
                        filterPurpose === tab.key
                          ? 'bg-[#14161A] text-[#FAF7F1]'
                          : 'text-[#8A8378] hover:text-[#14161A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[230px] flex-1 sm:flex-initial">
                  <Search className="w-4 h-4 text-[var(--text-stone)] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Buscar por título, bairro ou código"
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-[#FFFDF9] border border-[var(--border-sand)] text-sm focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFiltersExpanded((f) => !f)}
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[var(--border-sand)] bg-[#FFFDF9] text-xs uppercase tracking-[0.16em] cursor-pointer hover:border-[var(--accent-gold)] whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Filtros
                </button>
              </div>
            )}
          </div>

          {publishedProperties.length > 0 && filtersExpanded && (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[var(--border-sand)] p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <select
                  aria-label="Finalidade"
                  value={filterPurpose}
                  onChange={(e) => setFilterPurpose(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="todos">Todas as finalidades</option>
                  <option value="venda">Venda</option>
                  <option value="aluguel">Aluguel</option>
                  <option value="temporada">Temporada</option>
                </select>

                <select
                  aria-label="Tipo de imóvel"
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="todos">Todos os tipos</option>
                  <option value="casa">Casa</option>
                  <option value="apartamento">Apartamento</option>
                  <option value="cobertura">Cobertura</option>
                  <option value="terreno">Terreno</option>
                  <option value="comercial">Comercial</option>
                  <option value="rural">Rural</option>
                </select>

                <select
                  aria-label="Cidade"
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="todas">Todas as cidades</option>
                  {availableCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>

                <select
                  aria-label="Bairro"
                  value={filterNeighborhood}
                  onChange={(e) => setFilterNeighborhood(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="todos">Todos os bairros</option>
                  {availableNeighborhoods.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>

                <select
                  aria-label="Quartos mínimos"
                  value={filterBedrooms}
                  onChange={(e) => setFilterBedrooms(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="0">Quartos (qualquer)</option>
                  <option value="1">1+ quartos</option>
                  <option value="2">2+ quartos</option>
                  <option value="3">3+ quartos</option>
                  <option value="4">4+ quartos</option>
                </select>

                <select
                  aria-label="Suítes mínimas"
                  value={filterSuites}
                  onChange={(e) => setFilterSuites(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="0">Suítes (qualquer)</option>
                  <option value="1">1+ suítes</option>
                  <option value="2">2+ suítes</option>
                  <option value="3">3+ suítes</option>
                </select>

                <select
                  aria-label="Vagas mínimas"
                  value={filterParking}
                  onChange={(e) => setFilterParking(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                >
                  <option value="0">Vagas (qualquer)</option>
                  <option value="1">1+ vagas</option>
                  <option value="2">2+ vagas</option>
                  <option value="3">3+ vagas</option>
                </select>

                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Valor máximo (R$)"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--border-sand)]">
                <div className="flex items-center gap-3">
                  <span className="text-xs uppercase tracking-[0.16em] text-[var(--text-stone)]">Ordenar:</span>
                  <select
                    aria-label="Ordenar resultados"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="min-h-[40px] px-4 rounded-full bg-[var(--bg-ivory)] border border-[var(--border-sand)] text-xs uppercase tracking-[0.14em]"
                  >
                    <option value="ordem">Ordem destacada</option>
                    <option value="preco-asc">Menor valor</option>
                    <option value="preco-desc">Maior valor</option>
                    <option value="area-desc">Maior área</option>
                    <option value="recentes">Mais recentes</option>
                  </select>
                </div>

                {hasFiltersActive && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>
          )}

          {publishedProperties.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[var(--border-sand)] p-10 sm:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                  Atendimento Privado · CRECI {creciLabel}
                </p>
                <h3 className="font-display text-3xl sm:text-4xl text-[var(--text-ink)] text-balance">
                  Novas propriedades estão em preparação para exibição pública.
                </h3>
                <p className="text-sm sm:text-base text-[var(--text-stone)] max-w-xl leading-relaxed">
                  Compartilhe diretamente com {config.nomeCorretor} o perfil de imóvel desejado
                  para receber atendimento sob medida e opções fora do catálogo público.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                {waGeneral && (
                  <a
                    href={waGeneral}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAnalyticsEvent('whatsapp_click', 'empty_portfolio', 'portfolio')}
                    className="inline-flex items-center px-6 min-h-[48px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors whitespace-nowrap"
                  >
                    Falar no WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center px-6 min-h-[48px] rounded-full border border-[var(--border-sand)] text-xs uppercase tracking-[0.18em] hover:border-[var(--accent-gold)] cursor-pointer whitespace-nowrap"
                >
                  Solicitar busca
                </button>
              </div>
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[var(--border-sand)] p-10 text-center space-y-4">
              <h3 className="font-display text-3xl text-[var(--text-ink)]">
                Nenhum imóvel encontrado com estes critérios.
              </h3>
              <p className="text-sm text-[var(--text-stone)]">
                Ajuste os filtros aplicados para visualizar outras opções disponíveis.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-7 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredProperties.map((item) => (
                <PropertyCard
                  key={item.id}
                  property={item}
                  config={config}
                  onOpen={(slug) => onNavigate(`/imovel/${slug}`)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. PADRÃO AMERICANO DE ASSESSORIA PRIVADA (COMPASS / SOTHEBY'S EDITORIAL PILLARS) */}
      <section
        id="assessoria"
        className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)] bg-[#FFFDF9]"
      >
        <div className="max-w-[1380px] mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--border-sand)] pb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                Padrão Private Client
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl text-[var(--text-ink)] text-balance">
                Assessoria Imobiliária <span className="italic text-[var(--accent-gold)]">Sob Medida</span>
              </h2>
            </div>
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-stone)]">
              Condução pessoal · CRECI {creciLabel}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 rounded-2xl overflow-hidden border border-[var(--border-sand)] bg-[var(--bg-ivory)] divide-y md:divide-y-0 md:divide-x divide-[var(--border-sand)]">
            {[
              {
                num: '01',
                title: 'Seleção Arquitetônica',
                desc: 'Seleção criteriosa de imóveis alinhados ao perfil de moradia, localização e liquidez patrimonial.',
              },
              {
                num: '02',
                title: 'Mídia Real e Transparência',
                desc: 'Vídeos reais em alta definição, fotografia detalhada e informações objetivas antes da visita.',
              },
              {
                num: '03',
                title: 'Negociação Direta',
                desc: `Interlocução pessoal com ${config.nomeCorretor} (CRECI ${creciLabel}) da análise inicial à proposta.`,
              },
              {
                num: '04',
                title: 'Discrição e Segurança',
                desc: 'Agendamentos reservados e acompanhamento completo na conferência documental até a assinatura.',
              },
            ].map((pillar) => (
              <div key={pillar.num} className="p-8 space-y-4">
                <span className="font-display text-3xl text-[var(--accent-gold)] tabular-nums block">
                  {pillar.num}
                </span>
                <h3 className="font-display text-2xl text-[var(--text-ink)] leading-snug">
                  {pillar.title}
                </h3>
                <p className="text-sm text-[var(--text-stone)] leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. EMPREENDIMENTOS PUBLICADOS */}
      <section id="empreendimentos" className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)]">
        <div className="max-w-[1380px] mx-auto space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-sand)] pb-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                Lançamentos e Projetos
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl text-[var(--text-ink)]">
                Empreendimentos
              </h2>
            </div>
          </div>

          {publishedDevelopments.length === 0 ? (
            <div className="p-8 sm:p-12 rounded-2xl border border-[var(--border-sand)] bg-[#FFFDF9] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2">
                <p className="font-display text-2xl text-[var(--text-ink)]">
                  Empreendimentos em preparação
                </p>
                <p className="text-sm text-[var(--text-stone)]">
                  Os lançamentos e condomínios selecionados aparecerão aqui assim que forem publicados.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="px-6 min-h-[44px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.18em] whitespace-nowrap cursor-pointer hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors"
              >
                Receber novidades
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {publishedDevelopments.map((dev) => {
                const cover =
                  (dev.fotos?.find((f) => f.capa) || dev.fotos?.[0])?.publicaUrl ||
                  dev.fotos?.[0]?.originalUrl ||
                  '';
                return (
                  <article
                    key={dev.id}
                    className="luxury-card group rounded-2xl overflow-hidden bg-[#FFFDF9] border border-[var(--border-sand)] hover:border-[var(--accent-gold)] flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(`/empreendimento/${dev.slug}`)}
                      className="aspect-[16/10] w-full overflow-hidden bg-[#EFE7DA]/40 cursor-pointer"
                    >
                      {cover ? (
                        <img
                          src={cover}
                          alt={dev.nome}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-display text-3xl text-[var(--text-stone)] italic">
                          {dev.nome}
                        </div>
                      )}
                    </button>
                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[var(--text-stone)]">
                          <span>{[dev.bairro, dev.cidade].filter(Boolean).join(' · ') || 'Empreendimento'}</span>
                          <span>
                            {dev.statusObra === 'lancamento'
                              ? 'Lançamento'
                              : dev.statusObra === 'em_obras'
                                ? 'Em obras'
                                : 'Pronto'}
                          </span>
                        </div>
                        <h3 className="mt-2 font-display text-3xl text-[var(--text-ink)]">{dev.nome}</h3>
                        {dev.entregaPrevista && (
                          <p className="mt-1 text-xs text-[var(--text-stone)]">
                            Previsão de entrega: {dev.entregaPrevista}
                          </p>
                        )}
                      </div>
                      <div className="pt-4 border-t border-[var(--border-sand)] flex items-center justify-between gap-4">
                        <span className="font-display text-xl text-[var(--accent-gold)] tabular-nums">
                          {dev.precoAPartir && !dev.sobConsulta
                            ? `A partir de ${formatBRL(dev.precoAPartir)}`
                            : 'Sob consulta'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/empreendimento/${dev.slug}`)}
                          className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.16em] cursor-pointer hover:border-[#B08D4C] hover:text-[var(--accent-gold)] transition-colors"
                        >
                          Conhecer projeto
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 7. IMÓVEL ASSINATURA (SOMENTE COM DESTAQUE COM MÍDIA REAL) */}
      {signatureProperty && (
        <section className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)] bg-[#FFFDF9]">
          <div className="max-w-[1380px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 aspect-[4/3] rounded-2xl overflow-hidden bg-[#EFE7DA]/40 border border-[var(--border-sand)]">
              <img
                src={
                  (signatureProperty.fotos.find((f) => f.capa) || signatureProperty.fotos[0])
                    .publicaUrl || signatureProperty.fotos[0].originalUrl
                }
                alt={signatureProperty.titulo}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-5 space-y-6">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                Imóvel Assinatura
              </p>
              <h2 className="font-display text-4xl sm:text-5xl text-[var(--text-ink)] leading-tight text-balance">
                {signatureProperty.titulo}
              </h2>
              <p className="font-display text-3xl text-[var(--accent-gold)] tabular-nums">
                {formatBRL(signatureProperty.preco, signatureProperty.sobConsulta)}
              </p>
              {signatureProperty.descricao && (
                <p className="text-sm sm:text-base text-[var(--text-stone)] line-clamp-4 leading-relaxed">
                  {signatureProperty.descricao}
                </p>
              )}
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(`/imovel/${signatureProperty.slug}`)}
                  className="px-7 min-h-[48px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                >
                  Abrir ficha completa
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 8. BAIRROS EM CAPÍTULOS (SOMENTE COM BAIRROS REAIS PUBLICADOS) */}
      {neighborhoods.length > 0 && (
        <section className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)]">
          <div className="max-w-[1380px] mx-auto space-y-10">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                Regiões em Carteira
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl text-[var(--text-ink)]">
                Bairros disponíveis
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {neighborhoods.map((nb, idx) => (
                <button
                  key={`${nb.bairro}-${nb.cidade}`}
                  type="button"
                  onClick={() => {
                    setFilterNeighborhood(nb.bairro);
                    setFiltersExpanded(true);
                    document.getElementById('portfolio')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="luxury-card group rounded-2xl text-left bg-[#FFFDF9] border border-[var(--border-sand)] hover:border-[var(--accent-gold)] cursor-pointer overflow-hidden"
                >
                  {nb.cover && (
                    <div className="aspect-[16/10] overflow-hidden bg-[#EFE7DA]/40">
                      <img
                        src={nb.cover}
                        alt={nb.bairro}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                  )}
                  <div className="p-6 flex items-end justify-between gap-4">
                    <div>
                      <span className="font-display text-2xl text-[var(--accent-gold)] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="mt-1 font-display text-2xl text-[var(--text-ink)]">{nb.bairro}</h3>
                      {nb.cidade && <p className="text-xs text-[var(--text-stone)]">{nb.cidade}</p>}
                    </div>
                    <span className="text-xs uppercase tracking-[0.16em] text-[var(--text-stone)] tabular-nums">
                      {nb.count} {nb.count === 1 ? 'imóvel' : 'imóveis'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 9. SOBRE O CORRETOR */}
      <section id="sobre" className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)] bg-[#FFFDF9]">
        <div className="max-w-[1380px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-[var(--border-sand)] bg-[var(--bg-ivory)] shadow-sm">
              <div className="aspect-[699/800] w-full overflow-hidden bg-[#14161A]/5">
                <img
                  src={
                    brokerPhotoError
                      ? BROKER_PORTRAIT_FALLBACK
                      : config.fotoCorretorUrl || DEFAULT_BROKER_PORTRAIT
                  }
                  alt={`${config.nomeCorretor} — ${config.nomeComercial}`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBrokerPhotoError(true)}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="px-5 py-4 bg-[#FAF7F1] border-t border-[var(--border-sand)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-ink)] font-semibold">
                    {config.nomeCorretor}
                  </p>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-stone)]">
                    Imóveis Tolini · Atendimento Direto
                  </p>
                </div>
                <span className="text-xs uppercase tracking-[0.18em] font-semibold text-[var(--accent-gold)] tabular-nums">
                  CRECI {creciLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3 border-b border-[var(--border-sand)] pb-6">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-gold)] font-medium">
                Sobre o Corretor · Imóveis Tolini
              </p>
              <h2 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.06] text-[var(--text-ink)] text-balance">
                {config.nomeCorretor}{' '}
                <span className="block sm:inline italic font-normal text-[var(--accent-gold)] text-3xl sm:text-4xl">
                  — Seu sonho, nosso compromisso
                </span>
              </h2>
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--text-stone)]">
                Corretor de Imóveis Titular <span aria-hidden="true">·</span>{' '}
                <strong className="text-[#14161A]">CRECI {creciLabel}</strong>
                {config.cidadeRegioes ? ` · ${config.cidadeRegioes}` : ' · Rio Claro, SP e Região'}
              </p>
            </div>

            {config.bio ? (
              <div className="text-base text-[var(--text-ink)] leading-relaxed max-w-2xl whitespace-pre-line">
                {config.bio}
              </div>
            ) : (
              <div className="space-y-4 text-base text-[var(--text-stone)] leading-relaxed max-w-2xl">
                <p>
                  À frente da <strong className="text-[var(--text-ink)] font-medium">Imóveis Tolini</strong>,{' '}
                  <strong className="text-[var(--text-ink)] font-medium">{config.nomeCorretor}</strong> (CRECI{' '}
                  {creciLabel}) conduz cada negociação de forma pessoal, reservada e transparente — unindo visão
                  estratégica de mercado, olhar arquitetônico e atenção genuína aos objetivos de cada família ou investidor.
                </p>
                <p>
                  Da seleção criteriosa de residências, condomínios fechados e investimentos imobiliários em Rio Claro, SP
                  e região à conferência documental minuciosa, cada etapa é acompanhada diretamente pelo corretor
                  responsável para garantir segurança jurídica, discrição nas visitas e tranquilidade até a escritura.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl border border-[var(--border-sand)] bg-[var(--bg-ivory)] p-4 space-y-1.5">
                <span className="font-display text-xl text-[var(--accent-gold)] tabular-nums">01</span>
                <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-ink)] font-semibold">
                  Avaliação Presencial
                </h3>
                <p className="text-xs text-[var(--text-stone)] leading-relaxed">
                  Avaliação real de planta, acabamento, localização e potencial de valorização antes da apresentação.
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-sand)] bg-[var(--bg-ivory)] p-4 space-y-1.5">
                <span className="font-display text-xl text-[var(--accent-gold)] tabular-nums">02</span>
                <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-ink)] font-semibold">
                  Negociação Direta
                </h3>
                <p className="text-xs text-[var(--text-stone)] leading-relaxed">
                  Interlocução clara e conduzida pessoalmente entre compradores e proprietários, sem intermediários dispersos.
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-sand)] bg-[var(--bg-ivory)] p-4 space-y-1.5">
                <span className="font-display text-xl text-[var(--accent-gold)] tabular-nums">03</span>
                <h3 className="text-xs uppercase tracking-[0.16em] text-[var(--text-ink)] font-semibold">
                  Segurança Documental
                </h3>
                <p className="text-xs text-[var(--text-stone)] leading-relaxed">
                  Suporte atento na conferência de certidões, matrícula, contratos e trâmites cartoriais completos.
                </p>
              </div>
            </div>

            {config.assinaturaUrl && (
              <div className="pt-1">
                <img
                  src={config.assinaturaUrl}
                  alt={`Assinatura de ${config.nomeCorretor}`}
                  referrerPolicy="no-referrer"
                  className="h-14 w-auto object-contain"
                />
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              {waGeneral && (
                <a
                  href={waGeneral}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackAnalyticsEvent('whatsapp_click', 'sobre_corretor', 'sobre')}
                  className="inline-flex items-center gap-2 px-7 min-h-[46px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors whitespace-nowrap"
                >
                  Falar com {config.nomeCorretor.split(' ')[0]}
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="inline-flex items-center px-6 min-h-[46px] rounded-full border border-[var(--border-sand)] bg-[var(--bg-ivory)] text-xs uppercase tracking-[0.18em] text-[var(--text-ink)] hover:border-[var(--accent-gold)] transition-colors whitespace-nowrap cursor-pointer"
              >
                Agendar atendimento privado
              </button>
            </div>

            <div className="pt-4 border-t border-[var(--border-sand)] flex flex-wrap gap-6 text-xs uppercase tracking-[0.18em]">
              {config.telefonePublico && (
                <a
                  href={`tel:${config.telefonePublico.replace(/\D/g, '')}`}
                  className="editorial-link py-2 tabular-nums"
                >
                  {config.telefonePublico}
                </a>
              )}
              {config.telefoneSecundario && (
                <a
                  href={`tel:${config.telefoneSecundario.replace(/\D/g, '')}`}
                  className="editorial-link py-2 tabular-nums"
                >
                  {config.telefoneSecundario}
                </a>
              )}
              {config.emailPublico && (
                <a href={`mailto:${config.emailPublico}`} className="editorial-link py-2">
                  {config.emailPublico}
                </a>
              )}
              {config.instagramUrl && (
                <a
                  href={config.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-link py-2"
                >
                  Instagram {config.instagramHandle || ''}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 10. DIFERENCIAIS E DEPOIMENTOS REAIS (SOMENTE QUANDO CADASTRADOS NO ADMIN) */}
      {(config.diferenciais?.length > 0 || config.depoimentos?.some((d) => d.autorizado)) && (
        <section className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)]">
          <div className="max-w-[1380px] mx-auto space-y-16">
            {config.diferenciais?.length > 0 && (
              <div className="space-y-8">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                  Diferenciais de Atendimento
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {config.diferenciais.map((dif, idx) => (
                    <div key={dif.id} className="rounded-2xl p-6 border border-[var(--border-sand)] bg-[#FFFDF9] space-y-3">
                      <span className="font-display text-2xl text-[var(--accent-gold)] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="font-display text-2xl text-[var(--text-ink)]">{dif.titulo}</h3>
                      <p className="text-sm text-[var(--text-stone)] leading-relaxed">{dif.descricao}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {config.depoimentos?.some((d) => d.autorizado) && (
              <div className="space-y-8 border-t border-[var(--border-sand)] pt-12">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                  Depoimentos Autorizados
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {config.depoimentos
                    .filter((d) => d.autorizado)
                    .map((dep) => (
                      <blockquote
                        key={dep.id}
                        className="rounded-2xl p-8 border border-[var(--border-sand)] bg-[#FFFDF9] space-y-4"
                      >
                        <p className="font-display text-2xl italic text-[var(--text-ink)] leading-snug">
                          “{dep.depoimento}”
                        </p>
                        <footer className="text-xs uppercase tracking-[0.16em] text-[var(--text-stone)]">
                          {dep.nome}
                          {dep.contexto ? ` · ${dep.contexto}` : ''}
                        </footer>
                      </blockquote>
                    ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 11. VISITA PRIVADA EM 3 PASSOS + ATENDIMENTO */}
      <section id="atendimento" className="py-24 sm:py-32 px-5 sm:px-8 border-b border-[var(--border-sand)]">
        <div className="max-w-[1380px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
                Atendimento Reservado · CRECI {creciLabel}
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl text-[var(--text-ink)] text-balance">
                Visita privada em três passos
              </h2>
            </div>

            <ol className="space-y-6 border-t border-[var(--border-sand)] pt-6">
              <li className="flex gap-4 border-b border-[var(--border-sand)] pb-5">
                <span className="font-display text-2xl text-[var(--accent-gold)] tabular-nums">01</span>
                <div>
                  <h3 className="font-display text-2xl text-[var(--text-ink)]">Escolha o imóvel</h3>
                  <p className="mt-1 text-sm text-[var(--text-stone)]">
                    Analise o vídeo real, as fotos e as especificações diretamente no portfólio.
                  </p>
                </div>
              </li>
              <li className="flex gap-4 border-b border-[var(--border-sand)] pb-5">
                <span className="font-display text-2xl text-[var(--accent-gold)] tabular-nums">02</span>
                <div>
                  <h3 className="font-display text-2xl text-[var(--text-ink)]">Fale com o corretor</h3>
                  <p className="mt-1 text-sm text-[var(--text-stone)]">
                    Alinhe perfil, condições e disponibilidade diretamente com {config.nomeCorretor}.
                  </p>
                </div>
              </li>
              <li className="flex gap-4 pb-2">
                <span className="font-display text-2xl text-[var(--accent-gold)] tabular-nums">03</span>
                <div>
                  <h3 className="font-display text-2xl text-[var(--text-ink)]">Visita agendada com discrição</h3>
                  <p className="mt-1 text-sm text-[var(--text-stone)]">
                    Atendimento presencial com horário reservado e acompanhamento integral.
                  </p>
                </div>
              </li>
            </ol>

            {waGeneral && (
              <div>
                <a
                  href={waGeneral}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackAnalyticsEvent('whatsapp_click', 'atendimento', 'section_10')}
                  className="inline-flex items-center px-7 min-h-[48px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.18em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors"
                >
                  Conversar pelo WhatsApp
                </a>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <LeadForm
              defaultInterest="visita"
              origem="home:atendimento"
              onOpenPrivacy={() => onNavigate('/privacidade')}
            />
          </div>
        </div>
      </section>

      {/* 12. CTA FINAL CLARO */}
      <section className="py-24 sm:py-32 px-5 sm:px-8 bg-[#FFFDF9] text-center">
        <div className="max-w-3xl mx-auto space-y-6">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            {config.nomeComercial} · CRECI {creciLabel}
          </p>
          <h2 className="font-display text-4xl sm:text-6xl text-[var(--text-ink)] text-balance leading-tight">
            Pronto para conversar sobre seu próximo imóvel?
          </h2>
          <div className="pt-4 flex flex-wrap justify-center gap-4">
            {waGeneral && (
              <a
                href={waGeneral}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackAnalyticsEvent('whatsapp_click', 'cta_final', 'cta_final')}
                className="inline-flex items-center px-7 min-h-[48px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors"
              >
                Iniciar conversa no WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() =>
                document.getElementById('atendimento')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center px-7 min-h-[48px] rounded-full border border-[var(--border-sand)] text-xs uppercase tracking-[0.18em] hover:border-[var(--accent-gold)] cursor-pointer"
            >
              Enviar mensagem
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
