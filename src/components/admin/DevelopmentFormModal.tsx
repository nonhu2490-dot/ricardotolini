import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Plus, Trash2, Upload, X } from 'lucide-react';
import { extractVideoDuration, uploadFileDirect } from '../../lib/upload';
import { DEFAULT_TRANSPARENT_LOGO_URL, processImageForPublication } from '../../lib/watermark';
import type {
  BrokerConfig,
  Development,
  DevelopmentTypology,
  PropertyPhoto,
  PublishStatus,
} from '../../types/realestate';

interface DevelopmentFormModalProps {
  initial?: Development;
  config: BrokerConfig;
  onClose: () => void;
  onSave: (data: Partial<Development>) => Promise<void>;
}

export function DevelopmentFormModal({
  initial,
  config,
  onClose,
  onSave,
}: DevelopmentFormModalProps) {
  const [nome, setNome] = useState(initial?.nome || '');
  const [construtora, setConstrutora] = useState(initial?.construtora || '');
  const [cidade, setCidade] = useState(initial?.cidade || '');
  const [bairro, setBairro] = useState(initial?.bairro || '');
  const [statusObra, setStatusObra] = useState<Development['statusObra']>(
    initial?.statusObra || 'lancamento'
  );
  const [entregaPrevista, setEntregaPrevista] = useState(initial?.entregaPrevista || '');
  const [precoAPartir, setPrecoAPartir] = useState(
    initial?.precoAPartir ? String(initial.precoAPartir) : ''
  );
  const [sobConsulta, setSobConsulta] = useState(initial?.sobConsulta ?? false);
  const [descricao, setDescricao] = useState(initial?.descricao || '');
  const [diferenciaisText, setDiferenciaisText] = useState((initial?.diferenciais || []).join('\n'));
  const [tipologias, setTipologias] = useState<DevelopmentTypology[]>(initial?.tipologias || []);
  const [status, setStatus] = useState<PublishStatus>(initial?.status || 'rascunho');
  const [destaque, setDestaque] = useState(initial?.destaque ?? false);
  const [ordem, setOrdem] = useState(initial?.ordem ? String(initial.ordem) : '1');
  const [aplicarMarcaDagua, setAplicarMarcaDagua] = useState(initial?.aplicarMarcaDagua ?? true);
  const [fotos, setFotos] = useState<PropertyPhoto[]>(initial?.fotos || []);
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl || '');
  const [videoDuracao, setVideoDuracao] = useState<number | undefined>(initial?.videoDuracao);

  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLogoUrl =
    config.logoUrl && config.logoUrl.trim().length > 0
      ? config.logoUrl
      : DEFAULT_TRANSPARENT_LOGO_URL;

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added: PropertyPhoto[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadStatus(`Processando e enviando ${i + 1}/${files.length}...`);
      const processed = await processImageForPublication(
        file,
        file.name,
        activeLogoUrl,
        true,
        config.marcaDagua,
        aplicarMarcaDagua
      );
      const origRes = await uploadFileDirect(file, `original-${file.name}`, 'image');
      const pubRes = await uploadFileDirect(processed.publicaBlob, processed.publicaFileName, 'image');
      added.push({
        id: `dfoto-${Date.now()}-${i}`,
        nome: file.name,
        originalUrl: origRes.url,
        publicaUrl: pubRes.url,
        ordem: fotos.length + added.length,
        capa: fotos.length === 0 && added.length === 0,
        marcaAplicada: processed.marcaAplicada,
        largura: processed.width,
        altura: processed.height,
        processadaEm: new Date().toISOString(),
      });
    }
    setFotos((prev) => [...prev, ...added]);
    setUploadStatus(null);
    e.target.value = '';
  };

  const handleVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('Enviando vídeo...');
    try {
      const dur = await extractVideoDuration(file);
      const res = await uploadFileDirect(file, file.name, 'video');
      setVideoUrl(res.url);
      if (dur > 0) setVideoDuracao(dur);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar vídeo.');
    } finally {
      setUploadStatus(null);
      e.target.value = '';
    }
  };

  const addTypology = () => {
    setTipologias((prev) => [
      ...prev,
      {
        id: `tip-${Date.now()}`,
        nomePlanta: '',
        quartos: undefined,
        suites: undefined,
        areaPrivativa: undefined,
        precoAPartir: undefined,
        sobConsulta: false,
      },
    ]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      setError('Informe o nome do empreendimento.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...(initial?.id ? { id: initial.id } : {}),
        nome: nome.trim(),
        construtora: construtora.trim(),
        cidade: cidade.trim(),
        bairro: bairro.trim(),
        statusObra,
        entregaPrevista: entregaPrevista.trim(),
        precoAPartir: precoAPartir && !sobConsulta ? Number(precoAPartir) : undefined,
        sobConsulta,
        descricao: descricao.trim(),
        diferenciais: diferenciaisText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        tipologias,
        status,
        destaque,
        ordem: Number(ordem) || 1,
        aplicarMarcaDagua,
        fotos,
        videoUrl,
        videoDuracao,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar empreendimento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14161A]/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-[#FAF7F1] border border-[#EFE7DA] rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-5 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#EFE7DA] pb-4">
          <h2 className="font-display text-2xl sm:text-3xl text-[#14161A]">
            {initial ? 'Editar Empreendimento' : 'Novo Empreendimento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-11 h-11 rounded-full flex items-center justify-center border border-[#EFE7DA] bg-[#FFFDF9] hover:border-[#B08D4C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Nome do empreendimento *
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Construtora / Incorporadora
              </label>
              <input
                type="text"
                value={construtora}
                onChange={(e) => setConstrutora(e.target.value)}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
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
                Estágio da obra
              </label>
              <select
                value={statusObra}
                onChange={(e) => setStatusObra(e.target.value as Development['statusObra'])}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              >
                <option value="lancamento">Lançamento</option>
                <option value="em_obras">Em obras</option>
                <option value="pronto">Pronto</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Entrega prevista
              </label>
              <input
                type="text"
                value={entregaPrevista}
                onChange={(e) => setEntregaPrevista(e.target.value)}
                placeholder="Ex.: Dezembro/2028"
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] text-[#8A8378] mb-1">
                Preço a partir de (R$)
              </label>
              <input
                type="number"
                disabled={sobConsulta}
                value={precoAPartir}
                onChange={(e) => setPrecoAPartir(e.target.value)}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm disabled:opacity-50"
              />
              <label className="mt-1 inline-flex items-center gap-2 text-xs text-[#8A8378]">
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
                Status de publicação
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PublishStatus)}
                className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
              >
                <option value="rascunho">Rascunho</option>
                <option value="publicado">Publicado</option>
                <option value="oculto">Oculto</option>
              </select>
            </div>
          </div>

          {/* Repeatable Typologies */}
          <div className="bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-[#14161A]">Tipologias e Plantas</h3>
              <button
                type="button"
                onClick={addTypology}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.16em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar tipologia
              </button>
            </div>

            {tipologias.map((t, idx) => (
              <div
                key={t.id}
                className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 p-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] items-center"
              >
                <input
                  type="text"
                  placeholder="Nome da planta"
                  value={t.nomePlanta}
                  onChange={(e) =>
                    setTipologias((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, nomePlanta: e.target.value } : x))
                    )
                  }
                  className="col-span-2 min-h-[38px] px-2.5 bg-[#FFFDF9] border border-[#EFE7DA] text-xs"
                />
                <input
                  type="number"
                  placeholder="Quartos"
                  value={t.quartos ?? ''}
                  onChange={(e) =>
                    setTipologias((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, quartos: e.target.value ? Number(e.target.value) : undefined } : x
                      )
                    )
                  }
                  className="min-h-[38px] px-2.5 bg-[#FFFDF9] border border-[#EFE7DA] text-xs"
                />
                <input
                  type="number"
                  placeholder="Área m²"
                  value={t.areaPrivativa ?? ''}
                  onChange={(e) =>
                    setTipologias((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? { ...x, areaPrivativa: e.target.value ? Number(e.target.value) : undefined }
                          : x
                      )
                    )
                  }
                  className="min-h-[38px] px-2.5 bg-[#FFFDF9] border border-[#EFE7DA] text-xs"
                />
                <input
                  type="number"
                  placeholder="Preço R$"
                  value={t.precoAPartir ?? ''}
                  onChange={(e) =>
                    setTipologias((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? { ...x, precoAPartir: e.target.value ? Number(e.target.value) : undefined }
                          : x
                      )
                    )
                  }
                  className="min-h-[38px] px-2.5 bg-[#FFFDF9] border border-[#EFE7DA] text-xs"
                />
                <button
                  type="button"
                  onClick={() => setTipologias((prev) => prev.filter((_, i) => i !== idx))}
                  className="min-h-[38px] rounded-full border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Media */}
          <div className="bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.16em] hover:bg-[#B08D4C] transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Enviar fotos
                  <input type="file" multiple accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <label className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-full border border-[#14161A] text-xs uppercase tracking-[0.16em] hover:bg-[#14161A] hover:text-[#FAF7F1] transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Enviar vídeo
                  <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
                </label>
              </div>
              <div className="flex items-center gap-2">
                <img src={activeLogoUrl} alt="Logo transparente ativa" className="h-5 w-auto object-contain" />
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aplicarMarcaDagua}
                    onChange={(e) => setAplicarMarcaDagua(e.target.checked)}
                  />
                  Aplicar logo transparente como marca d’água
                </label>
              </div>
            </div>
            {uploadStatus && <p className="text-xs text-[#B08D4C]">{uploadStatus}</p>}
            {fotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {fotos.map((f) => (
                  <div key={f.id} className="border border-[#EFE7DA] rounded-xl p-2 bg-[#FAF7F1] space-y-1.5">
                    <img src={f.publicaUrl} alt="" className="w-full h-24 object-cover rounded-lg" />
                    <div className="flex justify-between gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setFotos((prev) => prev.map((x) => ({ ...x, capa: x.id === f.id })))}
                        className="px-2.5 py-0.5 rounded-full border border-[#EFE7DA] bg-[#FFFDF9] cursor-pointer"
                      >
                        {f.capa ? 'Capa' : 'Usar capa'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFotos((prev) => prev.filter((x) => x.id !== f.id))}
                        className="px-2.5 py-0.5 rounded-full border border-[#E5C5C5] bg-[#FBF2F2] text-[#8C2F2F] cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-5 space-y-4">
            <textarea
              rows={3}
              placeholder="Descrição completa do empreendimento"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
            />
            <textarea
              rows={2}
              placeholder="Diferenciais (1 por linha)"
              value={diferenciaisText}
              onChange={(e) => setDiferenciaisText(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm"
            />
            <div className="flex flex-wrap gap-6">
              <label className="inline-flex items-center gap-2 text-xs">
                <input type="checkbox" checked={destaque} onChange={(e) => setDestaque(e.target.checked)} />
                Empreendimento em destaque
              </label>
              <label className="inline-flex items-center gap-2 text-xs">
                Ordem:
                <input
                  type="number"
                  value={ordem}
                  onChange={(e) => setOrdem(e.target.value)}
                  className="w-20 min-h-[34px] px-3 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA]"
                />
              </label>
            </div>
          </div>

          {error && <p className="text-xs text-[#8C2F2F]">{error}</p>}

          <div className="flex justify-end gap-3">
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
              className="inline-flex items-center gap-2 px-7 min-h-[44px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar empreendimento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
