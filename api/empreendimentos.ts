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
    const all = await readEntity<Development[]>('empreendimentos');
    const sorted = [...all].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
    const items = admin ? sorted : sorted.filter((d) => d.status === 'publicado');
    return res.status(200).json({ items });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as Partial<Development>;
    if (!body.nome || typeof body.nome !== 'string') {
      return res.status(400).json({ error: 'Nome do empreendimento é obrigatório.' });
    }
    const all = await readEntity<Development[]>('empreendimentos');
    const now = new Date().toISOString();
    const id = body.id && /^[a-zA-Z0-9_-]+$/.test(body.id) ? body.id : `emp-${Date.now()}`;
    const baseSlug = slugify(body.slug || body.nome);
    const uniqueSlug = all.some((d) => d.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const created: Development = {
      id,
      slug: uniqueSlug,
      nome: sanitizeString(body.nome, 200),
      construtora: sanitizeString(body.construtora, 160),
      cidade: sanitizeString(body.cidade, 120),
      bairro: sanitizeString(body.bairro, 120),
      statusObra: body.statusObra || 'lancamento',
      entregaPrevista: sanitizeString(body.entregaPrevista, 60),
      precoAPartir: typeof body.precoAPartir === 'number' ? body.precoAPartir : undefined,
      sobConsulta: Boolean(body.sobConsulta),
      descricao: sanitizeString(body.descricao, 10000),
      diferenciais: Array.isArray(body.diferenciais) ? body.diferenciais.slice(0, 30) : [],
      tipologias: Array.isArray(body.tipologias) ? body.tipologias : [],
      status: body.status || 'rascunho',
      destaque: Boolean(body.destaque),
      ordem: typeof body.ordem === 'number' ? body.ordem : all.length + 1,
      aplicarMarcaDagua: body.aplicarMarcaDagua !== false,
      fotos: Array.isArray(body.fotos) ? body.fotos : [],
      videoUrl: sanitizeString(body.videoUrl, 1000),
      videoDuracao: typeof body.videoDuracao === 'number' ? body.videoDuracao : undefined,
      plantas: Array.isArray(body.plantas) ? body.plantas : [],
      ownerId: admin.email,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await writeEntity('empreendimentos', [...all, created], { createBackup: true });
      await appendAuditLog('criar_empreendimento', 'empreendimento', created.id, admin.email);
      return res.status(201).json({ item: created });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao salvar empreendimento.' });
    }
  }

  if (req.method === 'PUT') {
    const body = (req.body || {}) as Partial<Development> & { bulk?: Development[] };
    const all = await readEntity<Development[]>('empreendimentos');

    if (Array.isArray(body.bulk)) {
      try {
        await writeEntity('empreendimentos', body.bulk, { createBackup: true });
        await appendAuditLog('atualizar_lote_empreendimentos', 'empreendimento', undefined, admin.email);
        return res.status(200).json({ items: body.bulk });
      } catch (err) {
        return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar lista.' });
      }
    }

    if (!body.id) {
      return res.status(400).json({ error: 'ID do empreendimento é obrigatório.' });
    }
    const idx = all.findIndex((d) => d.id === body.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Empreendimento não encontrado.' });
    }

    const existing = all[idx];
    const nextSlug = body.slug
      ? slugify(body.slug)
      : body.nome && body.nome !== existing.nome
        ? slugify(body.nome)
        : existing.slug;

    const updated: Development = {
      ...existing,
      ...body,
      id: existing.id,
      slug: all.some((d) => d.id !== existing.id && d.slug === nextSlug) ? `${nextSlug}-${existing.id.slice(-4)}` : nextSlug,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const nextAll = [...all];
    nextAll[idx] = updated;

    try {
      await writeEntity('empreendimentos', nextAll, { createBackup: true });
      await appendAuditLog('atualizar_empreendimento', 'empreendimento', updated.id, admin.email);
      return res.status(200).json({ item: updated });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar empreendimento.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = (req.query?.id as string) || ((req.body as { id?: string } | undefined)?.id ?? '');
    if (!id) {
      return res.status(400).json({ error: 'ID do empreendimento é obrigatório.' });
    }
    const all = await readEntity<Development[]>('empreendimentos');
    const target = all.find((d) => d.id === id);
    if (!target) {
      return res.status(404).json({ error: 'Empreendimento não encontrado.' });
    }
    const remaining = all.filter((d) => d.id !== id);
    try {
      await writeEntity('empreendimentos', remaining, { createBackup: true });
      await appendAuditLog('remover_empreendimento', 'empreendimento', id, admin.email);

      const props = await readEntity<Property[]>('imoveis');
      const usedUrls = new Set<string>();
      for (const d of remaining) {
        d.fotos?.forEach((f) => {
          if (f.originalUrl) usedUrls.add(f.originalUrl);
          if (f.publicaUrl) usedUrls.add(f.publicaUrl);
        });
        if (d.videoUrl) usedUrls.add(d.videoUrl);
      }
      for (const p of props) {
        p.fotos?.forEach((f) => {
          if (f.originalUrl) usedUrls.add(f.originalUrl);
          if (f.publicaUrl) usedUrls.add(f.publicaUrl);
        });
        if (p.videoUrl) usedUrls.add(p.videoUrl);
      }
      const candidateDelete: string[] = [];
      target.fotos?.forEach((f) => {
        if (f.originalUrl && !usedUrls.has(f.originalUrl)) candidateDelete.push(f.originalUrl);
        if (f.publicaUrl && !usedUrls.has(f.publicaUrl)) candidateDelete.push(f.publicaUrl);
      });
      if (target.videoUrl && !usedUrls.has(target.videoUrl)) candidateDelete.push(target.videoUrl);
      await deleteBlobUrls(candidateDelete);

      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao remover empreendimento.' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
