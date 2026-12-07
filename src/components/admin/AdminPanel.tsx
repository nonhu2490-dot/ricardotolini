import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  checkAiStatus,
  createDevelopment,
  createLandingPage,
  createProperty,
  deleteDevelopment,
  deleteLandingPage,
  deleteLead,
  deleteProperty,
  fetchAnalytics,
  fetchBackups,
  fetchDevelopments,
  fetchLandingPages,
  fetchLeads,
  fetchProperties,
  formatBRL,
  logoutAdmin,
  reorderProperties,
  restoreBackupSnapshot,
  saveConfig,
  updateDevelopment,
  updateLandingPage,
  updateLead,
  updateProperty,
} from '../../lib/api';
import {
  auth,
  getFirebaseProjectInfo,
  signInWithGoogleFirebase,
  signOutFirebase,
  syncConfigToFirestore,
  syncPropertyToFirestore,
} from '../../lib/firebase';
import { uploadFileDirect } from '../../lib/upload';
import {
  analyzeLogoTransparency,
  DEFAULT_TRANSPARENT_LOGO_URL,
  ensureTransparentLogoFile,
  processImageForPublication,
  renderTransparentLogoCanvas,
} from '../../lib/watermark';
import {
  LIGHT_THEMES,
  type AnalyticsSummary,
  type AuditLog,
  type BackupEntry,
  type BrokerConfig,
  type Development,
  type LandingPage,
  type Lead,
  type LeadStatus,
  type LightThemeId,
  type Property,
  type WatermarkPosition,
} from '../../types/realestate';
import { DevelopmentFormModal } from './DevelopmentFormModal';
import { PropertyFormModal } from './PropertyFormModal';

