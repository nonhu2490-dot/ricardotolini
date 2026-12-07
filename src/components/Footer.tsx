import { Lock } from 'lucide-react';
import { buildWhatsAppLink, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig } from '../types/realestate';

interface FooterProps {
  config: BrokerConfig;
  onNavigate: (path: string) => void;
}

export function Footer({ config, onNavigate }: FooterProps) {
  const waUrl = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, gostaria de conversar sobre imóveis.`
  );

  const secondaryDigits = (config.telefoneSecundario || '').replace(/\D/g, '');
  const waSecondaryUrl =
    secondaryDigits.length >= 10
      ? `https://wa.me/${secondaryDigits.startsWith('55') ? secondaryDigits : `55${secondaryDigits}`}?text=${encodeURIComponent(`Olá ${config.nomeCorretor}, gostaria de conversar sobre imóveis.`)}`
      : null;

  return (
    <footer className="bg-[#FAF7F1] border-t border-[#EFE7DA] text-[#14161A]">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-14 pb-28 sm:pt-16 md:pb-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#EFE7DA]">
          <div className="md:col-span-5 space-y-4">
            <img
              src={config.logoUrl || '/assets/logo-imoveis-tolini.svg'}
              alt={config.nomeComercial}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-16 sm:h-20 w-auto object-contain"
            />
            <p className="font-display text-2xl sm:text-3xl text-[#14161A]">{config.nomeCorretor}</p>
            <p className="text-xs uppercase tracking-[0.18em] text-[#8A8378]">
              Corretor de Imóveis{config.creci ? ` · CRECI ${config.creci}` : ''}
            </p>
            {config.cidadeRegioes && (
              <p className="text-sm text-[#8A8378]">{config.cidadeRegioes}</p>
            )}
          </div>

          <div className="md:col-span-4 space-y-3 text-sm">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-3">
              Contato direto & WhatsApp
            </p>
            {config.telefonePublico && (
              <p className="flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${config.telefonePublico.replace(/\D/g, '')}`}
                  className="hover:text-[#B08D4C] transition-colors tabular-nums"
                >
                  {config.telefonePublico}
                </a>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAnalyticsEvent('whatsapp_click', 'footer_primary', 'footer')}
                    className="inline-flex items-center px-3.5 py-1 rounded-full border border-[#B08D4C]/45 bg-[#FFFDF9] text-[11px] uppercase tracking-[0.14em] text-[#B08D4C] hover:bg-[#B08D4C] hover:text-[#FFFDF9] transition-colors whitespace-nowrap"
                  >
                    WhatsApp
                  </a>
                )}
              </p>
            )}
            {config.telefoneSecundario && (
              <p className="flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${secondaryDigits}`}
                  className="hover:text-[#B08D4C] transition-colors tabular-nums"
                >
                  {config.telefoneSecundario}
                </a>
                {waSecondaryUrl && (
                  <a
                    href={waSecondaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAnalyticsEvent('whatsapp_click', 'footer_secondary', 'footer')}
                    className="inline-flex items-center px-3.5 py-1 rounded-full border border-[#B08D4C]/45 bg-[#FFFDF9] text-[11px] uppercase tracking-[0.14em] text-[#B08D4C] hover:bg-[#B08D4C] hover:text-[#FFFDF9] transition-colors whitespace-nowrap"
                  >
                    WhatsApp
                  </a>
                )}
              </p>
            )}
            {config.emailPublico && (
              <p>
                <a
                  href={`mailto:${config.emailPublico}`}
                  className="hover:text-[#B08D4C] transition-colors"
                >
                  {config.emailPublico}
                </a>
              </p>
            )}
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-3">Links</p>
            {config.instagramUrl && (
              <p>
                <a
                  href={config.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#B08D4C] transition-colors"
                >
                  Instagram {config.instagramHandle || ''}
                </a>
              </p>
            )}
            <p>
              <a
                href="/privacidade"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/privacidade');
                }}
                className="hover:text-[#B08D4C] transition-colors"
              >
                Política de Privacidade
              </a>
            </p>
          </div>
        </div>

        {/* Bottom bar with rounded Painel Admin button centered in the middle */}
        <div className="pt-8 grid grid-cols-1 md:grid-cols-3 items-center gap-5 text-xs text-[#8A8378]">
          <p className="text-center md:text-left">
            © {new Date().getFullYear()} {config.nomeComercial}. Seu sonho, nosso compromisso.
          </p>

          <div className="flex justify-center">
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/admin');
              }}
              className="inline-flex items-center justify-center gap-2 px-7 min-h-[46px] rounded-full border border-[#B08D4C] bg-[#FFFDF9] text-xs font-medium uppercase tracking-[0.18em] text-[#14161A] hover:bg-[#14161A] hover:text-[#FAF7F1] hover:border-[#14161A] transition-colors shadow-xs whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#B08D4C]" />
              Painel Admin
            </a>
          </div>

          <p className="text-center md:text-right uppercase tracking-[0.16em]">
            CRECI {config.creci || '122.471-F'}
          </p>
        </div>
      </div>
    </footer>
  );
}
