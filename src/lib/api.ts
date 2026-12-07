import type {
  AnalyticsSummary,
  AuditLog,
  BackupEntry,
  BrokerConfig,
  Development,
  LandingPage,
  Lead,
  Property,
} from '../types/realestate';

// Session Bearer token held in memory (never in localStorage/sessionStorage)
let memoryAuthToken: string | null = null;
let memoryAdminEmail: string | null = null;

export function setAuthSession(token: string | null, email: string | null): void {
  memoryAuthToken = token;
  memoryAdminEmail = email;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export function getAuthEmail(): string | null {
  return memoryAdminEmail;
}

function buildHeaders(withAuth = false): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (withAuth && memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }
  return headers;
}

async function apiJson<T>(url: string, options: RequestInit = {}, withAuth = false): Promise<T> {
  const res = await fetch(url, {
    ...options,
    cache: 'no-store',
    headers: {
      ...buildHeaders(withAuth),
      ...(options.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

export async function loginAdmin(email: string, password: string): Promise<{ token: string; email: string }> {
  const res = await apiJson<{ token: string; email: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthSession(res.token, res.email);
  return res;
}

export async function verifyAdminSession(): Promise<{ authenticated: boolean; email?: string; storageMode?: string }> {
  if (!memoryAuthToken) return { authenticated: false };
  try {
    return await apiJson<{ authenticated: boolean; email?: string; storageMode?: string }>(
      '/api/auth/session',
      { method: 'GET' },
      true
    );
  } catch {
    setAuthSession(null, null);
    return { authenticated: false };
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore
  }
  setAuthSession(null, null);
}

export async function fetchConfig(): Promise<{ config: BrokerConfig; storageMode: string }> {
  return apiJson<{ config: BrokerConfig; storageMode: string }>('/api/configuracao', { method: 'GET' });
}

export async function saveConfig(config: BrokerConfig): Promise<{ config: BrokerConfig }> {
  return apiJson<{ config: BrokerConfig }>(
    '/api/configuracao',
    { method: 'PUT', body: JSON.stringify(config) },
    true
  );
}

export async function fetchProperties(asAdmin = false): Promise<Property[]> {
  const data = await apiJson<{ items: Property[] }>('/api/imoveis', { method: 'GET' }, asAdmin);
  return data.items || [];
}

export async function createProperty(prop: Partial<Property>): Promise<Property> {
  const data = await apiJson<{ item: Property }>(
    '/api/imoveis',
    { method: 'POST', body: JSON.stringify(prop) },
    true
  );
  return data.item;
}

export async function updateProperty(prop: Partial<Property> & { id: string }): Promise<Property> {
  const data = await apiJson<{ item: Property }>(
    '/api/imoveis',
    { method: 'PUT', body: JSON.stringify(prop) },
    true
  );
  return data.item;
}

export async function reorderProperties(bulk: Property[]): Promise<Property[]> {
  const data = await apiJson<{ items: Property[] }>(
    '/api/imoveis',
    { method: 'PUT', body: JSON.stringify({ bulk }) },
    true
  );
  return data.items;
}

export async function deleteProperty(id: string): Promise<void> {
  await apiJson(`/api/imoveis?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, true);
}

export async function fetchDevelopments(asAdmin = false): Promise<Development[]> {
  const data = await apiJson<{ items: Development[] }>('/api/empreendimentos', { method: 'GET' }, asAdmin);
  return data.items || [];
}

export async function createDevelopment(dev: Partial<Development>): Promise<Development> {
  const data = await apiJson<{ item: Development }>(
    '/api/empreendimentos',
    { method: 'POST', body: JSON.stringify(dev) },
    true
  );
  return data.item;
}

export async function updateDevelopment(dev: Partial<Development> & { id: string }): Promise<Development> {
  const data = await apiJson<{ item: Development }>(
    '/api/empreendimentos',
    { method: 'PUT', body: JSON.stringify(dev) },
    true
  );
  return data.item;
}

export async function deleteDevelopment(id: string): Promise<void> {
  await apiJson(`/api/empreendimentos?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, true);
}

export async function fetchLandingPages(asAdmin = false): Promise<LandingPage[]> {
  const data = await apiJson<{ items: LandingPage[] }>('/api/landingpages', { method: 'GET' }, asAdmin);
  return data.items || [];
}

export async function createLandingPage(lp: Partial<LandingPage>): Promise<LandingPage> {
  const data = await apiJson<{ item: LandingPage }>(
    '/api/landingpages',
    { method: 'POST', body: JSON.stringify(lp) },
    true
  );
  return data.item;
}

export async function updateLandingPage(lp: Partial<LandingPage> & { id: string }): Promise<LandingPage> {
  const data = await apiJson<{ item: LandingPage }>(
    '/api/landingpages',
    { method: 'PUT', body: JSON.stringify(lp) },
    true
  );
  return data.item;
}

export async function deleteLandingPage(id: string): Promise<void> {
  await apiJson(`/api/landingpages?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, true);
}

export async function submitLead(payload: {
  nome: string;
  telefone: string;
  email: string;
  mensagem: string;
  interesse: Lead['interesse'];
  referenciaTipo?: Lead['referenciaTipo'];
  referenciaId?: string;
  referenciaTitulo?: string;
  origem: string;
  consentimentoLgpd: boolean;
  website?: string;
}): Promise<{ ok: boolean; id?: string }> {
  const params = new URLSearchParams(window.location.search);
  return apiJson<{ ok: boolean; id?: string }>('/api/leads', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      utmSource: params.get('utm_source') || undefined,
      utmMedium: params.get('utm_medium') || undefined,
      utmCampaign: params.get('utm_campaign') || undefined,
    }),
  });
}

export async function fetchLeads(): Promise<Lead[]> {
  const data = await apiJson<{ items: Lead[] }>('/api/leads', { method: 'GET' }, true);
  return data.items || [];
}

export async function updateLead(lead: Partial<Lead> & { id: string }): Promise<Lead> {
  const data = await apiJson<{ item: Lead }>(
    '/api/leads',
    { method: 'PUT', body: JSON.stringify(lead) },
    true
  );
  return data.item;
}

export async function deleteLead(id: string): Promise<void> {
  await apiJson(`/api/leads?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, true);
}

export async function fetchAnalytics(): Promise<AnalyticsSummary> {
  const data = await apiJson<{ summary: AnalyticsSummary }>('/api/analytics', { method: 'GET' }, true);
  return data.summary;
}

export async function trackAnalyticsEvent(type: string, target?: string, source?: string): Promise<void> {
  try {
    await fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, target, source }),
    });
  } catch {
    // non-fatal
  }
}

export async function fetchBackups(): Promise<{
  backups: BackupEntry[];
  auditLogs: AuditLog[];
  storageMode: string;
}> {
  return apiJson('/api/backups', { method: 'GET' }, true);
}

export async function restoreBackupSnapshot(backupId: string): Promise<{ ok: boolean; restoredEntity: string }> {
  return apiJson('/api/backups', { method: 'POST', body: JSON.stringify({ backupId }) }, true);
}

export async function checkAiStatus(): Promise<{
  analyzeActive: boolean;
  analyzeMessage: string;
  videoActive: boolean;
  videoMessage: string;
}> {
  const [a, v] = await Promise.all([
    apiJson<{ active: boolean; message: string }>('/api/ai/analyze', { method: 'GET' }),
    apiJson<{ active: boolean; message: string }>('/api/ai/video', { method: 'GET' }),
  ]);
  return {
    analyzeActive: a.active,
    analyzeMessage: a.message,
    videoActive: v.active,
    videoMessage: v.message,
  };
}

export async function analyzePhotoWithAi(payload: {
  imageBase64: string;
  mimeType: string;
  estilo: string;
  dadosTecnicos?: Record<string, unknown>;
}): Promise<{ active: boolean; message?: string; sugestao?: Record<string, unknown> }> {
  return apiJson(
    '/api/ai/analyze',
    { method: 'POST', body: JSON.stringify(payload) },
    true
  );
}

export function formatBRL(value?: number, sobConsulta?: boolean): string {
  if (sobConsulta || value === undefined || value === null || Number.isNaN(value) || value <= 0) {
    return 'Sob consulta';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function buildWhatsAppLink(config: BrokerConfig, message: string): string | null {
  if (!config.whatsappConfirmado || !config.whatsappNumero) return null;
  const digits = config.whatsappNumero.replace(/\D/g, '');
  if (!digits) return null;
  const full = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}
