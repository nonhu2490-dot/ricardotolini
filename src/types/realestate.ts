export type PublishStatus = 'rascunho' | 'publicado' | 'oculto';

export type WatermarkPosition =
  | 'inferior-direito'
  | 'inferior-esquerdo'
  | 'superior-direito'
  | 'superior-esquerdo'
  | 'centro';

export type LightThemeId =
  | 'luxo-contemporaneo'
  | 'minimalista-premium'
  | 'imobiliario-moderno'
  | 'elegancia-classica'
  | 'arquitetura-editorial';

export interface ThemePalette {
  id: LightThemeId;
  nome: string;
  descricao: string;
  corFundo: string;
  corSuperficie: string;
  corBorda: string;
  corTexto: string;
  corDestaque: string;
  corPedra: string;
  fonteTitulo: string;
  fonteTexto: string;
  estiloBotao: 'reto' | 'suave';
  estiloCard: 'galeria' | 'editorial';
}

export const LIGHT_THEMES: Record<LightThemeId, ThemePalette> = {
  'luxo-contemporaneo': {
    id: 'luxo-contemporaneo',
    nome: 'Luxo Contemporâneo Claro',
    descricao: 'Marfim editorial, tinta profunda e dourado champanhe em traços finos.',
    corFundo: '#FAF7F1',
    corSuperficie: '#FFFDF9',
    corBorda: '#EFE7DA',
    corTexto: '#14161A',
    corDestaque: '#B08D4C',
    corPedra: '#8A8378',
    fonteTitulo: 'Cormorant Garamond',
    fonteTexto: 'Manrope',
    estiloBotao: 'reto',
    estiloCard: 'galeria',
  },
  'minimalista-premium': {
    id: 'minimalista-premium',
    nome: 'Minimalista Premium',
    descricao: 'Alabastro puro, linhas ultrafinas e contraste limpo de galeria.',
    corFundo: '#FBFBF9',
    corSuperficie: '#FFFFFF',
    corBorda: '#E7E4DC',
    corTexto: '#16181D',
    corDestaque: '#9E7D43',
    corPedra: '#7D7970',
    fonteTitulo: 'Playfair Display',
    fonteTexto: 'Plus Jakarta Sans',
    estiloBotao: 'reto',
    estiloCard: 'galeria',
  },
  'imobiliario-moderno': {
    id: 'imobiliario-moderno',
    nome: 'Imobiliário Moderno Claro',
    descricao: 'Branco quente e areia acetinada com proporções arquitetônicas.',
    corFundo: '#F8F6F0',
    corSuperficie: '#FFFFFF',
    corBorda: '#E5DEC9',
    corTexto: '#1B1E23',
    corDestaque: '#A88240',
    corPedra: '#7C756A',
    fonteTitulo: 'Fraunces',
    fonteTexto: 'DM Sans',
    estiloBotao: 'suave',
    estiloCard: 'editorial',
  },
  'elegancia-classica': {
    id: 'elegancia-classica',
    nome: 'Elegância Clássica Clara',
    descricao: 'Pergaminho claro, serifada clássica e bronze discreto.',
    corFundo: '#F9F5EC',
    corSuperficie: '#FFFDF8',
    corBorda: '#EAE0CE',
    corTexto: '#171512',
    corDestaque: '#9D7A3B',
    corPedra: '#837A6E',
    fonteTitulo: 'Cormorant Garamond',
    fonteTexto: 'Manrope',
    estiloBotao: 'reto',
    estiloCard: 'editorial',
  },
  'arquitetura-editorial': {
    id: 'arquitetura-editorial',
    nome: 'Arquitetura Editorial Clara',
    descricao: 'Papel arquitetônico claro, areia suave e tipologia de pôster.',
    corFundo: '#FAF8F4',
    corSuperficie: '#FFFFFF',
    corBorda: '#E8E3D9',
    corTexto: '#14161A',
    corDestaque: '#B08D4C',
    corPedra: '#807B72',
    fonteTitulo: 'Playfair Display',
    fonteTexto: 'Manrope',
    estiloBotao: 'reto',
    estiloCard: 'galeria',
  },
};

