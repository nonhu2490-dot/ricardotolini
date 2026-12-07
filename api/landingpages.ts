import { verifyRequestAdmin } from './_lib/auth.js';
import { ApiRequest, ApiResponse, sanitizeString, setNoCacheHeaders, slugify } from './_lib/http.js';
import { appendAuditLog, LandingPage, readEntity, writeEntity } from './_lib/storage.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method === 'GET') {
    const admin = await verifyRequestAdmin(req.headers.authorization);
    const all = await readEntity<LandingPage[]>('landingpages');
    const items = admin ? all : all.filter((l) => l.status === 'publicado');
    return res.status(200).json({ items });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as Partial<LandingPage>;
    if (!body.titulo || !body.referenciaId || !body.referenciaTipo) {
      return res.status(400).json({ error: 'Título e referência são obrigatórios.' });
    }
    const all = await readEntity<LandingPage[]>('landingpages');
    const now = new Date().toISOString();
    const id = body.id && /^[a-zA-Z0-9_-]+$/.test(body.id) ? body.id : `lp-${Date.now()}`;
    const baseSlug = slugify(body.slug || body.titulo);
    const uniqueSlug = all.some((l) => l.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const created: LandingPage = {
      id,
      slug: uniqueSlug,
      titulo: sanitizeString(body.titulo, 200),
      subtitulo: sanitizeString(body.subtitulo, 400),
      ctaTexto: sanitizeString(body.ctaTexto, 80) || 'Agendar visita privada',
      referenciaTipo: body.referenciaTipo,
      referenciaId: sanitizeString(body.referenciaId, 128),
      status: body.status || 'rascunho',
      acessos: 0,
      leadsCount: 0,
      ownerId: admin.email,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await writeEntity('landingpages', [created, ...all], { createBackup: true });
      await appendAuditLog('criar_landing_page', 'landingpage', created.id, admin.email);
      return res.status(201).json({ item: created });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao criar landing page.' });
    }
  }

  if (req.method === 'PUT') {
    const body = (req.body || {}) as Partial<LandingPage>;
    if (!body.id) return res.status(400).json({ error: 'ID obrigatório.' });
    const all = await readEntity<LandingPage[]>('landingpages');
    const idx = all.findIndex((l) => l.id === body.id);
    if (idx === -1) return res.status(404).json({ error: 'Landing page não encontrada.' });

    const existing = all[idx];
    const nextSlug = body.slug ? slugify(body.slug) : existing.slug;
    const updated: LandingPage = {
      ...existing,
      ...body,
      id: existing.id,
      slug: all.some((l) => l.id !== existing.id && l.slug === nextSlug) ? `${nextSlug}-${existing.id.slice(-4)}` : nextSlug,
      ownerId: existing.ownerId,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    const nextAll = [...all];
    nextAll[idx] = updated;
    try {
      await writeEntity('landingpages', nextAll, { createBackup: true });
      await appendAuditLog('atualizar_landing_page', 'landingpage', updated.id, admin.email);
      return res.status(200).json({ item: updated });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar landing page.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = (req.query?.id as string) || ((req.body as { id?: string } | undefined)?.id ?? '');
    if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
    const all = await readEntity<LandingPage[]>('landingpages');
    const remaining = all.filter((l) => l.id !== id);
    try {
      await writeEntity('landingpages', remaining, { createBackup: true });
      await appendAuditLog('remover_landing_page', 'landingpage', id, admin.email);
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao remover landing page.' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
