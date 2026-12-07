import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { buildWhatsAppLink, formatBRL, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig, Development, LandingPage, Property } from '../types/realestate';
import { GalleryAndVideo } from './GalleryAndVideo';
import { LeadForm } from './LeadForm';

interface LandingOfferPageProps {
  landing: LandingPage | undefined;
  properties: Property[];
  developments: Development[];
  config: BrokerConfig;
  onNavigate: (path: string) => void;
}

export function LandingOfferPage({
  landing,
  properties,
  developments,
  config,
  onNavigate,
}: LandingOfferPageProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
    if (landing) {
      document.title = `${landing.titulo} | ${config.nomeCorretor}`;
      trackAnalyticsEvent('landing_view', landing.slug, window.location.pathname);
    }
  }, [landing, config.nomeCorretor]);

  const targetProperty =
    landing?.referenciaTipo === 'imovel'
      ? properties.find((p) => p.id === landing.referenciaId && p.status === 'publicado')
      : undefined;
  const targetDevelopment =
    landing?.referenciaTipo === 'empreendimento'
      ? developments.find((d) => d.id === landing.referenciaId && d.status === 'publicado')
      : undefined;

  if (!landing || landing.status !== 'publicado' || (!targetProperty && !targetDevelopment)) {
    return (
      <main className="min-h-[75vh] pt-28 pb-20 px-5 sm:px-8 max-w-4xl mx-auto flex flex-col justify-center">
        <p className="text-xs uppercase tracking-[0.18em] text-[#8A8378]">Oferta encerrada</p>
        <h1 className="mt-3 font-display text-4xl text-[#14161A]">
          Esta página de apresentação não está publicada no momento.
        </h1>
        <div className="mt-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Ir para o portfólio
          </button>
        </div>
      </main>
    );
  }

  const fotos = targetProperty ? targetProperty.fotos : targetDevelopment!.fotos;
  const videoUrl = targetProperty ? targetProperty.videoUrl : targetDevelopment!.videoUrl;
  const videoDuracao = targetProperty ? targetProperty.videoDuracao : targetDevelopment!.videoDuracao;
  const descricao = targetProperty ? targetProperty.descricao : targetDevelopment!.descricao;
  const priceLabel = targetProperty
    ? formatBRL(targetProperty.preco, targetProperty.sobConsulta)
    : targetDevelopment!.precoAPartir && !targetDevelopment!.sobConsulta
      ? `A partir de ${formatBRL(targetDevelopment!.precoAPartir)}`
      : 'Sob consulta';

  const waUrl = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, vi a apresentação "${landing.titulo}" e gostaria de atendimento.`
  );

  return (
    <main className="pt-24 sm:pt-28 pb-24 px-5 sm:px-8 max-w-[1280px] mx-auto space-y-14">
      <div className="border-b border-[#EFE7DA] pb-8 space-y-4">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#B08D4C]">
          Apresentação Exclusiva · {config.nomeCorretor}
        </p>
        <h1 className="font-display text-4xl sm:text-6xl text-[#14161A] max-w-4xl text-balance leading-[1.05]">
          {landing.titulo}
        </h1>
        {landing.subtitulo && (
          <p className="text-base sm:text-lg text-[#8A8378] max-w-2xl leading-relaxed">
            {landing.subtitulo}
          </p>
        )}
        <div className="pt-2 flex flex-wrap items-center gap-4">
          <span className="font-display text-3xl text-[#B08D4C] tabular-nums">{priceLabel}</span>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackAnalyticsEvent('whatsapp_click', landing.slug, 'landing_page')}
              className="inline-flex items-center px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C]"
            >
              {landing.ctaTexto || 'Falar no WhatsApp'}
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          <GalleryAndVideo
            title={landing.titulo}
            fotos={fotos}
            videoUrl={videoUrl}
            videoDuracao={videoDuracao}
            config={config}
          />
          {descricao && (
            <div className="text-base text-[#14161A] leading-relaxed whitespace-pre-line border-t border-[#EFE7DA] pt-6">
              {descricao}
            </div>
          )}
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
            {landing.ctaTexto || 'Solicitar atendimento'}
          </p>
          <LeadForm
            defaultInterest="visita"
            referenciaTipo="landing"
            referenciaId={landing.id}
            referenciaTitulo={landing.titulo}
            origem={`oferta:${landing.slug}`}
            onOpenPrivacy={() => onNavigate('/privacidade')}
          />
        </aside>
      </div>
    </main>
  );
}
