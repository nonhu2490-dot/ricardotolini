import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Maximize2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatDuration } from '../lib/api';
import type { BrokerConfig, PropertyPhoto, VirtualTourType } from '../types/realestate';

interface GalleryAndVideoProps {
  title: string;
  fotos: PropertyPhoto[];
  videoUrl?: string;
  videoDuracao?: number;
  config: BrokerConfig;
  tourTipo?: VirtualTourType;
  tour360Url?: string;
  tour3dUrl?: string;
}

export function GalleryAndVideo({
  title,
  fotos,
  videoUrl,
  videoDuracao,
  config,
  tourTipo = 'nenhum',
  tour360Url,
  tour3dUrl,
}: GalleryAndVideoProps) {
  const sorted = [...(fotos || [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [muted, setMuted] = useState(true);
  const [realDuration, setRealDuration] = useState<number>(videoDuracao || 0);
  const [tourOpen, setTourOpen] = useState(false);

  // 360 panoramic drag state
  const [panX, setPanX] = useState(50);
  const [panZoom, setPanZoom] = useState(1);
  const draggingRef = useRef<{ active: boolean; startX: number; startPan: number }>({
    active: false,
    startX: 0,
    startPan: 50,
  });

  const touchStartX = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Preload next image cleanly
  useEffect(() => {
    if (sorted.length > 1) {
      const nextIdx = (activeIndex + 1) % sorted.length;
      const nextUrl = sorted[nextIdx]?.publicaUrl || sorted[nextIdx]?.originalUrl;
      if (nextUrl) {
        const img = new Image();
        img.src = nextUrl;
      }
    }
  }, [activeIndex, sorted]);

  const activePhoto = sorted[activeIndex];
  const activePhotoUrl = activePhoto?.publicaUrl || activePhoto?.originalUrl || '';

  const showWatermarkOnVideo =
    config.marcaDagua.ativa && config.logoUrl && config.logoTemTransparencia;

  const watermarkCornerClass = (() => {
    switch (config.marcaDagua.posicao) {
      case 'inferior-esquerdo':
        return 'bottom-12 left-4';
      case 'superior-direito':
        return 'top-4 right-4';
      case 'superior-esquerdo':
        return 'top-4 left-4';
      case 'centro':
        return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
      default:
        return 'bottom-12 right-4';
    }
  })();

  const hasVirtualTour =
    (tourTipo === 'fotografico' && sorted.length > 0) ||
    (tourTipo === '360' && Boolean(tour360Url)) ||
    (tourTipo === '3d' && Boolean(tour3dUrl));

  const nextSlide = () => {
    if (sorted.length === 0) return;
    setActiveIndex((i) => (i + 1) % sorted.length);
  };
  const prevSlide = () => {
    if (sorted.length === 0) return;
    setActiveIndex((i) => (i - 1 + sorted.length) % sorted.length);
  };

  return (
    <div className="space-y-6">
      {/* Real Uploaded Video First */}
      {videoUrl && (
        <div className="relative rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] overflow-hidden">
          <div className="relative aspect-video w-full bg-[#EFE7DA]/40">
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              playsInline
              autoPlay
              muted={muted}
              loop
              onLoadedMetadata={(e) => {
                const dur = (e.currentTarget as HTMLVideoElement).duration;
                if (Number.isFinite(dur) && dur > 0) setRealDuration(Math.round(dur));
              }}
              className="w-full h-full object-contain bg-[#FAF7F1]"
            />

            {showWatermarkOnVideo && (
              <img
                src={config.logoUrl}
                alt=""
                aria-hidden="true"
                className={`pointer-events-none absolute ${watermarkCornerClass} max-w-[14%] h-auto`}
                style={{ opacity: config.marcaDagua.opacidade / 100 }}
              />
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#EFE7DA] flex flex-wrap items-center justify-between gap-3 text-xs text-[#8A8378]">
            <div className="flex items-center gap-3">
              <span className="uppercase tracking-[0.16em] text-[#14161A]">Vídeo do imóvel</span>
              {realDuration > 0 && (
                <span className="tabular-nums">Duração: {formatDuration(realDuration)}</span>
              )}
              {showWatermarkOnVideo && <span>· Sobreposição no player</span>}
            </div>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-full border border-[#EFE7DA] text-[#14161A] hover:border-[#B08D4C] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{muted ? 'Ativar som' : 'Silenciar'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Photo Filmstrip Gallery */}
      {sorted.length > 0 && (
        <div className="space-y-3">
          <div
            className="relative aspect-[16/10] w-full rounded-2xl bg-[#EFE7DA]/40 border border-[#EFE7DA] overflow-hidden"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const diff = e.changedTouches[0].clientX - touchStartX.current;
              if (Math.abs(diff) > 40) {
                if (diff < 0) nextSlide();
                else prevSlide();
              }
              touchStartX.current = null;
            }}
          >
            <img
              src={activePhotoUrl}
              alt={`${title} — foto ${activeIndex + 1}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-opacity duration-300"
            />

            {sorted.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto anterior"
                  onClick={prevSlide}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center bg-[#FAF7F1]/90 border border-[#EFE7DA] text-[#14161A] hover:border-[#B08D4C] cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Próxima foto"
                  onClick={nextSlide}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center bg-[#FAF7F1]/90 border border-[#EFE7DA] text-[#14161A] hover:border-[#B08D4C] cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              {hasVirtualTour && (
                <button
                  type="button"
                  onClick={() => setTourOpen(true)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-[#FAF7F1]/95 border border-[#B08D4C] text-[#14161A] text-xs uppercase tracking-[0.16em] hover:bg-[#B08D4C] hover:text-[#FFFDF9] transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  Fazer Visita Virtual
                </button>
              )}
              <button
                type="button"
                aria-label="Ampliar galeria"
                onClick={() => {
                  setZoom(1);
                  setLightboxOpen(true);
                }}
                className="w-11 h-11 rounded-full flex items-center justify-center bg-[#FAF7F1]/95 border border-[#EFE7DA] text-[#14161A] hover:border-[#B08D4C] cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            <div className="absolute bottom-3 left-3 px-3.5 py-1.5 rounded-full bg-[#FAF7F1]/90 border border-[#EFE7DA] text-[11px] uppercase tracking-[0.16em] text-[#14161A] tabular-nums">
              {activeIndex + 1} / {sorted.length}
              {activePhoto?.ambiente ? ` · ${activePhoto.ambiente}` : ''}
            </div>
          </div>

          {sorted.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {sorted.map((foto, idx) => (
                <button
                  key={foto.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`shrink-0 w-24 h-16 rounded-xl overflow-hidden border transition-all cursor-pointer ${
                    idx === activeIndex ? 'border-[#B08D4C]' : 'border-[#EFE7DA] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={foto.publicaUrl || foto.originalUrl}
                    alt={foto.nome || `Miniatura ${idx + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxOpen && activePhotoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#FAF7F1]/98 flex flex-col justify-between p-4 sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-[#EFE7DA] pb-3">
            <span className="text-xs uppercase tracking-[0.18em] text-[#8A8378] tabular-nums">
              {title} · {activeIndex + 1} / {sorted.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Diminuir zoom"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
                className="w-11 h-11 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FFFDF9] cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Aumentar zoom"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.35).toFixed(2))))}
                className="w-11 h-11 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FFFDF9] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Fechar galeria"
                onClick={() => setLightboxOpen(false)}
                className="w-11 h-11 rounded-full flex items-center justify-center border border-[#14161A] bg-[#14161A] text-[#FAF7F1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center overflow-auto my-4">
            <img
              src={activePhotoUrl}
              alt={title}
              referrerPolicy="no-referrer"
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full max-w-full object-contain transition-transform duration-200"
            />
          </div>

          {sorted.length > 1 && (
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={prevSlide}
                className="px-6 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={nextSlide}
                className="px-6 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                Próxima
              </button>
            </div>
          )}
        </div>
      )}

      {/* Virtual Tour Modal (Photographic / 360 Real Panorama / 3D) */}
      {tourOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#FAF7F1] flex flex-col justify-between p-4 sm:p-8"
        >
          <div className="flex items-center justify-between border-b border-[#EFE7DA] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#B08D4C]">
                {tourTipo === '360'
                  ? 'Visita Virtual 360° Panorâmica'
                  : tourTipo === '3d'
                    ? 'Modelo 3D Interativo'
                    : 'Tour Fotográfico por Ambientes'}
              </p>
              <h3 className="font-display text-2xl text-[#14161A]">{title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setTourOpen(false)}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.18em] cursor-pointer"
            >
              <X className="w-4 h-4" />
              Fechar
            </button>
          </div>

          {tourTipo === '360' && tour360Url ? (
            <div className="flex-1 flex flex-col gap-3 my-4">
              <div
                className="relative flex-1 overflow-hidden rounded-2xl border border-[#EFE7DA] bg-[#EFE7DA]/30 cursor-grab active:cursor-grabbing select-none"
                onPointerDown={(e) => {
                  draggingRef.current = { active: true, startX: e.clientX, startPan: panX };
                }}
                onPointerMove={(e) => {
                  if (!draggingRef.current.active) return;
                  const delta = ((e.clientX - draggingRef.current.startX) / window.innerWidth) * 100;
                  setPanX(Math.max(0, Math.min(100, draggingRef.current.startPan - delta)));
                }}
                onPointerUp={() => {
                  draggingRef.current.active = false;
                }}
                onPointerLeave={() => {
                  draggingRef.current.active = false;
                }}
              >
                <div
                  className="w-full h-full bg-cover bg-no-repeat transition-transform duration-150"
                  style={{
                    backgroundImage: `url(${tour360Url})`,
                    backgroundPosition: `${panX}% center`,
                    transform: `scale(${panZoom})`,
                  }}
                />
                <div className="absolute bottom-4 left-4 px-4 py-1.5 rounded-full bg-[#FAF7F1]/90 border border-[#EFE7DA] text-xs text-[#14161A]">
                  Arraste horizontalmente para girar a vista panorâmica 360°
                </div>
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setPanZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  className="px-5 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.16em] cursor-pointer"
                >
                  Afastar
                </button>
                <button
                  type="button"
                  onClick={() => setPanZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
                  className="px-5 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.16em] cursor-pointer"
                >
                  Aproximar
                </button>
              </div>
            </div>
          ) : tourTipo === '3d' && tour3dUrl ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border border-[#EFE7DA] bg-[#FFFDF9] p-8 my-4 text-center space-y-4">
              <p className="font-display text-2xl text-[#14161A]">Arquivo 3D vinculado</p>
              <p className="text-sm text-[#8A8378] max-w-md">
                Este imóvel possui modelo espacial real cadastrado ({tour3dUrl.split('/').pop()}).
              </p>
              <a
                href={tour3dUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-7 py-3 rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em]"
              >
                Abrir arquivo 3D
              </a>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-4 my-4 min-h-0">
              <div className="relative flex-1 min-h-0 rounded-2xl border border-[#EFE7DA] bg-[#FFFDF9] flex items-center justify-center overflow-hidden">
                <img
                  src={activePhotoUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
                {activePhoto?.ambiente && (
                  <span className="absolute top-4 left-4 px-4 py-1.5 rounded-full bg-[#FAF7F1]/95 border border-[#EFE7DA] text-xs uppercase tracking-[0.18em]">
                    {activePhoto.ambiente}
                  </span>
                )}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {sorted.map((foto, idx) => (
                  <button
                    key={foto.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`shrink-0 px-3 py-2 rounded-xl border text-left cursor-pointer ${
                      idx === activeIndex ? 'border-[#B08D4C] bg-[#FFFDF9]' : 'border-[#EFE7DA] bg-[#FAF7F1]'
                    }`}
                  >
                    <img
                      src={foto.publicaUrl || foto.originalUrl}
                      alt={foto.ambiente || `Ambiente ${idx + 1}`}
                      className="w-24 h-14 object-cover mb-1.5"
                    />
                    <span className="block text-[10px] uppercase tracking-[0.16em] text-[#14161A] truncate max-w-[96px]">
                      {foto.ambiente || `Foto ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
