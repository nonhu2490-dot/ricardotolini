import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { analyzePhotoWithAi, formatDuration } from '../../lib/api';
import { extractVideoDuration, uploadFileDirect } from '../../lib/upload';
import { DEFAULT_TRANSPARENT_LOGO_URL, processImageForPublication } from '../../lib/watermark';
import type {
  BrokerConfig,
  DocumentItem,
  Property,
  PropertyPhoto,
  PublishStatus,
} from '../../types/realestate';

interface PropertyFormModalProps {
  initial?: Property;
  config: BrokerConfig;
  aiAnalyzeActive: boolean;
  onClose: () => void;
  onSave: (data: Partial<Property>) => Promise<void>;
}

const ROOM_OPTIONS = [
  'Fachada',
  'Sala',
  'Cozinha',
  'Varanda',
  'Suíte',
  'Quarto',
  'Banheiro',
  'Área externa',
  'Piscina',
  'Jardim',
  'Garagem',
  'Lazer',
];

export function PropertyFormModal({
  initial,
  config,
  aiAnalyzeActive,
  onClose,
  onSave,
}: PropertyFormModalProps) {
  const [titulo, setTitulo] = useState(initial?.titulo || '');
  const [codigo, setCodigo] = useState(initial?.codigo || '');
  const [slug, setSlug] = useState(initial?.slug || '');
  const [finalidade, setFinalidade] = useState<Property['finalidade']>(initial?.finalidade || 'venda');
  const [tipo, setTipo] = useState<Property['tipo']>(initial?.tipo || 'casa');
  const [preco, setPreco] = useState(initial?.preco ? String(initial.preco) : '');
  const [sobConsulta, setSobConsulta] = useState(initial?.sobConsulta ?? false);
  const [cidade, setCidade] = useState(initial?.cidade || '');
  const [bairro, setBairro] = useState(initial?.bairro || '');
  const [enderecoPublico, setEnderecoPublico] = useState(initial?.enderecoPublico || '');
  const [exibirMapa, setExibirMapa] = useState(initial?.exibirMapa ?? false);
  const [areaConstruida, setAreaConstruida] = useState(
    initial?.areaConstruida ? String(initial.areaConstruida) : ''
  );
  const [areaTotal, setAreaTotal] = useState(initial?.areaTotal ? String(initial.areaTotal) : '');
  const [quartos, setQuartos] = useState(initial?.quartos !== undefined ? String(initial.quartos) : '');
  const [suites, setSuites] = useState(initial?.suites !== undefined ? String(initial.suites) : '');
  const [banheiros, setBanheiros] = useState(
    initial?.banheiros !== undefined ? String(initial.banheiros) : ''
  );
  const [vagas, setVagas] = useState(initial?.vagas !== undefined ? String(initial.vagas) : '');
  const [condominio, setCondominio] = useState(
    initial?.condominio ? String(initial.condominio) : ''
  );
  const [iptu, setIptu] = useState(initial?.iptu ? String(initial.iptu) : '');
  const [descricao, setDescricao] = useState(initial?.descricao || '');
  const [diferenciaisText, setDiferenciaisText] = useState((initial?.diferenciais || []).join('\n'));
  const [status, setStatus] = useState<PublishStatus>(initial?.status || 'rascunho');
  const [destaque, setDestaque] = useState(initial?.destaque ?? false);
  const [ordem, setOrdem] = useState(initial?.ordem ? String(initial.ordem) : '1');
  const [aplicarMarcaDagua, setAplicarMarcaDagua] = useState(initial?.aplicarMarcaDagua ?? true);

  const [fotos, setFotos] = useState<PropertyPhoto[]>(initial?.fotos || []);
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl || '');
  const [videoDuracao, setVideoDuracao] = useState<number | undefined>(initial?.videoDuracao);
  const [plantas, setPlantas] = useState<DocumentItem[]>(initial?.plantas || []);
  const [tourTipo, setTourTipo] = useState<Property['tourTipo']>(initial?.tourTipo || 'nenhum');
  const [tour360Url, setTour360Url] = useState(initial?.tour360Url || '');
  const [tour3dUrl, setTour3dUrl] = useState(initial?.tour3dUrl || '');

  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLogoUrl =
    config.logoUrl && config.logoUrl.trim().length > 0
      ? config.logoUrl
      : DEFAULT_TRANSPARENT_LOGO_URL;
  const logoReady = Boolean(activeLogoUrl && config.marcaDagua.ativa !== false);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);
    const added: PropertyPhoto[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        setUploadProgress(`Processando ${i + 1}/${files.length}: ${file.name}`);
        setUploadPercent(10);

        const processed = await processImageForPublication(
          file,
          file.name,
          activeLogoUrl,
          true,
          config.marcaDagua,
          aplicarMarcaDagua
        );

        setUploadProgress(`Enviando original ${i + 1}/${files.length}...`);
        const origRes = await uploadFileDirect(
          file,
          `original-${file.name}`,
          'image',
          (p) => setUploadPercent(Math.round(p * 0.5))
        );

        setUploadProgress(`Enviando versão pública ${i + 1}/${files.length}...`);
        const pubRes = await uploadFileDirect(
          processed.publicaBlob,
          processed.publicaFileName,
          'image',
          (p) => setUploadPercent(50 + Math.round(p * 0.5))
        );

        added.push({
          id: `foto-${Date.now()}-${i}`,
          nome: file.name,
          originalUrl: origRes.url,
          publicaUrl: pubRes.url,
          ordem: fotos.length + added.length,
          capa: fotos.length === 0 && added.length === 0,
          marcaAplicada: processed.marcaAplicada,
          largura: processed.width,
          altura: processed.height,
          marcaPosicao: processed.marcaAplicada ? config.marcaDagua.posicao : undefined,
          marcaOpacidade: processed.marcaAplicada ? config.marcaDagua.opacidade : undefined,
          marcaTamanho: processed.marcaAplicada ? config.marcaDagua.tamanhoRelativo : undefined,
          processadaEm: new Date().toISOString(),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : `Erro ao enviar ${file.name}`);
      }
    }

    if (added.length > 0) {
      setFotos((prev) => [...prev, ...added]);
      if (tourTipo === 'nenhum') setTourTipo('fotografico');
    }
    setUploadProgress(null);
    setUploadPercent(0);
    e.target.value = '';
  };

  const handleTogglePhotoWatermark = async (foto: PropertyPhoto, enable: boolean) => {
    if (!foto.originalUrl) return;
    setReprocessingId(foto.id);
    setError(null);
    try {
      const processed = await processImageForPublication(
        foto.originalUrl,
        foto.nome || foto.id,
        activeLogoUrl,
        true,
        config.marcaDagua,
        enable
      );
      const pubRes = await uploadFileDirect(
        processed.publicaBlob,
        processed.publicaFileName,
        'image'
      );
      setFotos((prev) =>
        prev.map((f) =>
          f.id === foto.id
            ? {
                ...f,
                publicaUrl: pubRes.url,
                marcaAplicada: processed.marcaAplicada,
                marcaPosicao: processed.marcaAplicada ? config.marcaDagua.posicao : undefined,
                marcaOpacidade: processed.marcaAplicada ? config.marcaDagua.opacidade : undefined,
                marcaTamanho: processed.marcaAplicada ? config.marcaDagua.tamanhoRelativo : undefined,
                processadaEm: new Date().toISOString(),
              }
            : f
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao reprocessar foto.');
    } finally {
      setReprocessingId(null);
    }
  };

  const handleVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setVideoProgress(0);
    try {
      const duration = await extractVideoDuration(file);
      const res = await uploadFileDirect(file, file.name, 'video', (pct) => setVideoProgress(pct));
      setVideoUrl(res.url);
      if (duration > 0) setVideoDuracao(duration);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar vídeo.');
    } finally {
      setVideoProgress(null);
      e.target.value = '';
    }
  };

  const handleDocumentUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFileDirect(file, file.name, 'document');
      setPlantas((prev) => [
        ...prev,
        { id: `doc-${Date.now()}`, nome: file.name, url: res.url, tipo: file.type },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar planta/documento.');
    } finally {
      e.target.value = '';
    }
  };

  const handleTour360Upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFileDirect(file, `360-${file.name}`, 'image');
      setTour360Url(res.url);
      setTourTipo('360');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar imagem 360°.');
    } finally {
      e.target.value = '';
    }
  };

  const handleTour3dUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFileDirect(file, file.name, 'model');
      setTour3dUrl(res.url);
      setTourTipo('3d');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar modelo 3D.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAiAnalyze = async () => {
    if (fotos.length === 0) {
      setAiNotice('Envie ao menos uma foto do imóvel antes de solicitar a análise.');
      return;
    }
    setAiLoading(true);
    setAiNotice(null);
    try {
      const target = fotos.find((f) => f.capa) || fotos[0];
      const resp = await fetch(target.publicaUrl || target.originalUrl);
      const blob = await resp.blob();
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Falha ao ler imagem.'));
        reader.readAsDataURL(blob);
      });

      const res = await analyzePhotoWithAi({
        imageBase64: base64,
        mimeType: blob.type || 'image/jpeg',
        estilo: 'luxuoso',
        dadosTecnicos: {
          titulo,
          tipo,
          bairro,
          cidade,
          areaConstruida: areaConstruida ? Number(areaConstruida) : undefined,
          quartos: quartos ? Number(quartos) : undefined,
        },
      });

      if (!res.active) {
        setAiNotice(res.message || 'Análise por IA inativa: falta configurar credencial no servidor.');
        return;
      }

      const sug = res.sugestao as {
        tituloSugerido?: string;
        descricaoSugerida?: string;
        diferenciaisSugeridos?: string[];
        ambiente?: string;
      };

      if (sug?.tituloSugerido && !titulo) setTitulo(sug.tituloSugerido);
      if (sug?.descricaoSugerida) setDescricao(sug.descricaoSugerida);
      if (Array.isArray(sug?.diferenciaisSugeridos) && sug.diferenciaisSugeridos.length > 0 && !diferenciaisText) {
        setDiferenciaisText(sug.diferenciaisSugeridos.join('\n'));
      }
      setAiNotice('Rascunho gerado por IA aplicado para sua revisão antes de publicar.');
    } catch (err) {
      setAiNotice(err instanceof Error ? err.message : 'Erro na análise por IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= fotos.length) return;
    const copy = [...fotos];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setFotos(copy.map((f, i) => ({ ...f, ordem: i })));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!titulo.trim()) {
      setError('Informe o título do imóvel.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...(initial?.id ? { id: initial.id } : {}),
        titulo: titulo.trim(),
        codigo: codigo.trim(),
        slug: slug.trim() || undefined,
        finalidade,
        tipo,
        preco: preco && !sobConsulta ? Number(preco) : undefined,
        sobConsulta,
        cidade: cidade.trim(),
        bairro: bairro.trim(),
        enderecoPublico: enderecoPublico.trim(),
        exibirMapa,
        areaConstruida: areaConstruida ? Number(areaConstruida) : undefined,
        areaTotal: areaTotal ? Number(areaTotal) : undefined,
        quartos: quartos !== '' ? Number(quartos) : undefined,
        suites: suites !== '' ? Number(suites) : undefined,
        banheiros: banheiros !== '' ? Number(banheiros) : undefined,
        vagas: vagas !== '' ? Number(vagas) : undefined,
        condominio: condominio ? Number(condominio) : undefined,
        iptu: iptu ? Number(iptu) : undefined,
        descricao: descricao.trim(),
        diferenciais: diferenciaisText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        status,
        destaque,
        ordem: Number(ordem) || 1,
        aplicarMarcaDagua,
        fotos: fotos.map((f, i) => ({ ...f, ordem: i })),
        videoUrl: videoUrl.trim(),
        videoDuracao,
        plantas,
        tourTipo,
        tour360Url: tour360Url.trim(),
        tour3dUrl: tour3dUrl.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar imóvel.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14161A]/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-[#FAF7F1] border border-[#EFE7DA] rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-5 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#EFE7DA] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#B08D4C]">
              {initial ? 'Editar imóvel' : 'Novo imóvel'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#14161A]">
              {titulo || 'Cadastro de imóvel'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-11 h-11 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FFFDF9] hover:border-[#B08D4C] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Core Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Título comercial *
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: Casa térrea com pátio interno"
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Código
              </label>
              <input
                type="text"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="RT-001"
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Finalidade
              </label>
              <select
                value={finalidade}
                onChange={(e) => setFinalidade(e.target.value as Property['finalidade'])}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              >
                <option value="venda">Venda</option>
                <option value="aluguel">Aluguel</option>
                <option value="temporada">Temporada</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Tipo
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as Property['tipo'])}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              >
                <option value="casa">Casa</option>
                <option value="apartamento">Apartamento</option>
                <option value="cobertura">Cobertura</option>
                <option value="terreno">Terreno</option>
                <option value="comercial">Comercial</option>
                <option value="rural">Rural</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Valor (R$)
              </label>
              <input
                type="number"
                disabled={sobConsulta}
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                placeholder="1500000"
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm disabled:opacity-50"
              />
              <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-[#8A8378] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sobConsulta}
                  onChange={(e) => setSobConsulta(e.target.checked)}
                />
                Sob consulta
              </label>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Cidade
              </label>
              <input
                type="text"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Bairro
              </label>
              <input
                type="text"
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Slug (URL)
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="gerado automaticamente"
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
          </div>

          {/* Numeric specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Área construída (m²)
              </label>
              <input
                type="number"
                value={areaConstruida}
                onChange={(e) => setAreaConstruida(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Área total (m²)
              </label>
              <input
                type="number"
                value={areaTotal}
                onChange={(e) => setAreaTotal(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Quartos
              </label>
              <input
                type="number"
                value={quartos}
                onChange={(e) => setQuartos(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Suítes
              </label>
              <input
                type="number"
                value={suites}
                onChange={(e) => setSuites(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Banheiros
              </label>
              <input
                type="number"
                value={banheiros}
                onChange={(e) => setBanheiros(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Vagas
              </label>
              <input
                type="number"
                value={vagas}
                onChange={(e) => setVagas(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Condomínio (R$)
              </label>
              <input
                type="number"
                value={condominio}
                onChange={(e) => setCondominio(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                IPTU (R$)
              </label>
              <input
                type="number"
                value={iptu}
                onChange={(e) => setIptu(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
          </div>

          {/* Photos & Automatic Watermark */}
          <div className="bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE7DA] pb-3">
              <div>
                <h3 className="font-display text-xl text-[#14161A] flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-[#B08D4C]" />
                  Fotos & Marca d’Água Transparente Automática
                </h3>
                <div className="flex items-center gap-2 mt-1.5">
                  <img
                    src={activeLogoUrl}
                    alt="Logo transparente ativa"
                    className="h-6 w-auto object-contain"
                  />
                  <p className="text-xs text-[#6B645A]">
                    {aplicarMarcaDagua
                      ? 'A logo transparente da Imóveis Tolini será aplicada automaticamente em todas as fotos enviadas (original preservada em paralelo).'
                      : 'Aplicação automática pausada para este imóvel.'}
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#14161A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aplicarMarcaDagua}
                  onChange={(e) => setAplicarMarcaDagua(e.target.checked)}
                />
                Aplicar marca d’água nas novas fotos
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.16em] cursor-pointer hover:bg-[#B08D4C] transition-colors">
                <Upload className="w-4 h-4" />
                Selecionar fotos
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAiAnalyze}
                className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.16em] cursor-pointer hover:border-[#B08D4C] transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#B08D4C]" />
                {aiLoading
                  ? 'Analisando...'
                  : aiAnalyzeActive
                    ? 'Sugerir descrição com IA'
                    : 'IA (inativa sem chave)'}
              </button>
            </div>

            {aiNotice && (
              <p className="text-xs text-[#8A8378] bg-[#FAF7F1] border border-[#EFE7DA] px-3 py-2">
                {aiNotice}
              </p>
            )}

            {uploadProgress && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-[#8A8378]">
                  <span>{uploadProgress}</span>
                  <span className="tabular-nums">{uploadPercent}%</span>
                </div>
                <div className="h-1.5 bg-[#EFE7DA] overflow-hidden">
                  <div className="h-full bg-[#B08D4C]" style={{ width: `${uploadPercent}%` }} />
                </div>
              </div>
            )}

            {fotos.length > 0 && (
              <div className="space-y-3">
                {fotos.map((foto, idx) => (
                  <div
                    key={foto.id}
                    className="border border-[#EFE7DA] bg-[#FAF7F1] rounded-xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                  >
                    {/* Before / After Comparison */}
                    <div className="sm:col-span-5 grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[9px] uppercase tracking-[0.14em] text-[#8A8378] mb-1">
                          Original preservado
                        </span>
                        <img
                          src={foto.originalUrl}
                          alt="Original"
                          className="w-full h-20 object-cover rounded-lg border border-[#EFE7DA]"
                        />
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase tracking-[0.14em] text-[#B08D4C] mb-1">
                          {foto.marcaAplicada ? 'Pública c/ marca' : 'Pública limpa'}
                        </span>
                        <img
                          src={foto.publicaUrl}
                          alt="Pública"
                          className="w-full h-20 object-cover rounded-lg border border-[#B08D4C]/40"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-4 space-y-2">
                      <select
                        value={foto.ambiente || ''}
                        onChange={(e) =>
                          setFotos((prev) =>
                            prev.map((f) => (f.id === foto.id ? { ...f, ambiente: e.target.value } : f))
                          )
                        }
                        className="w-full min-h-[36px] px-3 rounded-xl bg-[#FFFDF9] border border-[#EFE7DA] text-xs"
                      >
                        <option value="">Ambiente (opcional)</option>
                        {ROOM_OPTIONS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFotos((prev) =>
                              prev.map((f) => ({ ...f, capa: f.id === foto.id }))
                            )
                          }
                          className={`px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.14em] border cursor-pointer transition-colors ${
                            foto.capa
                              ? 'bg-[#14161A] text-[#FAF7F1] border-[#14161A]'
                              : 'bg-[#FFFDF9] border-[#EFE7DA]'
                          }`}
                        >
                          {foto.capa ? 'Capa ativa' : 'Definir capa'}
                        </button>

                        <button
                          type="button"
                          disabled={reprocessingId === foto.id}
                          onClick={() => handleTogglePhotoWatermark(foto, !foto.marcaAplicada)}
                          className="px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.14em] border border-[#EFE7DA] bg-[#FFFDF9] cursor-pointer hover:border-[#B08D4C] transition-colors"
                        >
                          {reprocessingId === foto.id
                            ? 'Processando...'
                            : foto.marcaAplicada
                              ? 'Remover marca'
                              : 'Reaplicar marca'}
                        </button>
                      </div>
                    </div>

                    <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        aria-label="Mover para cima"
                        onClick={() => movePhoto(idx, -1)}
                        className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FFFDF9] hover:border-[#B08D4C] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Mover para baixo"
                        onClick={() => movePhoto(idx, 1)}
                        className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FFFDF9] hover:border-[#B08D4C] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remover foto"
                        onClick={() => setFotos((prev) => prev.filter((f) => f.id !== foto.id))}
                        className="w-9 h-9 rounded-full flex items-center justify-center border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Direct Video Upload up to 500MB */}
          <div className="bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-xl text-[#14161A] flex items-center gap-2">
              <Video className="w-4 h-4 text-[#B08D4C]" />
              Vídeo Real do Imóvel (Direto ao Blob até 500 MB)
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.16em] cursor-pointer hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors">
                <Upload className="w-4 h-4" />
                Enviar vídeo (MP4 / WebM / MOV)
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={handleVideoUpload}
                  className="hidden"
                />
              </label>
              {videoDuracao ? (
                <span className="text-xs text-[#8A8378] tabular-nums">
                  Duração detectada: {formatDuration(videoDuracao)}
                </span>
              ) : null}
              {videoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setVideoUrl('');
                    setVideoDuracao(undefined);
                  }}
                  className="inline-flex items-center px-4 min-h-[38px] rounded-full border border-[#E5C5C5] bg-[#FBF2F2] text-xs text-[#8C2F2F] hover:border-[#8C2F2F] cursor-pointer"
                >
                  Remover vídeo
                </button>
              )}
            </div>
            {videoProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#8A8378]">
                  <span>Enviando vídeo diretamente ao armazenamento...</span>
                  <span className="tabular-nums">{videoProgress}%</span>
                </div>
                <div className="h-1.5 bg-[#EFE7DA]">
                  <div className="h-full bg-[#B08D4C]" style={{ width: `${videoProgress}%` }} />
                </div>
              </div>
            )}
            {videoUrl && (
              <div className="space-y-2">
                <video src={videoUrl} controls className="w-full max-h-60 bg-[#FAF7F1] border border-[#EFE7DA]" />
                {logoReady && (
                  <p className="text-[11px] text-[#8A8378]">
                    Marca no vídeo: aplicada como sobreposição no player (arquivo original preservado).
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Description, Differentials, Virtual Tour & Floorplans */}
          <div className="bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5 space-y-4">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Descrição completa
              </label>
              <textarea
                rows={4}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                  Diferenciais (1 por linha)
                </label>
                <textarea
                  rows={3}
                  value={diferenciaisText}
                  onChange={(e) => setDiferenciaisText(e.target.value)}
                  placeholder="Pé-direito alto&#10;Área gourmet integrada"
                  className="w-full p-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                />
              </div>

              <div className="space-y-3">
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378]">
                  Visita Virtual
                </label>
                <select
                  value={tourTipo}
                  onChange={(e) => setTourTipo(e.target.value as Property['tourTipo'])}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                >
                  <option value="nenhum">Sem visita virtual</option>
                  <option value="fotografico">Tour fotográfico (com as fotos reais)</option>
                  <option value="360">Tour 360° (foto panorâmica real)</option>
                  <option value="3d">Modelo 3D (.glb / .gltf)</option>
                </select>
                {tourTipo === '360' && (
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C]">
                    <Upload className="w-3.5 h-3.5" />
                    {tour360Url ? 'Trocar panorama 360°' : 'Enviar panorama 360°'}
                    <input type="file" accept="image/*" onChange={handleTour360Upload} className="hidden" />
                  </label>
                )}
                {tourTipo === '3d' && (
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C]">
                    <Upload className="w-3.5 h-3.5" />
                    {tour3dUrl ? 'Trocar modelo 3D' : 'Enviar modelo .glb / .gltf'}
                    <input type="file" accept=".glb,.gltf" onChange={handleTour3dUpload} className="hidden" />
                  </label>
                )}
                <div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#EFE7DA] text-xs cursor-pointer hover:border-[#B08D4C]">
                    <Upload className="w-3.5 h-3.5" />
                    Anexar planta / documento PDF
                    <input type="file" accept="application/pdf,image/*" onChange={handleDocumentUpload} className="hidden" />
                  </label>
                  {plantas.length > 0 && (
                    <span className="ml-2 text-xs text-[#8A8378]">{plantas.length} anexo(s)</span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFE7DA]">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                  Endereço público (opcional)
                </label>
                <input
                  type="text"
                  value={enderecoPublico}
                  onChange={(e) => setEnderecoPublico(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                />
                <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-[#8A8378] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exibirMapa}
                    onChange={(e) => setExibirMapa(e.target.checked)}
                  />
                  Autorizar exibição pública do endereço
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PublishStatus)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                  >
                    <option value="rascunho">Rascunho (privado)</option>
                    <option value="publicado">Publicado</option>
                    <option value="oculto">Oculto</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                    Ordem
                  </label>
                  <input
                    type="number"
                    value={ordem}
                    onChange={(e) => setOrdem(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
                  />
                </div>
                <label className="col-span-2 inline-flex items-center gap-2 text-xs text-[#14161A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={destaque}
                    onChange={(e) => setDestaque(e.target.checked)}
                  />
                  Marcar como imóvel em destaque
                </label>
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#8C2F2F] bg-[#FBF2F2] border border-[#E5C5C5] rounded-xl px-4 py-3">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-6 min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.18em] cursor-pointer hover:border-[#B08D4C]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-7 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar imóvel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
