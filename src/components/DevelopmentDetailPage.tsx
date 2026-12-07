import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { buildWhatsAppLink, formatBRL, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig, Development } from '../types/realestate';
import { GalleryAndVideo } from './GalleryAndVideo';
import { LeadForm } from './LeadForm';

interface DevelopmentDetailPageProps {
  development: Development | undefined;
  config: BrokerConfig;
  onNavigate: (path: string) => void;
}

const STAGE_LABEL: Record<Development['statusObra'], string> = {
  lancamento: 'Lançamento',
  em_obras: 'Em obras',
  pronto: 'Pronto para morar',
};

export function DevelopmentDetailPage({
  development,
  config,
  onNavigate,
}: DevelopmentDetailPageProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
    if (development) {
      document.title = `${development.nome} | ${config.nomeCorretor}`;
      trackAnalyticsEvent('development_view', development.slug, window.location.pathname);
    }
  }, [development, config.nomeCorretor]);

  if (!development) {
    return (
      <main className="min-h-[75vh] pt-28 pb-20 px-5 sm:px-8 max-w-4xl mx-auto flex flex-col justify-center">
        <p className="text-xs uppercase tracking-[0.18em] text-[#8A8378]">Indisponível</p>
        <h1 className="mt-3 font-display text-4xl text-[#14161A]">
          Empreendimento não encontrado ou fora de exibição.
        </h1>
        <div className="mt-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>
        </div>
      </main>
    );
  }

  const waUrl = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, gostaria de receber a apresentação do empreendimento "${development.nome}".`
  );

  return (
    <main className="pt-24 sm:pt-28 pb-24 px-5 sm:px-8 max-w-[1380px] mx-auto space-y-14">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE7DA] pb-5">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.18em] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao site
        </button>

        {waUrl && (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackAnalyticsEvent('whatsapp_click', development.slug, 'development_detail')}
            className="inline-flex items-center px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C]"
          >
            Falar no WhatsApp
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-10">
          <GalleryAndVideo
            title={development.nome}
            fotos={development.fotos}
            videoUrl={development.videoUrl}
            videoDuracao={development.videoDuracao}
            config={config}
          />

          {development.descricao && (
            <section className="space-y-4 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Apresentação</p>
              <div className="space-y-4 text-base text-[#14161A] leading-relaxed max-w-2xl whitespace-pre-line">
                {development.descricao}
              </div>
            </section>
          )}

          {development.tipologias && development.tipologias.length > 0 && (
            <section className="space-y-4 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Tipologias</p>
              <div className="overflow-x-auto border border-[#EFE7DA] bg-[#FFFDF9]">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EFE7DA] text-[10px] uppercase tracking-[0.18em] text-[#8A8378]">
                      <th className="py-3.5 px-4 font-medium">Planta</th>
                      <th className="py-3.5 px-4 font-medium">Quartos</th>
                      <th className="py-3.5 px-4 font-medium">Suítes</th>
                      <th className="py-3.5 px-4 font-medium">Área</th>
                      <th className="py-3.5 px-4 font-medium">A partir de</th>
                    </tr>
                  </thead>
                  <tbody>
                    {development.tipologias.map((t) => (
                      <tr key={t.id} className="border-b border-[#EFE7DA]/70 last:border-b-0 tabular-nums">
                        <td className="py-3.5 px-4 font-medium text-[#14161A]">{t.nomePlanta}</td>
                        <td className="py-3.5 px-4 text-[#8A8378]">{t.quartos ?? '—'}</td>
                        <td className="py-3.5 px-4 text-[#8A8378]">{t.suites ?? '—'}</td>
                        <td className="py-3.5 px-4 text-[#8A8378]">
                          {t.areaPrivativa ? `${t.areaPrivativa} m²` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-[#B08D4C]">
                          {formatBRL(t.precoAPartir, t.sobConsulta)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {development.diferenciais && development.diferenciais.length > 0 && (
            <section className="space-y-4 border-t border-[#EFE7DA] pt-8">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">Diferenciais</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {development.diferenciais.map((dif, idx) => (
                  <li key={idx} className="py-2 border-b border-[#EFE7DA] text-sm text-[#14161A]">
                    {dif}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-8 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
              <span>{[development.bairro, development.cidade].filter(Boolean).join(' · ') || 'Empreendimento'}</span>
              <span>{STAGE_LABEL[development.statusObra]}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[#14161A] leading-tight">
              {development.nome}
            </h1>
            {development.construtora && (
              <p className="text-xs uppercase tracking-[0.16em] text-[#8A8378]">
                Incorporação: {development.construtora}
              </p>
            )}
            <p className="pt-2 font-display text-2xl text-[#B08D4C] tabular-nums">
              {development.precoAPartir && !development.sobConsulta
                ? `A partir de ${formatBRL(development.precoAPartir)}`
                : 'Valores sob consulta'}
            </p>
            {development.entregaPrevista && (
              <p className="text-xs text-[#8A8378] border-t border-[#EFE7DA] pt-4">
                Entrega prevista: <strong className="text-[#14161A]">{development.entregaPrevista}</strong>
              </p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
              Atendimento direto · {config.nomeCorretor} (CRECI {config.creci || '122.471-F'})
            </p>
            <LeadForm
              defaultInterest="empreendimento"
              referenciaTipo="empreendimento"
              referenciaId={development.id}
              referenciaTitulo={development.nome}
              origem={`empreendimento:${development.slug}`}
              onOpenPrivacy={() => onNavigate('/privacidade')}
            />
          </div>
        </aside>
      </div>
    </main>
  );
}
