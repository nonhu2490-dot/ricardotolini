import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { BrokerConfig } from '../types/realestate';

interface NavbarProps {
  config: BrokerConfig;
  onNavigate: (path: string) => void;
  onVisitClick: () => void;
  hasDevelopments: boolean;
}

export function Navbar({ config, onNavigate, onVisitClick, hasDevelopments }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const curr = window.scrollY;
      setScrolled(curr > 36);
      if (curr > 160 && curr > lastY + 8) {
        setHidden(true);
      } else if (curr < lastY - 8 || curr <= 80) {
        setHidden(false);
      }
      lastY = curr;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMobileOpen(false);
    if (window.location.pathname !== '/') {
      onNavigate('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-30 transition-transform duration-200 ${
        hidden && !mobileOpen ? '-translate-y-full' : 'translate-y-0'
      } ${
        scrolled
          ? 'bg-[#FAF7F1]/97 border-b border-[#EFE7DA] shadow-xs'
          : 'bg-[#FAF7F1]/92 border-b border-[#EFE7DA]/70'
      }`}
    >
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-16 sm:h-18 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean Brand Logo / Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-3 shrink-0 focus-visible:outline-2 focus-visible:outline-[#B08D4C]"
          aria-label={`${config.nomeComercial} — Página inicial`}
        >
          <img
            src={config.logoUrl || '/assets/logo-imoveis-tolini.svg'}
            alt={config.nomeComercial}
            referrerPolicy="no-referrer"
            className="h-10 sm:h-12 w-auto object-contain"
          />
        </a>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-7 text-xs uppercase tracking-[0.18em] text-[#14161A]"
        >
          <button
            type="button"
            onClick={() => scrollToSection('portfolio')}
            className="editorial-link py-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Portfólio
          </button>
          {hasDevelopments && (
            <button
              type="button"
              onClick={() => scrollToSection('empreendimentos')}
              className="editorial-link py-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Empreendimentos
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollToSection('assessoria')}
            className="editorial-link py-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Assessoria
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('sobre')}
            className="editorial-link py-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sobre
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('atendimento')}
            className="editorial-link py-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Atendimento
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onVisitClick();
            }}
            className="hidden sm:inline-flex items-center justify-center px-6 py-2.5 min-h-[44px] rounded-full border border-[#14161A] text-[#14161A] text-[11px] uppercase tracking-[0.18em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Agendar Visita
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-[#14161A] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Light mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#FAF7F1] border-b border-[#EFE7DA] px-5 py-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => scrollToSection('portfolio')}
            className="text-left py-3 min-h-[44px] text-xs uppercase tracking-[0.18em] border-b border-[#EFE7DA] text-[#14161A]"
          >
            Portfólio
          </button>
          {hasDevelopments && (
            <button
              type="button"
              onClick={() => scrollToSection('empreendimentos')}
              className="text-left py-3 min-h-[44px] text-xs uppercase tracking-[0.18em] border-b border-[#EFE7DA] text-[#14161A]"
            >
              Empreendimentos
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollToSection('assessoria')}
            className="text-left py-3 min-h-[44px] text-xs uppercase tracking-[0.18em] border-b border-[#EFE7DA] text-[#14161A]"
          >
            Assessoria
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('sobre')}
            className="text-left py-3 min-h-[44px] text-xs uppercase tracking-[0.18em] border-b border-[#EFE7DA] text-[#14161A]"
          >
            Sobre
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('atendimento')}
            className="text-left py-3 min-h-[44px] text-xs uppercase tracking-[0.18em] border-b border-[#EFE7DA] text-[#14161A]"
          >
            Atendimento
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onVisitClick();
            }}
            className="mt-3 w-full py-3.5 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer"
          >
            Agendar Visita
          </button>
        </div>
      )}
    </header>
  );
}
