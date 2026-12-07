import { verifyRequestAdmin } from './_lib/auth.js';
import { ApiRequest, ApiResponse, sanitizeString, setNoCacheHeaders, slugify } from './_lib/http.js';
import {
  appendAuditLog,
  deleteBlobUrls,
  Development,
  Property,
  readEntity,
  writeEntity,
} from './_lib/storage.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method === 'GET') {
    const admin = await verifyRequestAdmin(req.headers.authorization);
    const all = await readEntity<Property[]>('imoveis');
    const sorted = [...all].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
    const items = admin ? sorted : sorted.filter((p) => p.status === 'publicado');
    return res.status(200).json({ items });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as Partial<Property>;
    if (!body.titulo || typeof body.titulo !== 'string') {
      return res.status(400).json({ error: 'Título do imóvel é obrigatório.' });
    }
    const all = await readEntity<Property[]>('imoveis');
    const now = new Date().toISOString();
    const id = body.id && /^[a-zA-Z0-9_-]+$/.test(body.id) ? body.id : `imv-${Date.now()}`;
    const baseSlug = slugify(body.slug || body.titulo);
    const uniqueSlug = all.some((p) => p.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const created: Property = {
      id,
      slug: uniqueSlug,
      codigo: sanitizeString(body.codigo, 40) || `RT-${String(all.length + 1).padStart(3, '0')}`,
      titulo: sanitizeString(body.titulo, 200),
      finalidade: body.finalidade || 'venda',
      tipo: body.tipo || 'casa',
      preco: typeof body.preco === 'number' && !Number.isNaN(body.preco) ? body.preco : undefined,
      sobConsulta: Boolean(body.sobConsulta),
      cidade: sanitizeString(body.cidade, 120),
      bairro: sanitizeString(body.bairro, 120),
      enderecoPublico: sanitizeString(body.enderecoPublico, 240),
      exibirMapa: Boolean(body.exibirMapa),
      areaConstruida: typeof body.areaConstruida === 'number' ? body.areaConstruida : undefined,
      areaTotal: typeof body.areaTotal === 'number' ? body.areaTotal : undefined,
      quartos: typeof body.quartos === 'number' ? body.quartos : undefined,
      suites: typeof body.suites === 'number' ? body.suites : undefined,
      banheiros: typeof body.banheiros === 'number' ? body.banheiros : undefined,
      vagas: typeof body.vagas === 'number' ? body.vagas : undefined,
      condominio: typeof body.condominio === 'number' ? body.condominio : undefined,
      iptu: typeof body.iptu === 'number' ? body.iptu : undefined,
      descricao: sanitizeString(body.descricao, 10000),
      diferenciais: Array.isArray(body.diferenciais) ? body.diferenciais.slice(0, 30) : [],
      status: body.status || 'rascunho',
      destaque: Boolean(body.destaque),
      ordem: typeof body.ordem === 'number' ? body.ordem : all.length + 1,
      aplicarMarcaDagua: body.aplicarMarcaDagua !== false,
      fotos: Array.isArray(body.fotos) ? body.fotos : [],
      videoUrl: sanitizeString(body.videoUrl, 1000),
      videoDuracao: typeof body.videoDuracao === 'number' ? body.videoDuracao : undefined,
      plantas: Array.isArray(body.plantas) ? body.plantas : [],
      tourTipo: body.tourTipo || (Array.isArray(body.fotos) && body.fotos.length > 0 ? 'fotografico' : 'nenhum'),
      tour360Url: sanitizeString(body.tour360Url, 1000),
      tour3dUrl: sanitizeString(body.tour3dUrl, 1000),
      ownerId: admin.email,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await writeEntity('imoveis', [...all, created], { createBackup: true });
      await appendAuditLog('criar_imovel', 'imovel', created.id, admin.email);
      return res.status(201).json({ item: created });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao salvar imóvel.' });
    }
  }

  if (req.method === 'PUT') {
    const body = (req.body || {}) as Partial<Property> & { bulk?: Property[] };
    const all = await readEntity<Property[]>('imoveis');

    if (Array.isArray(body.bulk)) {
      try {
        await writeEntity('imoveis', body.bulk, { createBackup: true });
        await appendAuditLog('atualizar_lote_imoveis', 'imovel', undefined, admin.email);
        return res.status(200).json({ items: body.bulk });
      } catch (err) {
        return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar lista.' });
      }
    }

    if (!body.id) {
      return res.status(400).json({ error: 'ID do imóvel é obrigatório.' });
    }
    const idx = all.findIndex((p) => p.id === body.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Imóvel não encontrado.' });
    }

    const existing = all[idx];
    const nextSlug = body.slug
      ? slugify(body.slug)
      : body.titulo && body.titulo !== existing.titulo
        ? slugify(body.titulo)
        : existing.slug;

    const updated: Property = {
      ...existing,
      ...body,
      id: existing.id,
      slug: all.some((p) => p.id !== existing.id && p.slug === nextSlug) ? `${nextSlug}-${existing.id.slice(-4)}` : nextSlug,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const nextAll = [...all];
    nextAll[idx] = updated;

    try {
      await writeEntity('imoveis', nextAll, { createBackup: true });
      await appendAuditLog('atualizar_imovel', 'imovel', updated.id, admin.email);
      return res.status(200).json({ item: updated });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar imóvel.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = (req.query?.id as string) || ((req.body as { id?: string } | undefined)?.id ?? '');
    if (!id) {
      return res.status(400).json({ error: 'ID do imóvel é obrigatório.' });
    }
    const all = await readEntity<Property[]>('imoveis');
    const target = all.find((p) => p.id === id);
    if (!target) {
      return res.status(404).json({ error: 'Imóvel não encontrado.' });
    }

    const remaining = all.filter((p) => p.id !== id);
    try {
      await writeEntity('imoveis', remaining, { createBackup: true });
      await appendAuditLog('remover_imovel', 'imovel', id, admin.email);

      // Cleanup unshared Blob URLs
      const devs = await readEntity<Development[]>('empreendimentos');
      const usedUrls = new Set<string>();
      for (const p of remaining) {
        p.fotos?.forEach((f) => {
          if (f.originalUrl) usedUrls.add(f.originalUrl);
          if (f.publicaUrl) usedUrls.add(f.publicaUrl);
        });
        if (p.videoUrl) usedUrls.add(p.videoUrl);
        if (p.tour360Url) usedUrls.add(p.tour360Url);
        p.plantas?.forEach((d) => d.url && usedUrls.add(d.url));
      }
      for (const d of devs) {
        d.fotos?.forEach((f) => {
          if (f.originalUrl) usedUrls.add(f.originalUrl);
          if (f.publicaUrl) usedUrls.add(f.publicaUrl);
        });
        if (d.videoUrl) usedUrls.add(d.videoUrl);
      }
      const candidateDelete: string[] = [];
      target.fotos?.forEach((f) => {
        if (f.originalUrl && !usedUrls.has(f.originalUrl)) candidateDelete.push(f.originalUrl);
        if (f.publicaUrl && !usedUrls.has(f.publicaUrl)) candidateDelete.push(f.publicaUrl);
      });
      if (target.videoUrl && !usedUrls.has(target.videoUrl)) candidateDelete.push(target.videoUrl);
      if (target.tour360Url && !usedUrls.has(target.tour360Url)) candidateDelete.push(target.tour360Url);
      target.plantas?.forEach((d) => {
        if (d.url && !usedUrls.has(d.url)) candidateDelete.push(d.url);
      });
      await deleteBlobUrls(candidateDelete);

      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao remover imóvel.' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