export interface WatermarkSettings {
  ativa: boolean;
  posicao: WatermarkPosition;
  opacidade: number; // 12 to 35
  tamanhoRelativo: number; // 10 to 20 (% of photo width)
  margemProporcional: number; // default 3.5 (% of min dimension)
  sombraDiscreta: boolean;
}

export interface IntegrationsSettings {
  ga4Id: string;
  gtmId: string;
  searchConsoleMeta: string;
  googleAdsId: string;
}

export interface DifferentialItem {
  id: string;
  titulo: string;
  descricao: string;
}

export interface TestimonialItem {
  id: string;
  nome: string;
  contexto: string;
  depoimento: string;
  autorizado: boolean;
}

export interface BrokerConfig {
  nomeCorretor: string;
  nomeComercial: string;
  creci: string;
  telefonePublico: string;
  telefoneSecundario?: string;
  whatsappConfirmado: boolean;
  whatsappNumero: string;
  emailPublico: string;
  instagramUrl: string;
  instagramHandle: string;
  cidadeRegioes: string;
  bio: string;
  textoInstitucional: string;
  dominio: string;
  logoUrl: string;
  logoTemTransparencia: boolean;
  logoAnteriorUrl?: string;
  fotoCorretorUrl: string;
  assinaturaUrl: string;
  faviconUrl: string;
  heroVideoDesktopUrl: string;
  heroVideoMobileUrl: string;
  heroPosterUrl: string;
  tema: LightThemeId;
  temaCustom: ThemePalette;
  marcaDagua: WatermarkSettings;
  integracoes: IntegrationsSettings;
  diferenciais: DifferentialItem[];
  depoimentos: TestimonialItem[];
  updatedAt: string;
}

export interface PropertyPhoto {
  id: string;
  nome: string;
  originalUrl: string;
  publicaUrl: string;
  ordem: number;
  capa: boolean;
  marcaAplicada: boolean;
  largura?: number;
  altura?: number;
  ambiente?: string;
  marcaPosicao?: WatermarkPosition;
  marcaOpacidade?: number;
  marcaTamanho?: number;
  processadaEm?: string;
}

export interface DocumentItem {
  id: string;
  nome: string;
  url: string;
  tipo: string;
}

export type PropertyPurpose = 'venda' | 'aluguel' | 'temporada';
export type PropertyType = 'casa' | 'apartamento' | 'cobertura' | 'terreno' | 'comercial' | 'rural';
export type VirtualTourType = 'nenhum' | 'fotografico' | '360' | '3d';

