import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, MessageSquare, Send, X } from 'lucide-react';
import { buildWhatsAppLink, formatBRL, trackAnalyticsEvent } from '../lib/api';
import type { BrokerConfig, Development, Property } from '../types/realestate';

interface FloatingConciergeAndSocialProps {
  config: BrokerConfig;
  properties: Property[];
  developments: Development[];
  onNavigate: (path: string) => void;
}

interface AssistantMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  ctaTopic?: string;
  matchedProperty?: {
    slug: string;
    title: string;
    price: string;
  };
}

const HELENA_AVATAR_URL = '/src/assets/images/assistente_helena_avatar_1796677831647.jpg';

export function FloatingConciergeAndSocial({
  config,
  properties,
  developments,
  onNavigate,
}: FloatingConciergeAndSocialProps) {
  const [open, setOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const publishedProperties = useMemo(
    () => properties.filter((p) => p.status === 'publicado'),
    [properties]
  );
  const publishedDevelopments = useMemo(
    () => developments.filter((d) => d.status === 'publicado'),
    [developments]
  );

  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Olá! Sou a Helena, assistente de atendimento de ${config.nomeCorretor} (CRECI ${config.creci || '122.471-F'}). Posso tirar dúvidas simples sobre imóveis, visitas ou conectar você diretamente ao WhatsApp e Instagram do corretor.`,
      ctaTopic: 'Atendimento pelo site',
    },
  ]);

  useEffect(() => {
    if (open) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const waFloatingUrl = buildWhatsAppLink(
    config,
    `Olá ${config.nomeCorretor}, vim pelo seu site e gostaria de atendimento sobre imóveis.`
  );

  const buildReply = (rawQuestion: string): AssistantMessage => {
    const q = rawQuestion.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    if (q.includes('creci') || q.includes('registro') || q.includes('corretor') || q.includes('ricardo')) {
      const phones = [config.telefonePublico, config.telefoneSecundario].filter(Boolean).join(' / ');
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `${config.nomeCorretor} (Imóveis Tolini) atua com registro ativo CRECI ${config.creci || '122.471-F'}. Contatos diretos: ${phones}, e-mail ${config.emailPublico || 'vendas.tolini@gmail.com'}, ou WhatsApp e Instagram nos botões abaixo.`,
        ctaTopic: 'Informações e CRECI 122.471-F',
      };
    }

    if (
      q.includes('imovel') ||
      q.includes('imoveis') ||
      q.includes('casa') ||
      q.includes('apartamento') ||
      q.includes('terreno') ||
      q.includes('catalogo') ||
      q.includes('disponive') ||
      q.includes('valor') ||
      q.includes('preco')
    ) {
      if (publishedProperties.length > 0) {
        const first = publishedProperties[0];
        return {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Temos ${publishedProperties.length} ${publishedProperties.length === 1 ? 'imóvel disponível' : 'imóveis disponíveis'} em carteira no momento. Posso abrir o primeiro destaque aqui ou encaminhar sua preferência diretamente ao WhatsApp de ${config.nomeCorretor}.`,
          ctaTopic: `Interesse no catálogo (${publishedProperties.length} opções)`,
          matchedProperty: {
            slug: first.slug,
            title: first.titulo,
            price: formatBRL(first.preco, first.sobConsulta),
          },
        };
      }
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `Os novos imóveis estão em atualização no portfólio público, mas ${config.nomeCorretor} atende demandas sob medida e opções reservadas. Fale diretamente no WhatsApp ou acompanhe as novidades no Instagram para receber opções do seu perfil.`,
        ctaTopic: 'Busca personalizada de imóveis',
      };
    }

    if (q.includes('lancamento') || q.includes('empreendimento')) {
      if (publishedDevelopments.length > 0) {
        return {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Há ${publishedDevelopments.length} ${publishedDevelopments.length === 1 ? 'empreendimento publicado' : 'empreendimentos publicados'} no site. Se desejar valores, plantas e disponibilidade atualizada, clique abaixo para falar direto no WhatsApp.`,
          ctaTopic: 'Informações sobre empreendimentos',
        };
      }
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `Para receber apresentações de lançamentos e oportunidades na região diretamente com ${config.nomeCorretor} (CRECI ${config.creci || '122.471-F'}), chame pelo WhatsApp ou acompanhe o Instagram oficial.`,
        ctaTopic: 'Lançamentos e empreendimentos',
      };
    }

    if (q.includes('visita') || q.includes('agendar') || q.includes('horario') || q.includes('conhecer')) {
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `As visitas são agendadas em horário reservado diretamente com ${config.nomeCorretor}. Clique no botão de WhatsApp abaixo para combinar o melhor dia e horário agora mesmo.`,
        ctaTopic: 'Agendamento de visita privada',
      };
    }

    if (q.includes('instagram') || q.includes('insta') || q.includes('rede')) {
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `O perfil oficial do corretor no Instagram é ${config.instagramHandle || '@ricardo_tolini'}. Você pode acessar direto pelo botão abaixo para acompanhar conteúdos e enviar mensagem.`,
        ctaTopic: 'Contato via Instagram',
      };
    }

    if (q.includes('rio claro') || q.includes('cidade') || q.includes('regiao') || q.includes('bairro') || q.includes('onde')) {
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `${config.nomeCorretor} (CRECI ${config.creci || '122.471-F'}) atende solicitações personalizadas em ${config.cidadeRegioes || 'Rio Claro, SP e região'}. Conte o perfil do imóvel pelo WhatsApp para receber opções selecionadas imediatamente.`,
        ctaTopic: `Atendimento em ${config.cidadeRegioes || 'Rio Claro, SP'}`,
      };
    }

    return {
      id: `a-${Date.now()}`,
      sender: 'assistant',
      text: `Entendi! Para garantir precisão nas condições, valores e disponibilidade, vou conectar sua solicitação diretamente com ${config.nomeCorretor} (CRECI ${config.creci || '122.471-F'}) via WhatsApp ou Instagram.`,
      ctaTopic: rawQuestion.slice(0, 120),
    };
  };

  const sendQuestion = (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    const reply = buildReply(trimmed);
    setMessages((prev) => [...prev, userMsg, reply]);
    setInputValue('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(inputValue);
  };

  const quickQuestions = [
    'Ver imóveis disponíveis',
    'Agendar visita',
    'CRECI e contato',
    'Abrir Instagram',
  ];

  return (
    <>
      {/* LEFT FLOATING HUMANIZED VIRTUAL ASSISTANT (HELENA) */}
      <div className="fixed bottom-4 sm:bottom-6 left-4 sm:left-6 z-40 flex flex-col items-start">
        {open && (
          <div
            role="dialog"
            aria-label="Assistente virtual Helena"
            className="mb-3 w-[calc(100vw-2rem)] sm:w-[372px] max-h-[72vh] rounded-2xl bg-[#FAF7F1] border border-[#EFE7DA] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-[#FFFDF9] border-b border-[#EFE7DA] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full overflow-hidden border border-[#B08D4C]/50 bg-[#EFE7DA] shrink-0 flex items-center justify-center">
                  {!avatarError ? (
                    <img
                      src={HELENA_AVATAR_URL}
                      alt="Helena — Assistente Virtual"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-lg text-[#14161A]">H</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#14161A] truncate">Helena</p>
                  <p className="text-[11px] text-[#8A8378] truncate">
                    Assistente · CRECI {config.creci || '122.471-F'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Fechar assistente"
                onClick={() => setOpen(false)}
                className="w-9 h-9 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] flex items-center justify-center text-[#8A8378] hover:text-[#14161A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conversation Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF7F1]">
              {messages.map((msg) => {
                const contextWa = buildWhatsAppLink(
                  config,
                  `Olá ${config.nomeCorretor}, conversei com a Helena no site sobre: ${msg.ctaTopic || 'atendimento'}.`
                );
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-[#14161A] text-[#FAF7F1]'
                          : 'bg-[#FFFDF9] border border-[#EFE7DA] text-[#14161A]'
                      }`}
                    >
                      <p>{msg.text}</p>

                      {msg.matchedProperty && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onNavigate(`/imovel/${msg.matchedProperty!.slug}`);
                          }}
                          className="mt-2.5 w-full rounded-xl text-left p-2.5 bg-[#FAF7F1] border border-[#EFE7DA] hover:border-[#B08D4C] transition-colors cursor-pointer"
                        >
                          <p className="text-[11px] uppercase tracking-[0.14em] text-[#8A8378] truncate">
                            Imóvel publicado
                          </p>
                          <p className="font-display text-base text-[#14161A] truncate">
                            {msg.matchedProperty.title}
                          </p>
                          <p className="text-xs text-[#B08D4C] tabular-nums">
                            {msg.matchedProperty.price} · Ver detalhes
                          </p>
                        </button>
                      )}

                      {msg.sender === 'assistant' && (contextWa || config.instagramUrl) && (
                        <div className="mt-2.5 pt-2 border-t border-[#EFE7DA] flex flex-wrap gap-2">
                          {contextWa && (
                            <a
                              href={contextWa}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => trackAnalyticsEvent('whatsapp_click', 'helena_assistant', 'assistant')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25D366] text-white text-[11px] font-medium hover:opacity-90 transition-opacity"
                            >
                              WhatsApp
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          )}
                          {config.instagramUrl && (
                            <a
                              href={config.instagramUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => trackAnalyticsEvent('share_click', 'instagram_assistant', 'assistant')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-[#14161A] text-[11px] font-medium hover:border-[#B08D4C] transition-colors"
                            >
                              Instagram
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={feedEndRef} />
            </div>

            {/* Quick Reply Suggestions */}
            <div className="px-3 py-2 bg-[#FFFDF9] border-t border-[#EFE7DA] flex flex-wrap gap-1.5">
              {quickQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="px-3 py-1 rounded-full text-[11px] border border-[#EFE7DA] bg-[#FAF7F1] text-[#14161A] hover:border-[#B08D4C] hover:text-[#B08D4C] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="p-2.5 bg-[#FFFDF9] border-t border-[#EFE7DA] flex items-center gap-2"
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Digite sua dúvida simples..."
                aria-label="Pergunte para a Helena"
                className="flex-1 min-h-[40px] px-4 rounded-full bg-[#FAF7F1] border border-[#EFE7DA] text-xs text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
              />
              <button
                type="submit"
                aria-label="Enviar mensagem"
                className="w-10 h-10 rounded-full flex items-center justify-center bg-[#14161A] text-[#FAF7F1] hover:bg-[#B08D4C] transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Conversar com a assistente Helena"
          className="h-12 pl-1.5 pr-4 rounded-full bg-[#FFFDF9] border border-[#EFE7DA] shadow-lg flex items-center gap-2.5 hover:border-[#B08D4C] transition-colors cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full overflow-hidden border border-[#B08D4C]/60 bg-[#EFE7DA] shrink-0 flex items-center justify-center">
            {!avatarError ? (
              <img
                src={HELENA_AVATAR_URL}
                alt="Helena"
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <MessageSquare className="w-4 h-4 text-[#14161A]" />
            )}
          </span>
          <span className="text-left leading-tight">
            <span className="block text-xs font-semibold text-[#14161A] whitespace-nowrap">
              Helena
            </span>
            <span className="block text-[10px] uppercase tracking-[0.14em] text-[#8A8378] whitespace-nowrap">
              Assistente
            </span>
          </span>
        </button>
      </div>

      {/* RIGHT FLOATING OFFICIAL INSTAGRAM & WHATSAPP BUTTONS */}
      {(config.instagramUrl || waFloatingUrl) && (
        <div
          aria-label="Canais oficiais de contato"
          className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-40 flex flex-col gap-3 items-center"
        >
          {config.instagramUrl && (
            <a
              href={config.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram oficial ${config.instagramHandle || config.nomeCorretor}`}
              onClick={() => trackAnalyticsEvent('share_click', 'instagram_floating', 'floating')}
              className="w-12 h-12 rounded-full bg-[#FFFDF9] border border-[#EFE7DA] shadow-lg flex items-center justify-center hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-[#B08D4C]"
            >
              {/* Official Instagram glyph */}
              <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
                <defs>
                  <linearGradient id="instagramOfficialGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FD5949" />
                    <stop offset="50%" stopColor="#D6249F" />
                    <stop offset="100%" stopColor="#285AEB" />
                  </linearGradient>
                </defs>
                <rect
                  x="2"
                  y="2"
                  width="20"
                  height="20"
                  rx="5.5"
                  fill="url(#instagramOfficialGrad)"
                />
                <rect
                  x="5.5"
                  y="5.5"
                  width="13"
                  height="13"
                  rx="3.6"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="3.1"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                <circle cx="16.2" cy="7.8" r="1" fill="#FFFFFF" />
              </svg>
            </a>
          )}

          {waFloatingUrl && (
            <a
              href={waFloatingUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp oficial ${config.telefonePublico || config.nomeCorretor}`}
              onClick={() => trackAnalyticsEvent('whatsapp_click', 'whatsapp_floating', 'floating')}
              className="w-12 h-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-[#14161A]"
            >
              {/* Official WhatsApp glyph */}
              <svg viewBox="0 0 32 32" className="w-6 h-6 fill-current" aria-hidden="true">
                <path d="M16.01 3.2C8.95 3.2 3.22 8.93 3.22 15.99c0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.72a12.74 12.74 0 0 0 6.33 1.67h.01c7.05 0 12.78-5.73 12.79-12.79 0-3.42-1.33-6.63-3.75-9.05A12.71 12.71 0 0 0 16.01 3.2Zm7.45 18.14c-.31.88-1.82 1.68-2.52 1.79-.65.1-1.47.14-2.38-.15-.55-.18-1.26-.41-2.16-.8-3.8-1.64-6.28-5.47-6.47-5.72-.19-.26-1.55-2.06-1.55-3.93 0-1.87.98-2.79 1.33-3.17.35-.38.76-.48 1.01-.48.25 0 .5 0 .72.01.23.01.54-.09.85.65.31.76 1.07 2.61 1.16 2.8.1.19.16.41.03.67-.13.26-.19.41-.38.64-.19.22-.4.5-.57.67-.19.19-.39.39-.17.77.22.38.98 1.62 2.11 2.62 1.45 1.29 2.67 1.69 3.05 1.88.38.19.6.16.82-.1.22-.25.95-1.11 1.2-1.49.25-.38.51-.32.85-.19.35.13 2.21 1.04 2.59 1.23.38.19.63.28.72.44.1.16.1.92-.21 1.8Z" />
              </svg>
            </a>
          )}
        </div>
      )}
    </>
  );
}