interface AdminPanelProps {
  adminEmail: string;
  config: BrokerConfig;
  storageMode: string;
  onConfigUpdated: (next: BrokerConfig) => void;
  onCatalogChanged: () => Promise<void>;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

type AdminTab =
  | 'dashboard'
  | 'imoveis'
  | 'empreendimentos'
  | 'landingpages'
  | 'leads'
  | 'configuracoes';

type ConfigSection = 'identidade' | 'watermark' | 'hero' | 'tema' | 'integracoes';

export function AdminPanel({
  adminEmail,
  config,
  storageMode,
  onConfigUpdated,
  onCatalogChanged,
  onLogout,
  onNavigate,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [cfgTab, setCfgTab] = useState<ConfigSection>('identidade');

  const [properties, setProperties] = useState<Property[]>([]);
  const [developments, setDevelopments] = useState<Development[]>([]);
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [aiStatus, setAiStatus] = useState<{
    analyzeActive: boolean;
    analyzeMessage: string;
    videoActive: boolean;
    videoMessage: string;
  }>({
    analyzeActive: false,
    analyzeMessage: 'Verificando...',
    videoActive: false,
    videoMessage: 'Verificando...',
  });

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters in admin lists
  const [propSearch, setPropSearch] = useState('');
  const [propStatusFilter, setPropStatusFilter] = useState('todos');
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState('todos');

  // Modals
  const [editingProperty, setEditingProperty] = useState<Property | undefined>(undefined);
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingDev, setEditingDev] = useState<Development | undefined>(undefined);
  const [devModalOpen, setDevModalOpen] = useState(false);

  // Landing Page creator
  const [lpTitle, setLpTitle] = useState('');
  const [lpSubtitle, setLpSubtitle] = useState('');
  const [lpCta, setLpCta] = useState('Agendar visita privada');
  const [lpRef, setLpRef] = useState('');

  // Editable config draft
  const [cfgDraft, setCfgDraft] = useState<BrokerConfig>(config);
  const [logoWarning, setLogoWarning] = useState<string | null>(null);
  const [reapplyConfirmOpen, setReapplyConfirmOpen] = useState(false);
  const [reapplyProgress, setReapplyProgress] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const firebaseInfo = getFirebaseProjectInfo();

  useEffect(() => {
    setCfgDraft(config);
  }, [config]);

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [props, devs, lps, lds, an, bk, ai] = await Promise.all([
        fetchProperties(true),
        fetchDevelopments(true),
        fetchLandingPages(true),
        fetchLeads(),
        fetchAnalytics(),
        fetchBackups(),
        checkAiStatus(),
      ]);
      setProperties(props);
      setDevelopments(devs);
      setLandingPages(lps);
      setLeads(lds);
      setAnalytics(an);
      setBackups(bk.backups);
      setAuditLogs(bk.auditLogs);
      setAiStatus(ai);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao carregar dados do painel.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllAdminData();
  }, []);

  // Live Watermark Preview Canvas (architectural daylight interior render + real transparent logo overlay)
  useEffect(() => {
    if (tab !== 'configuracoes' || cfgTab !== 'watermark') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const w = canvas.width;
    const h = canvas.height;

    const drawScene = () => {
      const sky = ctx.createLinearGradient(0, 0, w, h);
      sky.addColorStop(0, '#E9E2D4');
      sky.addColorStop(0.55, '#D7CEBE');
      sky.addColorStop(1, '#BFB5A2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#F7F3EA';
      ctx.fillRect(w * 0.08, h * 0.12, w * 0.42, h * 0.58);
      ctx.strokeStyle = '#9D9384';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.08, h * 0.12, w * 0.42, h * 0.58);
      ctx.fillStyle = '#C9BFA9';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.lineTo(w, h * 0.74);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    };

    drawScene();

    const activeLogoUrl =
      cfgDraft.logoUrl && cfgDraft.logoUrl.trim().length > 0
        ? cfgDraft.logoUrl
        : DEFAULT_TRANSPARENT_LOGO_URL;

    if (cfgDraft.marcaDagua.ativa) {
      renderTransparentLogoCanvas(activeLogoUrl)
        .then((logoCanvas) => {
          if (cancelled) return;
          drawScene();
          const relSize = Math.min(32, Math.max(10, cfgDraft.marcaDagua.tamanhoRelativo || 18));
          const targetW = Math.max(48, (w * relSize) / 100);
          const targetH = targetW * (logoCanvas.height / Math.max(1, logoCanvas.width));
          const margin = (Math.min(w, h) * (cfgDraft.marcaDagua.margemProporcional || 3.5)) / 100;
          let x = w - targetW - margin;
          let y = h - targetH - margin;
          if (cfgDraft.marcaDagua.posicao === 'inferior-esquerdo') {
            x = margin;
            y = h - targetH - margin;
          } else if (cfgDraft.marcaDagua.posicao === 'superior-direito') {
            x = w - targetW - margin;
            y = margin;
          } else if (cfgDraft.marcaDagua.posicao === 'superior-esquerdo') {
            x = margin;
            y = margin;
          } else if (cfgDraft.marcaDagua.posicao === 'centro') {
            x = (w - targetW) / 2;
            y = (h - targetH) / 2;
          }

          ctx.save();
          ctx.globalAlpha = Math.min(0.85, Math.max(0.15, (cfgDraft.marcaDagua.opacidade || 38) / 100));
          if (cfgDraft.marcaDagua.sombraDiscreta) {
            ctx.shadowColor = 'rgba(255, 253, 249, 0.72)';
            ctx.shadowBlur = 5;
          }
          ctx.drawImage(logoCanvas, x, y, targetW, targetH);
          ctx.restore();
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [tab, cfgTab, cfgDraft.logoUrl, cfgDraft.marcaDagua]);

  const handleSaveProperty = async (data: Partial<Property>) => {
    let saved: Property;
    if (data.id) {
      saved = await updateProperty(data as Partial<Property> & { id: string });
    } else {
      saved = await createProperty(data);
    }
    if (auth.currentUser?.emailVerified) {
      await syncPropertyToFirestore(saved).catch(() => {});
    }
    await loadAllAdminData();
    await onCatalogChanged();
    setFeedback({ type: 'ok', text: `Imóvel "${saved.titulo}" salvo.` });
  };

  const handleDuplicateProperty = async (p: Property) => {
    const copy = await createProperty({
      ...p,
      id: undefined,
      slug: `${p.slug}-copia`,
      codigo: `${p.codigo}-C`,
      titulo: `${p.titulo} (Cópia)`,
      status: 'rascunho',
    });
    await loadAllAdminData();
    setFeedback({ type: 'ok', text: `Cópia "${copy.titulo}" criada como rascunho.` });
  };

  const handleMoveProperty = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= properties.length) return;
    const copy = [...properties];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    const reordered = copy.map((item, i) => ({ ...item, ordem: i + 1 }));
    setProperties(reordered);
    await reorderProperties(reordered);
    await onCatalogChanged();
  };

  const handleSaveConfig = async (nextCfg: BrokerConfig) => {
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await saveConfig(nextCfg);
      if (auth.currentUser?.emailVerified) {
        await syncConfigToFirestore(res.config).catch(() => {});
      }
      onConfigUpdated(res.config);
      setCfgDraft(res.config);
      setFeedback({ type: 'ok', text: 'Configurações gravadas com backup automático.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar configurações.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoWarning(null);
    try {
      const before = await analyzeLogoTransparency(file);
      const transparentFile = await ensureTransparentLogoFile(file);
      const after = await analyzeLogoTransparency(transparentFile);

      if (!before.hasTransparency && after.hasTransparency) {
        setFeedback({
          type: 'ok',
          text: 'Fundo sólido detectado e removido automaticamente: sua logo foi convertida para PNG transparente.',
        });
      } else if (!after.hasTransparency) {
        setLogoWarning(
          'Não foi possível detectar canal transparente automático neste arquivo. Para melhor resultado, envie SVG ou PNG com fundo recortado.'
        );
      }

      const res = await uploadFileDirect(transparentFile, `logo-${transparentFile.name}`, 'logo');
      const next: BrokerConfig = {
        ...cfgDraft,
        logoAnteriorUrl: cfgDraft.logoUrl || cfgDraft.logoAnteriorUrl,
        logoUrl: res.url,
        logoTemTransparencia: after.hasTransparency,
      };
      setCfgDraft(next);
      await handleSaveConfig(next);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Erro ao enviar logo.' });
    } finally {
      e.target.value = '';
    }
  };

  const totalWatermarkablePhotos = useMemo(() => {
    let count = 0;
    for (const p of properties) count += p.fotos?.length || 0;
    for (const d of developments) count += d.fotos?.length || 0;
    return count;
  }, [properties, developments]);

  const handleReapplyAllWatermarks = async () => {
    setReapplyConfirmOpen(false);
    let done = 0;
    let failed = 0;

    const activeLogoUrl =
      cfgDraft.logoUrl && cfgDraft.logoUrl.trim().length > 0
        ? cfgDraft.logoUrl
        : DEFAULT_TRANSPARENT_LOGO_URL;

    for (const p of properties) {
      if (!p.fotos || p.fotos.length === 0) continue;
      const updatedFotos = [...p.fotos];
      for (let i = 0; i < updatedFotos.length; i++) {
        const f = updatedFotos[i];
        setReapplyProgress(`Reprocessando foto ${done + 1} de ${totalWatermarkablePhotos}...`);
        try {
          const processed = await processImageForPublication(
            f.originalUrl,
            f.nome || f.id,
            activeLogoUrl,
            true,
            cfgDraft.marcaDagua,
            p.aplicarMarcaDagua !== false
          );
          const pubRes = await uploadFileDirect(processed.publicaBlob, processed.publicaFileName, 'image');
          updatedFotos[i] = {
            ...f,
            publicaUrl: pubRes.url,
            marcaAplicada: processed.marcaAplicada,
            marcaPosicao: cfgDraft.marcaDagua.posicao,
            marcaOpacidade: cfgDraft.marcaDagua.opacidade,
            marcaTamanho: cfgDraft.marcaDagua.tamanhoRelativo,
            processadaEm: new Date().toISOString(),
          };
          done++;
        } catch {
          failed++;
        }
      }
      await updateProperty({ id: p.id, fotos: updatedFotos });
    }

    for (const d of developments) {
      if (!d.fotos || d.fotos.length === 0) continue;
      const updatedFotos = [...d.fotos];
      for (let i = 0; i < updatedFotos.length; i++) {
        const f = updatedFotos[i];
        setReapplyProgress(`Reprocessando foto ${done + 1} de ${totalWatermarkablePhotos}...`);
        try {
          const processed = await processImageForPublication(
            f.originalUrl,
            f.nome || f.id,
            activeLogoUrl,
            true,
            cfgDraft.marcaDagua,
            d.aplicarMarcaDagua !== false
          );
          const pubRes = await uploadFileDirect(processed.publicaBlob, processed.publicaFileName, 'image');
          updatedFotos[i] = { ...f, publicaUrl: pubRes.url, marcaAplicada: processed.marcaAplicada };
          done++;
        } catch {
          failed++;
        }
      }
      await updateDevelopment({ id: d.id, fotos: updatedFotos });
    }

    setReapplyProgress(null);
    await loadAllAdminData();
    await onCatalogChanged();
    setFeedback({
      type: failed > 0 ? 'err' : 'ok',
      text: `Reaplicação concluída: ${done} foto(s) atualizada(s), ${failed} falha(s).`,
    });
  };

  const handleExportLeadsCsv = () => {
    const headers = ['Data', 'Nome', 'Telefone', 'E-mail', 'Interesse', 'Referência', 'Status', 'Origem', 'Observações'];
    const rows = leads.map((l) => [
      l.createdAt,
      l.nome,
      l.telefone,
      l.email,
      l.interesse,
      l.referenciaTitulo || '',
      l.status,
      l.origem,
      l.observacoes || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredProps = properties.filter((p) => {
    if (propStatusFilter !== 'todos' && p.status !== propStatusFilter) return false;
    if (propSearch && !`${p.titulo} ${p.codigo} ${p.bairro}`.toLowerCase().includes(propSearch.toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredLeads = leads.filter((l) => {
    if (leadStatusFilter !== 'todos' && l.status !== leadStatusFilter) return false;
    if (leadSearch && !`${l.nome} ${l.telefone} ${l.email} ${l.referenciaTitulo}`.toLowerCase().includes(leadSearch.toLowerCase())) {
      return false;
    }
    return true;
  });

  const publishedCount = properties.filter((p) => p.status === 'publicado').length;
  const hiddenCount = properties.filter((p) => p.status !== 'publicado').length;
  const featuredCount = properties.filter((p) => p.destaque).length;
  const newLeadsCount = leads.filter((l) => l.status === 'novo').length;

  return (
    <div className="min-h-screen bg-[#FAF7F1] text-[#14161A]">
      {/* Admin Top Header */}
      <header className="bg-[#FFFDF9] border-b border-[#EFE7DA] px-4 sm:px-8 py-4 sticky top-0 z-30">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h1 className="font-display text-2xl text-[#14161A]">{config.nomeCorretor}</h1>
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#8A8378]">
              Painel Administrativo · {adminEmail}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.16em] cursor-pointer hover:border-[#B08D4C] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Ver site
            </button>
            <button
              type="button"
              onClick={async () => {
                await logoutAdmin();
                await signOutFirebase().catch(() => {});
                onLogout();
              }}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.16em] cursor-pointer hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-[1380px] mx-auto mt-4 flex gap-2 overflow-x-auto pb-1">
          {(
            [
              ['dashboard', 'Visão Geral'],
              ['imoveis', `Imóveis (${properties.length})`],
              ['empreendimentos', `Empreendimentos (${developments.length})`],
              ['landingpages', `Landing Pages (${landingPages.length})`],
              ['leads', `Leads (${leads.length})`],
              ['configuracoes', 'Configurações & Marca d’Água'],
            ] as Array<[AdminTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2 min-h-[40px] rounded-full text-xs uppercase tracking-[0.16em] whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#14161A] text-[#FAF7F1] border-[#14161A]'
                  : 'bg-[#FAF7F1] text-[#14161A] border-[#EFE7DA] hover:border-[#B08D4C]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-[1380px] mx-auto px-4 sm:px-8 py-8 space-y-6">
        {storageMode === 'vercel-missing-token' && (
          <div className="rounded-2xl p-4 bg-[#FFFDF9] border border-[#B08D4C] text-xs text-[#14161A] space-y-1">
            <p className="uppercase tracking-[0.16em] text-[#B08D4C] font-medium">
              Atenção: BLOB_READ_WRITE_TOKEN não configurada na Vercel
            </p>
            <p className="text-[#8A8378]">
              Conecte um Vercel Blob Store e adicione <code className="text-[#14161A]">BLOB_READ_WRITE_TOKEN</code> nas
              variáveis de ambiente para persistir imóveis, configurações e uploads na Vercel, ou conecte sua conta
              Google Firebase na aba Configurações.
            </p>
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
              feedback.type === 'ok'
                ? 'bg-[#FFFDF9] border-[#B08D4C] text-[#14161A]'
                : 'bg-[#FBF2F2] border-[#E5C5C5] text-[#8C2F2F]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="px-3 py-1 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-[11px] uppercase tracking-[0.12em] cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-[#8A8378]">Carregando painel...</div>
        ) : (
          <>
            {/* DASHBOARD */}
            {tab === 'dashboard' && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                  {[
                    ['Publicados', publishedCount],
                    ['Rascunhos / Ocultos', hiddenCount],
                    ['Destaques', featuredCount],
                    ['Empreendimentos', developments.length],
                    ['Landing Pages', landingPages.length],
                    ['Leads Novos', newLeadsCount],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-5">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#8A8378]">{label}</p>
                      <p className="mt-2 font-display text-4xl text-[#14161A] tabular-nums">{val}</p>
                    </div>
                  ))}
                </div>

                {/* Real Metrics Only */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-4">
                    <h2 className="font-display text-2xl">Métricas Reais Registradas</h2>
                    {analytics &&
                    (analytics.pageViews > 0 ||
                      analytics.whatsappClicks > 0 ||
                      analytics.formSubmits > 0) ? (
                      <div className="grid grid-cols-2 gap-4 tabular-nums">
                        <div className="border-b border-[#EFE7DA] pb-3">
                          <span className="text-xs text-[#8A8378]">Visualizações de página</span>
                          <p className="font-display text-3xl text-[#14161A]">{analytics.pageViews}</p>
                        </div>
                        <div className="border-b border-[#EFE7DA] pb-3">
                          <span className="text-xs text-[#8A8378]">Cliques no WhatsApp</span>
                          <p className="font-display text-3xl text-[#B08D4C]">{analytics.whatsappClicks}</p>
                        </div>
                        <div className="border-b border-[#EFE7DA] pb-3">
                          <span className="text-xs text-[#8A8378]">Formulários enviados</span>
                          <p className="font-display text-3xl text-[#14161A]">{analytics.formSubmits}</p>
                        </div>
                        <div className="border-b border-[#EFE7DA] pb-3">
                          <span className="text-xs text-[#8A8378]">Compartilhamentos</span>
                          <p className="font-display text-3xl text-[#14161A]">{analytics.shareClicks}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[#8A8378]">
                        Sem dados ainda. As métricas serão exibidas aqui conforme os visitantes acessarem o site público.
                      </p>
                    )}
                  </div>

                  <div className="lg:col-span-6 rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-4">
                    <h2 className="font-display text-2xl">Atividades Recentes do Painel</h2>
                    {auditLogs.length === 0 ? (
                      <p className="text-sm text-[#8A8378]">Sem atividades registradas ainda.</p>
                    ) : (
                      <ul className="space-y-2.5 max-h-60 overflow-y-auto text-xs">
                        {auditLogs.slice(0, 10).map((log) => (
                          <li
                            key={log.id}
                            className="flex justify-between gap-4 border-b border-[#EFE7DA]/60 pb-2"
                          >
                            <span className="text-[#14161A]">
                              {log.acao} · <span className="text-[#8A8378]">{log.entidade}</span>
                            </span>
                            <span className="text-[#8A8378] tabular-nums shrink-0">
                              {new Date(log.createdAt).toLocaleString('pt-BR')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* IMÓVEIS CRUD */}
            {tab === 'imoveis' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-5">
                  <div className="flex flex-wrap gap-3 flex-1">
                    <input
                      type="text"
                      value={propSearch}
                      onChange={(e) => setPropSearch(e.target.value)}
                      placeholder="Buscar imóvel por título, código ou bairro"
                      className="min-h-[42px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm min-w-[240px]"
                    />
                    <select
                      value={propStatusFilter}
                      onChange={(e) => setPropStatusFilter(e.target.value)}
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                    >
                      <option value="todos">Todos os status</option>
                      <option value="publicado">Publicado</option>
                      <option value="rascunho">Rascunho</option>
                      <option value="oculto">Oculto</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingProperty(undefined);
                      setPropertyModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer hover:bg-[#B08D4C] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Novo imóvel
                  </button>
                </div>

                {filteredProps.length === 0 ? (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-12 text-center space-y-3">
                    <p className="font-display text-2xl">Nenhum imóvel cadastrado</p>
                    <p className="text-sm text-[#8A8378]">
                      O catálogo nasce vazio por regra. Clique em “Novo imóvel” para cadastrar o primeiro imóvel real.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredProps.map((p, idx) => {
                      const cover = (p.fotos?.find((f) => f.capa) || p.fotos?.[0])?.publicaUrl || '';
                      return (
                        <div
                          key={p.id}
                          className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-4">
                            {cover ? (
                              <img src={cover} alt={p.titulo} className="w-20 h-20 rounded-xl object-cover border border-[#EFE7DA]" />
                            ) : (
                              <div className="w-20 h-20 rounded-xl bg-[#EFE7DA]/50 flex items-center justify-center text-xs text-[#8A8378]">
                                Sem capa
                              </div>
                            )}
                            <div>
                              <p className="text-[11px] uppercase tracking-[0.16em] text-[#8A8378]">
                                {p.codigo} · {p.status.toUpperCase()} {p.destaque ? '· DESTAQUE' : ''}
                              </p>
                              <h3 className="font-display text-xl text-[#14161A]">{p.titulo}</h3>
                              <p className="text-sm text-[#B08D4C] tabular-nums">
                                {formatBRL(p.preco, p.sobConsulta)}
                                {p.bairro ? ` · ${p.bairro}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              aria-label="Subir ordem"
                              onClick={() => handleMoveProperty(idx, -1)}
                              className="w-10 h-10 rounded-full flex items-center justify-center border border-[#EFE7DA] cursor-pointer hover:border-[#B08D4C] transition-colors"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Descer ordem"
                              onClick={() => handleMoveProperty(idx, 1)}
                              className="w-10 h-10 rounded-full flex items-center justify-center border border-[#EFE7DA] cursor-pointer hover:border-[#B08D4C] transition-colors"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const nextStatus = p.status === 'publicado' ? 'oculto' : 'publicado';
                                await updateProperty({ id: p.id, status: nextStatus });
                                await loadAllAdminData();
                                await onCatalogChanged();
                              }}
                              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                            >
                              {p.status === 'publicado' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              {p.status === 'publicado' ? 'Ocultar' : 'Publicar'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateProperty({ id: p.id, destaque: !p.destaque });
                                await loadAllAdminData();
                                await onCatalogChanged();
                              }}
                              className={`inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border text-xs cursor-pointer transition-colors ${
                                p.destaque ? 'border-[#B08D4C] text-[#B08D4C]' : 'border-[#EFE7DA] hover:border-[#B08D4C]'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" />
                              Destaque
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProperty(p);
                                setPropertyModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateProperty(p)}
                              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Duplicar
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteProperty(p.id);
                                await loadAllAdminData();
                                await onCatalogChanged();
                              }}
                              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] text-xs cursor-pointer hover:border-[#8C2F2F] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remover
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* EMPREENDIMENTOS CRUD */}
            {tab === 'empreendimentos' && (
              <div className="space-y-5">
                <div className="flex justify-between items-center rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-5">
                  <h2 className="font-display text-2xl">Empreendimentos</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDev(undefined);
                      setDevModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] cursor-pointer hover:bg-[#B08D4C] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Novo empreendimento
                  </button>
                </div>

                {developments.length === 0 ? (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-12 text-center space-y-2">
                    <p className="font-display text-2xl">Nenhum empreendimento cadastrado</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {developments.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#8A8378]">
                            {d.statusObra} · {d.status.toUpperCase()}
                          </p>
                          <h3 className="font-display text-xl">{d.nome}</h3>
                          <p className="text-xs text-[#8A8378]">
                            {d.tipologias?.length || 0} tipologia(s) · {d.bairro || d.cidade}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateDevelopment({
                                id: d.id,
                                status: d.status === 'publicado' ? 'oculto' : 'publicado',
                              });
                              await loadAllAdminData();
                              await onCatalogChanged();
                            }}
                            className="px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                          >
                            {d.status === 'publicado' ? 'Ocultar' : 'Publicar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDev(d);
                              setDevModalOpen(true);
                            }}
                            className="px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDevelopment(d.id);
                              await loadAllAdminData();
                              await onCatalogChanged();
                            }}
                            className="px-4 min-h-[40px] rounded-full border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] text-xs cursor-pointer hover:border-[#8C2F2F] transition-colors"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* LANDING PAGES */}
            {tab === 'landingpages' && (
              <div className="space-y-6">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-4">
                  <h2 className="font-display text-2xl">Gerar Landing Page Comercial (/oferta/slug)</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <select
                      value={lpRef}
                      onChange={(e) => setLpRef(e.target.value)}
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                    >
                      <option value="">Selecione imóvel/empreendimento publicado</option>
                      {properties
                        .filter((p) => p.status === 'publicado')
                        .map((p) => (
                          <option key={p.id} value={`imovel:${p.id}`}>
                            Imóvel: {p.titulo}
                          </option>
                        ))}
                      {developments
                        .filter((d) => d.status === 'publicado')
                        .map((d) => (
                          <option key={d.id} value={`empreendimento:${d.id}`}>
                            Empreendimento: {d.nome}
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={lpTitle}
                      onChange={(e) => setLpTitle(e.target.value)}
                      placeholder="Título da oferta"
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                    />
                    <input
                      type="text"
                      value={lpSubtitle}
                      onChange={(e) => setLpSubtitle(e.target.value)}
                      placeholder="Subtítulo curto"
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!lpRef || !lpTitle.trim()) return;
                        const [referenciaTipo, referenciaId] = lpRef.split(':') as [
                          'imovel' | 'empreendimento',
                          string,
                        ];
                        await createLandingPage({
                          titulo: lpTitle.trim(),
                          subtitulo: lpSubtitle.trim(),
                          ctaTexto: lpCta,
                          referenciaTipo,
                          referenciaId,
                          status: 'publicado',
                        });
                        setLpTitle('');
                        setLpSubtitle('');
                        await loadAllAdminData();
                        await onCatalogChanged();
                      }}
                      className="min-h-[42px] px-6 rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                    >
                      Criar e publicar
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {landingPages.map((lp) => {
                    const url = `${window.location.origin}/oferta/${lp.slug}`;
                    return (
                      <div
                        key={lp.id}
                        className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-5 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#8A8378]">
                            {lp.status.toUpperCase()} · {lp.acessos} acessos · {lp.leadsCount} leads
                          </p>
                          <h3 className="font-display text-2xl">{lp.titulo}</h3>
                          <p className="text-xs text-[#B08D4C]">/oferta/{lp.slug}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(url)}
                            className="px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                          >
                            Copiar URL
                          </button>
                          <button
                            type="button"
                            onClick={() => onNavigate(`/oferta/${lp.slug}`)}
                            className="px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                          >
                            Abrir
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateLandingPage({
                                id: lp.id,
                                status: lp.status === 'publicado' ? 'oculto' : 'publicado',
                              });
                              await loadAllAdminData();
                              await onCatalogChanged();
                            }}
                            className="px-4 min-h-[40px] rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C] transition-colors"
                          >
                            {lp.status === 'publicado' ? 'Despublicar' : 'Publicar'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteLandingPage(lp.id);
                              await loadAllAdminData();
                              await onCatalogChanged();
                            }}
                            className="px-4 min-h-[40px] rounded-full border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] text-xs cursor-pointer hover:border-[#8C2F2F] transition-colors"
                          >
                            Excluir
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LEADS */}
            {tab === 'leads' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-3">
                    <input
                      type="text"
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      placeholder="Buscar lead..."
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                    />
                    <select
                      value={leadStatusFilter}
                      onChange={(e) => setLeadStatusFilter(e.target.value)}
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                    >
                      <option value="todos">Todos os status</option>
                      <option value="novo">Novo</option>
                      <option value="em_atendimento">Em atendimento</option>
                      <option value="agendado">Agendado</option>
                      <option value="convertido">Convertido</option>
                      <option value="perdido">Perdido</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportLeadsCsv}
                    className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.16em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Exportar CSV
                  </button>
                </div>

                {filteredLeads.length === 0 ? (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-12 text-center text-sm text-[#8A8378]">
                    Nenhum lead registrado até o momento.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredLeads.map((l) => (
                      <div key={l.id} className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-5 space-y-3">
                        <div className="flex flex-wrap justify-between gap-4">
                          <div>
                            <p className="text-[11px] uppercase tracking-[0.16em] text-[#8A8378]">
                              {new Date(l.createdAt).toLocaleString('pt-BR')} · {l.interesse} · {l.origem}
                            </p>
                            <h3 className="font-display text-2xl">{l.nome}</h3>
                            <p className="text-sm text-[#14161A]">
                              {l.telefone} {l.email ? `· ${l.email}` : ''}
                            </p>
                            {l.referenciaTitulo && (
                              <p className="text-xs text-[#B08D4C] mt-1">Imóvel/Oferta: {l.referenciaTitulo}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              value={l.status}
                              onChange={async (e) => {
                                await updateLead({ id: l.id, status: e.target.value as LeadStatus });
                                await loadAllAdminData();
                              }}
                              className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-xs uppercase tracking-[0.14em]"
                            >
                              <option value="novo">Novo</option>
                              <option value="em_atendimento">Em atendimento</option>
                              <option value="agendado">Agendado</option>
                              <option value="convertido">Convertido</option>
                              <option value="perdido">Perdido</option>
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteLead(l.id);
                                await loadAllAdminData();
                              }}
                              className="w-10 h-10 rounded-full flex items-center justify-center border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] hover:border-[#8C2F2F] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        {l.mensagem && <p className="text-sm text-[#8A8378]">{l.mensagem}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CONFIGURAÇÕES & MARCA D'ÁGUA */}
            {tab === 'configuracoes' && (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-2 border-b border-[#EFE7DA] pb-3">
                  {(
                    [
                      ['identidade', 'Identidade & Contato'],
                      ['watermark', 'Logo & Marca d’Água'],
                      ['hero', 'Vídeo de Entrada'],
                      ['tema', 'Tema Claro'],
                      ['integracoes', 'Integrações, Firebase & Backup'],
                    ] as Array<[ConfigSection, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCfgTab(id)}
                      className={`px-5 py-2 min-h-[40px] rounded-full text-xs uppercase tracking-[0.16em] border transition-colors cursor-pointer ${
                        cfgTab === id
                          ? 'bg-[#B08D4C] text-[#FFFDF9] border-[#B08D4C]'
                          : 'bg-[#FFFDF9] border-[#EFE7DA] hover:border-[#B08D4C]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Identidade */}
                {cfgTab === 'identidade' && (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          Nome do Corretor
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.nomeCorretor}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, nomeCorretor: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          Nome Comercial
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.nomeComercial}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, nomeComercial: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          CRECI
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.creci}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, creci: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          Cidade e Regiões atendidas
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.cidadeRegioes}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, cidadeRegioes: e.target.value })}
                          placeholder="Informe cidade/regiões"
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          Telefone / WhatsApp Principal
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.telefonePublico}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, telefonePublico: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          Telefone / WhatsApp Secundário
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.telefoneSecundario || ''}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, telefoneSecundario: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          WhatsApp (DDI + DDD + Número)
                        </label>
                        <input
                          type="text"
                          value={cfgDraft.whatsappNumero}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, whatsappNumero: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                        <label className="mt-1.5 inline-flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={cfgDraft.whatsappConfirmado}
                            onChange={(e) =>
                              setCfgDraft({ ...cfgDraft, whatsappConfirmado: e.target.checked })
                            }
                          />
                          WhatsApp confirmado (exibe botões WhatsApp no site)
                        </label>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          E-mail Público
                        </label>
                        <input
                          type="email"
                          value={cfgDraft.emailPublico}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, emailPublico: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                          Instagram URL
                        </label>
                        <input
                          type="url"
                          value={cfgDraft.instagramUrl}
                          onChange={(e) => setCfgDraft({ ...cfgDraft, instagramUrl: e.target.value })}
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                        Biografia / Manifesto
                      </label>
                      <textarea
                        rows={4}
                        value={cfgDraft.bio}
                        onChange={(e) => setCfgDraft({ ...cfgDraft, bio: e.target.value })}
                        placeholder="Escreva sua biografia profissional..."
                        className="w-full p-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFE7DA]">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-2">
                          Foto do Corretor
                        </label>
                        <div className="flex items-center gap-3">
                          {cfgDraft.fotoCorretorUrl && (
                            <img src={cfgDraft.fotoCorretorUrl} alt="Corretor" className="w-16 h-16 rounded-xl object-cover border border-[#EFE7DA]" />
                          )}
                          <label className="px-5 py-2.5 rounded-full border border-[#14161A] text-xs uppercase tracking-[0.14em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors cursor-pointer">
                            Enviar foto
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const res = await uploadFileDirect(f, `corretor-${f.name}`, 'image');
                                setCfgDraft({ ...cfgDraft, fotoCorretorUrl: res.url });
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-2">
                          Assinatura Transparente (PNG)
                        </label>
                        <div className="flex items-center gap-3">
                          {cfgDraft.assinaturaUrl && (
                            <img src={cfgDraft.assinaturaUrl} alt="Assinatura" className="h-12 w-auto rounded-lg border border-[#EFE7DA] p-1" />
                          )}
                          <label className="px-5 py-2.5 rounded-full border border-[#14161A] text-xs uppercase tracking-[0.14em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors cursor-pointer">
                            Enviar assinatura
                            <input
                              type="file"
                              accept="image/png,image/webp"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const res = await uploadFileDirect(f, `assinatura-${f.name}`, 'logo');
                                setCfgDraft({ ...cfgDraft, assinaturaUrl: res.url });
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingConfig}
                      onClick={() => handleSaveConfig(cfgDraft)}
                      className="inline-flex items-center gap-2 px-7 min-h-[46px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      {savingConfig ? 'Salvando...' : 'Salvar identidade'}
                    </button>
                  </div>
                )}

                {/* LOGO & MARCA D'ÁGUA */}
                {cfgTab === 'watermark' && (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                      <div className="lg:col-span-6 space-y-5">
                        <h3 className="font-display text-2xl">Logo Transparente & Prévia Xadrez</h3>

                        <div className="flex flex-wrap gap-2.5">
                          <label className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.16em] hover:bg-[#B08D4C] transition-colors cursor-pointer">
                            <Upload className="w-4 h-4" />
                            Enviar logo (SVG / PNG / JPG)
                            <input
                              type="file"
                              accept="image/svg+xml,image/png,image/webp,image/jpeg"
                              onChange={handleLogoUpload}
                              className="hidden"
                            />
                          </label>

                          {cfgDraft.logoUrl !== DEFAULT_TRANSPARENT_LOGO_URL && (
                            <button
                              type="button"
                              onClick={() => {
                                const next: BrokerConfig = {
                                  ...cfgDraft,
                                  logoUrl: DEFAULT_TRANSPARENT_LOGO_URL,
                                  logoTemTransparencia: true,
                                };
                                setCfgDraft(next);
                                setLogoWarning(null);
                                handleSaveConfig(next);
                              }}
                              className="inline-flex items-center gap-1.5 px-5 min-h-[44px] rounded-full border border-[#B08D4C] text-[#14161A] text-xs uppercase tracking-[0.14em] hover:bg-[#FAF7F1] cursor-pointer"
                            >
                              Restaurar logo oficial transparente
                            </button>
                          )}
                        </div>

                        <p className="text-xs text-[#8A8378]">
                          Qualquer foto enviada com fundo claro tem o fundo removido automaticamente para aplicação transparente sobre os imóveis.
                        </p>

                        {logoWarning && (
                          <div className="rounded-xl p-3 bg-[#FBF2F2] border border-[#E5C5C5] text-xs text-[#8C2F2F]">
                            {logoWarning}
                          </div>
                        )}

                        <div className="checkerboard-bg rounded-xl border border-[#EFE7DA] p-8 flex items-center justify-center min-h-[160px]">
                          <img
                            src={cfgDraft.logoUrl || DEFAULT_TRANSPARENT_LOGO_URL}
                            alt="Prévia da logo transparente sobre fundo xadrez"
                            className="max-h-28 w-auto object-contain"
                          />
                        </div>

                        <div className="space-y-4 pt-2 border-t border-[#EFE7DA]">
                          <label className="inline-flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={cfgDraft.marcaDagua.ativa}
                              onChange={(e) =>
                                setCfgDraft({
                                  ...cfgDraft,
                                  marcaDagua: { ...cfgDraft.marcaDagua, ativa: e.target.checked },
                                })
                              }
                            />
                            Aplicação automática de marca d’água em todas as fotos
                          </label>

                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                              Posição
                            </label>
                            <select
                              value={cfgDraft.marcaDagua.posicao}
                              onChange={(e) =>
                                setCfgDraft({
                                  ...cfgDraft,
                                  marcaDagua: {
                                    ...cfgDraft.marcaDagua,
                                    posicao: e.target.value as WatermarkPosition,
                                  },
                                })
                              }
                              className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                            >
                              <option value="inferior-direito">Canto inferior direito (Padrão)</option>
                              <option value="inferior-esquerdo">Canto inferior esquerdo</option>
                              <option value="superior-direito">Canto superior direito</option>
                              <option value="superior-esquerdo">Canto superior esquerdo</option>
                              <option value="centro">Centro</option>
                            </select>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span>Opacidade</span>
                              <span className="tabular-nums">{cfgDraft.marcaDagua.opacidade}%</span>
                            </div>
                            <input
                              type="range"
                              min={15}
                              max={85}
                              value={cfgDraft.marcaDagua.opacidade}
                              onChange={(e) =>
                                setCfgDraft({
                                  ...cfgDraft,
                                  marcaDagua: {
                                    ...cfgDraft.marcaDagua,
                                    opacidade: Number(e.target.value),
                                  },
                                })
                              }
                              className="w-full accent-[#B08D4C]"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span>Tamanho relativo à largura</span>
                              <span className="tabular-nums">{cfgDraft.marcaDagua.tamanhoRelativo}%</span>
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={32}
                              value={cfgDraft.marcaDagua.tamanhoRelativo}
                              onChange={(e) =>
                                setCfgDraft({
                                  ...cfgDraft,
                                  marcaDagua: {
                                    ...cfgDraft.marcaDagua,
                                    tamanhoRelativo: Number(e.target.value),
                                  },
                                })
                              }
                              className="w-full accent-[#B08D4C]"
                            />
                          </div>

                          <label className="inline-flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={cfgDraft.marcaDagua.sombraDiscreta}
                              onChange={(e) =>
                                setCfgDraft({
                                  ...cfgDraft,
                                  marcaDagua: {
                                    ...cfgDraft.marcaDagua,
                                    sombraDiscreta: e.target.checked,
                                  },
                                })
                              }
                            />
                            Realce luminoso discreto para leitura em fotos escuras e claras
                          </label>
                        </div>
                      </div>

                      <div className="lg:col-span-6 space-y-4">
                        <h3 className="font-display text-2xl">Prévia ao vivo sobre foto de exemplo</h3>
                        <canvas
                          ref={previewCanvasRef}
                          width={640}
                          height={440}
                          className="w-full rounded-xl border border-[#EFE7DA] bg-[#FAF7F1]"
                        />
                        <div className="flex flex-wrap gap-3 pt-2">
                          <button
                            type="button"
                            disabled={savingConfig}
                            onClick={() => handleSaveConfig(cfgDraft)}
                            className="px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                          >
                            Salvar ajustes de marca
                          </button>

                          {totalWatermarkablePhotos > 0 && (
                            <button
                              type="button"
                              onClick={() => setReapplyConfirmOpen(true)}
                              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#B08D4C] text-[#14161A] text-xs uppercase tracking-[0.16em] hover:bg-[#FAF7F1] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              Reaplicar nas fotos existentes ({totalWatermarkablePhotos})
                            </button>
                          )}
                        </div>
                        {reapplyProgress && (
                          <p className="text-xs text-[#B08D4C]">{reapplyProgress}</p>
                        )}
                      </div>
                    </div>

                    {reapplyConfirmOpen && (
                      <div className="rounded-2xl p-5 bg-[#FAF7F1] border border-[#B08D4C] space-y-3">
                        <p className="font-display text-xl">
                          Confirmar reaplicação em lote ({totalWatermarkablePhotos} fotos)?
                        </p>
                        <p className="text-xs text-[#8A8378]">
                          Todas as versões públicas serão geradas novamente a partir das fotos originais preservadas.
                        </p>
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={handleReapplyAllWatermarks}
                            className="px-6 min-h-[40px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.16em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                          >
                            Confirmar reaplicação
                          </button>
                          <button
                            type="button"
                            onClick={() => setReapplyConfirmOpen(false)}
                            className="px-6 min-h-[40px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.16em] hover:border-[#B08D4C] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* VÍDEO DE ENTRADA */}
                {cfgTab === 'hero' && (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-5">
                    <h3 className="font-display text-2xl">Vídeo de Entrada (Hero)</h3>
                    <p className="text-sm text-[#8A8378]">
                      Sem vídeo enviado, o site exibe entrada tipográfica clara de alto padrão. Ao enviar, muda automaticamente para o hero cinematográfico.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-2 rounded-xl border border-[#EFE7DA] p-4 bg-[#FAF7F1]">
                        <p className="text-xs uppercase tracking-[0.16em]">Vídeo Horizontal (Computador ≥768px)</p>
                        <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.14em] hover:bg-[#B08D4C] transition-colors cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          Enviar vídeo horizontal
                          <input
                            type="file"
                            accept="video/mp4,video/webm"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const res = await uploadFileDirect(f, `hero-desktop-${f.name}`, 'video');
                              setCfgDraft({ ...cfgDraft, heroVideoDesktopUrl: res.url });
                            }}
                          />
                        </label>
                        {cfgDraft.heroVideoDesktopUrl && (
                          <video src={cfgDraft.heroVideoDesktopUrl} controls className="w-full max-h-40 rounded-lg mt-2" />
                        )}
                      </div>

                      <div className="space-y-2 rounded-xl border border-[#EFE7DA] p-4 bg-[#FAF7F1]">
                        <p className="text-xs uppercase tracking-[0.16em]">Vídeo Vertical (Celular &lt;768px)</p>
                        <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.14em] hover:bg-[#B08D4C] transition-colors cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          Enviar vídeo vertical
                          <input
                            type="file"
                            accept="video/mp4,video/webm"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              const res = await uploadFileDirect(f, `hero-mobile-${f.name}`, 'video');
                              setCfgDraft({ ...cfgDraft, heroVideoMobileUrl: res.url });
                            }}
                          />
                        </label>
                        {cfgDraft.heroVideoMobileUrl && (
                          <video src={cfgDraft.heroVideoMobileUrl} controls className="w-full max-h-40 rounded-lg mt-2" />
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingConfig}
                      onClick={() => handleSaveConfig(cfgDraft)}
                      className="px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                    >
                      Salvar vídeo de entrada
                    </button>
                  </div>
                )}

                {/* TEMA CLARO */}
                {cfgTab === 'tema' && (
                  <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-6">
                    <h3 className="font-display text-2xl">Temas Claros Editoriais</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {(Object.keys(LIGHT_THEMES) as LightThemeId[]).map((id) => {
                        const t = LIGHT_THEMES[id];
                        const active = cfgDraft.tema === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setCfgDraft({ ...cfgDraft, tema: id, temaCustom: { ...t } })}
                            className={`text-left p-5 rounded-2xl border transition-colors cursor-pointer ${
                              active ? 'border-[#B08D4C] bg-[#FAF7F1]' : 'border-[#EFE7DA] bg-[#FFFDF9] hover:border-[#B08D4C]'
                            }`}
                          >
                            <div className="flex gap-2 mb-3">
                              <span className="w-5 h-5 rounded-full border border-[#EFE7DA]" style={{ backgroundColor: t.corFundo }} />
                              <span className="w-5 h-5 rounded-full border border-[#EFE7DA]" style={{ backgroundColor: t.corBorda }} />
                              <span className="w-5 h-5 rounded-full" style={{ backgroundColor: t.corDestaque }} />
                              <span className="w-5 h-5 rounded-full" style={{ backgroundColor: t.corTexto }} />
                            </div>
                            <p className="font-display text-xl text-[#14161A]">{t.nome}</p>
                            <p className="mt-1 text-xs text-[#8A8378]">{t.descricao}</p>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={savingConfig}
                      onClick={() => handleSaveConfig(cfgDraft)}
                      className="px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                    >
                      Aplicar tema selecionado
                    </button>
                  </div>
                )}

                {/* INTEGRAÇÕES, FIREBASE & BACKUP */}
                {cfgTab === 'integracoes' && (
                  <div className="space-y-6">
                    <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-4">
                      <h3 className="font-display text-2xl">Firebase & IA</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="rounded-xl p-4 bg-[#FAF7F1] border border-[#EFE7DA] space-y-2">
                          <p className="uppercase tracking-[0.16em] text-[#B08D4C]">Projeto Firebase Conectado</p>
                          <p>Project ID: <code>{firebaseInfo.projectId}</code></p>
                          <p>Firestore Database: <code>{firebaseInfo.databaseId}</code></p>
                          <p>
                            Sessão Google Firebase:{' '}
                            <strong>{auth.currentUser ? auth.currentUser.email : 'Não conectada'}</strong>
                          </p>
                          {!auth.currentUser && (
                            <button
                              type="button"
                              onClick={async () => {
                                await signInWithGoogleFirebase();
                                await syncConfigToFirestore(cfgDraft).catch(() => {});
                                setFeedback({ type: 'ok', text: 'Conta Google conectada ao Firebase!' });
                              }}
                              className="mt-2 px-5 py-2.5 rounded-full bg-[#14161A] text-[#FAF7F1] uppercase tracking-[0.14em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                            >
                              Conectar Google Firebase
                            </button>
                          )}
                        </div>

                        <div className="rounded-xl p-4 bg-[#FAF7F1] border border-[#EFE7DA] space-y-2">
                          <p className="uppercase tracking-[0.16em] text-[#B08D4C]">Módulos de IA</p>
                          <p>
                            Análise de fotos: <strong>{aiStatus.analyzeActive ? 'Ativa' : 'Inativa'}</strong> —{' '}
                            {aiStatus.analyzeMessage}
                          </p>
                          <p>
                            AI Property Cinematic (Vídeo IA):{' '}
                            <strong>{aiStatus.videoActive ? 'Ativo' : 'Inativo'}</strong> — {aiStatus.videoMessage}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-4">
                      <h3 className="font-display text-2xl">Analytics e Tag Manager (Opcional)</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                            Google Analytics 4 ID ({cfgDraft.integracoes.ga4Id ? 'Ativo' : 'Inativo'})
                          </label>
                          <input
                            type="text"
                            value={cfgDraft.integracoes.ga4Id}
                            onChange={(e) =>
                              setCfgDraft({
                                ...cfgDraft,
                                integracoes: { ...cfgDraft.integracoes, ga4Id: e.target.value },
                              })
                            }
                            placeholder="G-XXXXXXXXXX"
                            className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                            Google Tag Manager ID ({cfgDraft.integracoes.gtmId ? 'Ativo' : 'Inativo'})
                          </label>
                          <input
                            type="text"
                            value={cfgDraft.integracoes.gtmId}
                            onChange={(e) =>
                              setCfgDraft({
                                ...cfgDraft,
                                integracoes: { ...cfgDraft.integracoes, gtmId: e.target.value },
                              })
                            }
                            placeholder="GTM-XXXXXXX"
                            className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={savingConfig}
                        onClick={() => handleSaveConfig(cfgDraft)}
                        className="px-6 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
                      >
                        Salvar integrações
                      </button>
                    </div>

                    <div className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 space-y-4">
                      <h3 className="font-display text-2xl">Backups Automáticos & Restauração</h3>
                      {backups.length === 0 ? (
                        <p className="text-sm text-[#8A8378]">Nenhum backup gerado ainda.</p>
                      ) : (
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {backups.map((b) => (
                            <div
                              key={b.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 bg-[#FAF7F1] border border-[#EFE7DA] text-xs"
                            >
                              <span>
                                <strong>{b.entidade}</strong> · {new Date(b.createdAt).toLocaleString('pt-BR')}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await restoreBackupSnapshot(b.id);
                                  await loadAllAdminData();
                                  await onCatalogChanged();
                                  setFeedback({ type: 'ok', text: `Backup de ${b.entidade} restaurado.` });
                                }}
                                className="px-4 py-1.5 rounded-full border border-[#14161A] uppercase tracking-[0.14em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors cursor-pointer"
                              >
                                Restaurar
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {propertyModalOpen && (
        <PropertyFormModal
          initial={editingProperty}
          config={config}
          aiAnalyzeActive={aiStatus.analyzeActive}
          onClose={() => setPropertyModalOpen(false)}
          onSave={handleSaveProperty}
        />
      )}

      {devModalOpen && (
        <DevelopmentFormModal
          initial={editingDev}
          config={config}
          onClose={() => setDevModalOpen(false)}
          onSave={async (data) => {
            if (data.id) {
              await updateDevelopment(data as Partial<Development> & { id: string });
            } else {
              await createDevelopment(data);
            }
            await loadAllAdminData();
            await onCatalogChanged();
          }}
        />
      )}
    </div>
  );
}