export interface Property {
  id: string;
  slug: string;
  codigo: string;
  titulo: string;
  finalidade: PropertyPurpose;
  tipo: PropertyType;
  preco?: number;
  sobConsulta: boolean;
  cidade: string;
  bairro: string;
  enderecoPublico: string;
  exibirMapa: boolean;
  areaConstruida?: number;
  areaTotal?: number;
  quartos?: number;
  suites?: number;
  banheiros?: number;
  vagas?: number;
  condominio?: number;
  iptu?: number;
  descricao: string;
  diferenciais: string[];
  status: PublishStatus;
  destaque: boolean;
  ordem: number;
  aplicarMarcaDagua: boolean;
  fotos: PropertyPhoto[];
  videoUrl: string;
  videoDuracao?: number;
  plantas: DocumentItem[];
  tourTipo: VirtualTourType;
  tour360Url: string;
  tour3dUrl?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export type DevelopmentStage = 'lancamento' | 'em_obras' | 'pronto';

export interface DevelopmentTypology {
  id: string;
  nomePlanta: string;
  quartos?: number;
  suites?: number;
  areaPrivativa?: number;
  precoAPartir?: number;
  sobConsulta?: boolean;
}

export interface Development {
  id: string;
  slug: string;
  nome: string;
  construtora: string;
  cidade: string;
  bairro: string;
  statusObra: DevelopmentStage;
  entregaPrevista: string;
  precoAPartir?: number;
  sobConsulta: boolean;
  descricao: string;
  diferenciais: string[];
  tipologias: DevelopmentTypology[];
  status: PublishStatus;
  destaque: boolean;
  ordem: number;
  aplicarMarcaDagua: boolean;
  fotos: PropertyPhoto[];
  videoUrl: string;
  videoDuracao?: number;
  plantas: DocumentItem[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LandingPage {
  id: string;
  slug: string;
  titulo: string;
  subtitulo: string;
  ctaTexto: string;
  referenciaTipo: 'imovel' | 'empreendimento';
  referenciaId: string;
  status: PublishStatus;
  acessos: number;
  leadsCount: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export type LeadInterest =
  | 'comprar'
  | 'alugar'
  | 'vender'
  | 'investir'
  | 'visita'
  | 'empreendimento'
  | 'informacoes';

export type LeadStatus = 'novo' | 'em_atendimento' | 'agendado' | 'convertido' | 'perdido';

export interface Lead {
  id: string;
  nome: string;
  telefone: string;
  email: string;
  mensagem: string;
  interesse: LeadInterest;
  referenciaTipo?: 'imovel' | 'empreendimento' | 'landing' | 'geral';
  referenciaId?: string;
  referenciaTitulo?: string;
  origem: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  consentimentoLgpd: boolean;
  status: LeadStatus;
  observacoes: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AnalyticsSummary {
  pageViews: number;
  propertyViews: Record<string, number>;
  developmentViews: Record<string, number>;
  landingViews: Record<string, number>;
  whatsappClicks: number;
  shareClicks: number;
  formSubmits: number;
  recentEvents: Array<{
    type: string;
    target?: string;
    source?: string;
    timestamp: string;
  }>;
}

export interface AuditLog {
  id: string;
  acao: string;
  entidade: string;
  entidadeId?: string;
  actorEmail: string;
  createdAt: string;
}

export interface BackupEntry {
  id: string;
  entidade: 'configuracao' | 'imoveis' | 'empreendimentos' | 'landingpages' | 'leads';
  createdAt: string;
  url?: string;
  itemCount: number;
}

export function createInitialBrokerConfig(): BrokerConfig {
  return {
    nomeCorretor: 'Ricardo Tolini',
    nomeComercial: 'Imóveis Tolini — Ricardo Tolini',
    creci: '122.471-F',
    telefonePublico: '(19) 99143-7900',
    telefoneSecundario: '(19) 98449-8576',
    whatsappConfirmado: true,
    whatsappNumero: '5519991437900',
    emailPublico: 'vendas.tolini@gmail.com',
    instagramUrl: 'https://www.instagram.com/ricardo_tolini/',
    instagramHandle: '@ricardo_tolini',
    cidadeRegioes: '',
    bio: '',
    textoInstitucional:
      'Seu sonho, nosso compromisso. Consultoria imobiliária de alto padrão com seleção criteriosa, vídeo real dos imóveis e negociação direta.',
    dominio: '',
    logoUrl: '/assets/logo-imoveis-tolini.svg',
    logoTemTransparencia: true,
    logoAnteriorUrl: '',
    fotoCorretorUrl: 'https://i.postimg.cc/Dzdf7m3M/5519991437900-s-whatsapp-net-A5D538C2DBA7255255068FF26126F440.jpg',
    assinaturaUrl: '',
    faviconUrl: '',
    heroVideoDesktopUrl: '',
    heroVideoMobileUrl: '',
    heroPosterUrl: '',
    tema: 'luxo-contemporaneo',
    temaCustom: { ...LIGHT_THEMES['luxo-contemporaneo'] },
    marcaDagua: {
      ativa: true,
      posicao: 'inferior-direito',
      opacidade: 38,
      tamanhoRelativo: 18,
      margemProporcional: 3.5,
      sombraDiscreta: true,
    },
    integracoes: {
      ga4Id: '',
      gtmId: '',
      searchConsoleMeta: '',
      googleAdsId: '',
    },
    diferenciais: [],
    depoimentos: [],
    updatedAt: new Date().toISOString(),
  };
}
