import { verifyRequestAdmin } from './_lib/auth.js';
import { ApiRequest, ApiResponse, sanitizeString, setNoCacheHeaders } from './_lib/http.js';
import {
  AnalyticsSummary,
  appendAuditLog,
  LandingPage,
  Lead,
  readEntity,
  writeEntity,
} from './_lib/storage.js';

const recentSubmitTimestamps = new Map<string, number>();

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method === 'POST') {
    const body = (req.body || {}) as Partial<Lead> & { website?: string };

    // Anti-spam honeypot
    if (body.website && body.website.trim().length > 0) {
      return res.status(200).json({ ok: true });
    }

    const ipKey = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'anon');
    const last = recentSubmitTimestamps.get(ipKey) || 0;
    if (Date.now() - last < 3000) {
      return res.status(429).json({ error: 'Aguarde alguns segundos antes de enviar outra solicitação.' });
    }

    const nome = sanitizeString(body.nome, 120);
    const telefone = sanitizeString(body.telefone, 40);
    const email = sanitizeString(body.email, 160);
    const mensagem = sanitizeString(body.mensagem, 2000);

    if (nome.length < 2 || telefone.length < 6) {
      return res.status(400).json({ error: 'Informe nome e telefone válidos.' });
    }
    if (!body.consentimentoLgpd) {
      return res.status(400).json({ error: 'É necessário concordar com a Política de Privacidade (LGPD).' });
    }

    recentSubmitTimestamps.set(ipKey, Date.now());

    const created: Lead = {
      id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nome,
      telefone,
      email,
      mensagem,
      interesse: body.interesse || 'informacoes',
      referenciaTipo: body.referenciaTipo || 'geral',
      referenciaId: sanitizeString(body.referenciaId, 128),
      referenciaTitulo: sanitizeString(body.referenciaTitulo, 200),
      origem: sanitizeString(body.origem, 200) || 'site',
      utmSource: sanitizeString(body.utmSource, 120),
      utmMedium: sanitizeString(body.utmMedium, 120),
      utmCampaign: sanitizeString(body.utmCampaign, 120),
      consentimentoLgpd: true,
      status: 'novo',
      observacoes: '',
      createdAt: new Date().toISOString(),
    };

    try {
      const all = await readEntity<Lead[]>('leads');
      await writeEntity('leads', [created, ...all], { createBackup: true });

      // Update real analytics form counter
      try {
        const analytics = await readEntity<AnalyticsSummary>('analytics');
        analytics.formSubmits = (analytics.formSubmits || 0) + 1;
        analytics.recentEvents = [
          { type: 'form_submit', target: created.referenciaTitulo || created.interesse, source: created.origem, timestamp: created.createdAt },
          ...(analytics.recentEvents || []),
        ].slice(0, 100);
        await writeEntity('analytics', analytics, { createBackup: false });
      } catch {
        // non-fatal
      }

      // If from a landing page, increment its leadsCount
      if (created.referenciaTipo === 'landing' && created.referenciaId) {
        try {
          const lps = await readEntity<LandingPage[]>('landingpages');
          const lpIdx = lps.findIndex((l) => l.id === created.referenciaId || l.slug === created.referenciaId);
          if (lpIdx !== -1) {
            lps[lpIdx] = { ...lps[lpIdx], leadsCount: (lps[lpIdx].leadsCount || 0) + 1 };
            await writeEntity('landingpages', lps, { createBackup: false });
          }
        } catch {
          // non-fatal
        }
      }

      return res.status(201).json({ ok: true, id: created.id });
    } catch (err) {
      return res.status(503).json({
        error: err instanceof Error ? err.message : 'Erro ao registrar solicitação.',
      });
    }
  }

  // All reads/updates/deletes on leads require admin authentication
  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  if (req.method === 'GET') {
    const items = await readEntity<Lead[]>('leads');
    return res.status(200).json({ items });
  }

  if (req.method === 'PUT') {
    const body = (req.body || {}) as Partial<Lead>;
    if (!body.id) return res.status(400).json({ error: 'ID obrigatório.' });
    const all = await readEntity<Lead[]>('leads');
    const idx = all.findIndex((l) => l.id === body.id);
    if (idx === -1) return res.status(404).json({ error: 'Lead não encontrado.' });

    const updated: Lead = {
      ...all[idx],
      status: body.status || all[idx].status,
      observacoes: typeof body.observacoes === 'string' ? sanitizeString(body.observacoes, 2000) : all[idx].observacoes,
      updatedAt: new Date().toISOString(),
    };
    const next = [...all];
    next[idx] = updated;
    try {
      await writeEntity('leads', next, { createBackup: true });
      await appendAuditLog('atualizar_lead', 'lead', updated.id, admin.email);
      return res.status(200).json({ item: updated });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar lead.' });
    }
  }

  if (req.method === 'DELETE') {
    const id = (req.query?.id as string) || ((req.body as { id?: string } | undefined)?.id ?? '');
    if (!id) return res.status(400).json({ error: 'ID obrigatório.' });
    const all = await readEntity<Lead[]>('leads');
    const next = all.filter((l) => l.id !== id);
    try {
      await writeEntity('leads', next, { createBackup: true });
      await appendAuditLog('remover_lead', 'lead', id, admin.email);
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(503).json({ error: err instanceof Error ? err.message : 'Erro ao remover lead.' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
