import { useEffect } from 'react';
import { ArrowLeft, MapPin, Share2 } from 'lucide-react';
import { buildWhatsAppLink, formatBRL, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig, Property } from '../types/realestate';
import { GalleryAndVideo } from './GalleryAndVideo';
import { LeadForm } from './LeadForm';
import { PropertyCard } from './PropertyCard';

interface PropertyDetailPageProps {
  property: Property | undefined;
  allPublished: Property[];
  config: BrokerConfig;
  onNavigate: (path: string) => void;
}

export function PropertyDetailPage({
  property,
  allPublished,
  config,
  onNavigate,
}: PropertyDetailPageProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
    if (property) {
      document.title = `${property.titulo} | ${config.nomeCorretor}`;
      trackAnalyticsEvent('property_view', property.slug, window.location.pathname);
    }
  }, [property, config.nomeCorretor]);

  if (!property) {
    return (
      <main className="min-h-[75vh] pt-28 pb-20 px-5 sm:px-8 max-w-4xl mx-auto flex flex-col justify-center">
        <p className="text-xs uppercase tracking-[0.18em] text-[#8A8378]">Indisponível</p>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl text-[#14161A]">
          Imóvel não encontrado ou fora de exibição.
        </h1>
        <p className="mt-4 text-sm text-[#8A8378]">
          Este registro pode ter sido removido ou ocultado do catálogo público.
        </p>
        <div className="mt-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao portfólio
          </button>
        </div>
      </main>
    );
  }

  const waUrl = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, tenho interesse no imóvel "${property.titulo}" (Código ${property.codigo}).`
  );

  const similar = allPublished
    .filter((p) => p.id !== property.id)
    .filter((p) => (property.bairro && p.bairro === property.bairro) || p.tipo === property.tipo)
    .slice(0, 3);

  const specRows: Array<{ label: string; value: string }> = [
    { label: 'Código', value: property.codigo },
    { label: 'Finalidade', value: property.finalidade },
    { label: 'Tipo', value: property.tipo },
  ];
  if (property.areaConstruida) specRows.push({ label: 'Área construída', value: `${property.areaConstruida} m²` });
  if (property.areaTotal) specRows.push({ label: 'Área total', value: `${property.areaTotal} m²` });
  if (property.quartos !== undefined) specRows.push({ label: 'Quartos', value: String(property.quartos) });
  if (property.suites !== undefined) specRows.push({ label: 'Suítes', value: String(property.suites) });
  if (property.banheiros !== undefined) specRows.push({ label: 'Banheiros', value: String(property.banheiros) });
  if (property.vagas !== undefined) specRows.push({ label: 'Vagas', value: String(property.vagas) });
  if (property.condominio) specRows.push({ label: 'Condomínio', value: formatBRL(property.condominio) });
  if (property.iptu) specRows.push({ label: 'IPTU', value: formatBRL(property.iptu) });

  const handleShare = async () => {
    trackAnalyticsEvent('share_click', property.slug, 'property_detail');
    if (navigator.share) {
      try {
        await navigator.share({ title: property.titulo, url: window.location.href });
        return;
      } catch {
        // fallback clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // ignore
    }
  };

  return (
    <main className="pt-24 sm:pt-28 pb-24 px-5 sm:px-8 max-w-[1380px] mx-auto space-y-16">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE7DA] pb-5">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.18em] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao portfólio
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C] cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Compartilhar
          </button>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackAnalyticsEvent('whatsapp_click', property.slug, 'property_detail')}
              className="inline-flex items-center px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors"
            >
              WhatsApp direto
            </a>
          )}
        </div>
      </div>

      {/* Main layout: Media + Editorial Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-10">
          <GalleryAndVideo
            title={property.titulo}
            fotos={property.fotos}
            videoUrl={property.videoUrl}
            videoDuracao={property.videoDuracao}
            config={config}
            tourTipo={property.tourTipo}
            tour360Url={property.tour360Url}
            tour3dUrl={property.tour3dUrl}
          />

          {property.descricao && (
            <section className="space-y-4 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Descrição</p>
              <div className="space-y-4 text-base text-[#14161A] leading-relaxed max-w-2xl whitespace-pre-line">
                {property.descricao}
              </div>
            </section>
          )}

          {property.diferenciais && property.diferenciais.length > 0 && (
            <section className="space-y-4 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Diferenciais</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {property.diferenciais.map((dif, idx) => (
                  <li key={idx} className="py-2 border-b border-[#EFE7DA] text-sm text-[#14161A]">
                    {dif}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {property.plantas && property.plantas.length > 0 && (
            <section className="space-y-4 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Plantas e documentos</p>
              <div className="flex flex-wrap gap-3">
                {property.plantas.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-3 rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C]"
                  >
                    {doc.nome}
                  </a>
                ))}
              </div>
            </section>
          )}

          {property.exibirMapa && property.enderecoPublico && (
            <section className="space-y-3 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Localização autorizada</p>
              <div className="p-5 rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] flex items-center gap-3 text-sm text-[#14161A]">
                <MapPin className="w-4 h-4 text-[#B08D4C] shrink-0" />
                <span>{property.enderecoPublico}</span>
              </div>
            </section>
          )}
        </div>

        {/* Sticky Sidebar: Price, Specs & Lead Form */}
        <aside className="lg:col-span-5 space-y-8 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
                {[property.bairro, property.cidade].filter(Boolean).join(' · ') || property.tipo}
              </p>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl text-[#14161A] text-balance leading-tight">
                {property.titulo}
              </h1>
              <p className="mt-4 font-display text-3xl text-[#B08D4C] tabular-nums">
                {formatBRL(property.preco, property.sobConsulta)}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#EFE7DA] pt-5">
              {specRows.map((row) => (
                <div key={row.label} className="border-b border-[#EFE7DA]/70 pb-2.5">
                  <dt className="text-[10px] uppercase tracking-[0.18em] text-[#8A8378]">{row.label}</dt>
                  <dd className="mt-1 text-sm font-medium text-[#14161A] capitalize tabular-nums">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
              Agendar visita privada · {config.nomeCorretor} (CRECI {config.creci || '122.471-F'})
            </p>
            <LeadForm
              defaultInterest="visita"
              referenciaTipo="imovel"
              referenciaId={property.id}
              referenciaTitulo={`${property.titulo} (${property.codigo})`}
              origem={`imovel:${property.slug}`}
              onOpenPrivacy={() => onNavigate('/privacidade')}
            />
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similar.length > 0 && (
        <section className="border-t border-[#EFE7DA] pt-16 space-y-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Opções relacionadas</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl text-[#14161A]">Imóveis semelhantes</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {similar.map((item) => (
              <PropertyCard
                key={item.id}
                property={item}
                config={config}
                onOpen={(slug) => onNavigate(`/imovel/${slug}`)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
