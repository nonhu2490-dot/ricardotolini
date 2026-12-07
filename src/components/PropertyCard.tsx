import { useRef, useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { buildWhatsAppLink, formatBRL, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig, Property } from '../types/realestate';

interface PropertyCardProps {
  property: Property;
  config: BrokerConfig;
  onOpen: (slug: string) => void;
}

export function PropertyCard({ property, config, onOpen }: PropertyCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const sortedPhotos = [...(property.fotos || [])].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  const coverPhoto = sortedPhotos.find((f) => f.capa) || sortedPhotos[0];
  const coverSrc = coverPhoto?.publicaUrl || coverPhoto?.originalUrl || '';

  const canPlayVideoPreview =
    Boolean(property.videoUrl) &&
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handleMouseEnter = () => {
    setHovered(true);
    if (canPlayVideoPreview && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  };

  const handleMouseLeave = () => {
    setHovered(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const specs: string[] = [];
  if (property.areaConstruida) specs.push(`${property.areaConstruida} m²`);
  else if (property.areaTotal) specs.push(`${property.areaTotal} m²`);
  if (property.quartos) specs.push(`${property.quartos} quartos`);
  if (property.suites) specs.push(`${property.suites} suítes`);
  if (property.vagas) specs.push(`${property.vagas} vagas`);
  if (property.codigo) specs.push(property.codigo);

  const waUrl = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, gostaria de informações sobre o imóvel "${property.titulo}" (Cód. ${property.codigo}).`
  );

  const locationLine = [property.bairro, property.cidade].filter(Boolean).join(' · ');

  return (
    <article
      className="group flex flex-col rounded-2xl overflow-hidden bg-[#FFFDF9] border border-[#EFE7DA] transition-colors duration-300 hover:border-[#B08D4C]"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={() => onOpen(property.slug)}
        className="relative aspect-[4/5] w-full overflow-hidden bg-[#EFE7DA]/50 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B08D4C]"
      >
        {coverSrc ? (
          <img
            src={coverSrc}
            alt={property.titulo}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#EFE7DA]/40">
            <span className="font-display text-3xl text-[#8A8378] italic">
              {property.codigo || 'Imóvel'}
            </span>
            <span className="mt-2 text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
              Sem mídia de capa
            </span>
          </div>
        )}

        {canPlayVideoPreview && property.videoUrl && (
          <video
            ref={videoRef}
            src={property.videoUrl}
            muted
            loop
            playsInline
            preload="none"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
              hovered ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {property.videoUrl && (
          <span
            aria-label="Possui vídeo real"
            className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center bg-[#FAF7F1]/90 text-[#14161A] border border-[#EFE7DA]"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </span>
        )}
      </button>

      <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
            <span className="truncate">
              {locationLine || property.tipo}
            </span>
            <span className="shrink-0">{property.finalidade}</span>
          </div>

          <h3 className="mt-2 font-display text-2xl sm:text-[1.65rem] leading-tight text-[#14161A] text-balance">
            <button
              type="button"
              onClick={() => onOpen(property.slug)}
              className="text-left hover:text-[#B08D4C] transition-colors cursor-pointer"
            >
              {property.titulo}
            </button>
          </h3>

          <p className="mt-2 font-display text-xl text-[#B08D4C] tabular-nums">
            {formatBRL(property.preco, property.sobConsulta)}
          </p>
        </div>

        <div className="pt-4 border-t border-[#EFE7DA] space-y-4">
          {specs.length > 0 && (
            <p className="text-xs text-[#8A8378] tabular-nums tracking-wide truncate">
              {specs.join(' · ')}
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpen(property.slug)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ver detalhes
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackAnalyticsEvent('whatsapp_click', property.slug, 'card')}
                className="inline-flex items-center justify-center px-4 min-h-[40px] rounded-full bg-[#14161A] text-[11px] uppercase tracking-[0.16em] text-[#FAF7F1] hover:bg-[#B08D4C] transition-colors whitespace-nowrap"
              >
                WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
