import { verifyRequestAdmin } from './_lib/auth.js';
import { ApiRequest, ApiResponse, sanitizeString, setNoCacheHeaders } from './_lib/http.js';
import { AnalyticsSummary, LandingPage, readEntity, writeEntity } from './_lib/storage.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method === 'GET') {
    const admin = await verifyRequestAdmin(req.headers.authorization);
    if (!admin) {
      return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
    }
    const summary = await readEntity<AnalyticsSummary>('analytics');
    return res.status(200).json({ summary });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as {
      type?: string;
      target?: string;
      source?: string;
    };
    const type = sanitizeString(body.type, 40);
    const target = sanitizeString(body.target, 160);
    const source = sanitizeString(body.source, 160);

    try {
      const summary = await readEntity<AnalyticsSummary>('analytics');
      if (type === 'page_view') summary.pageViews = (summary.pageViews || 0) + 1;
      if (type === 'property_view' && target) {
        summary.propertyViews = summary.propertyViews || {};
        summary.propertyViews[target] = (summary.propertyViews[target] || 0) + 1;
      }
      if (type === 'development_view' && target) {
        summary.developmentViews = summary.developmentViews || {};
        summary.developmentViews[target] = (summary.developmentViews[target] || 0) + 1;
      }
      if (type === 'landing_view' && target) {
        summary.landingViews = summary.landingViews || {};
        summary.landingViews[target] = (summary.landingViews[target] || 0) + 1;
        try {
          const lps = await readEntity<LandingPage[]>('landingpages');
          const idx = lps.findIndex((l) => l.id === target || l.slug === target);
          if (idx !== -1) {
            lps[idx] = { ...lps[idx], acessos: (lps[idx].acessos || 0) + 1 };
            await writeEntity('landingpages', lps, { createBackup: false });
          }
        } catch {
          // ignore
        }
      }
      if (type === 'whatsapp_click') summary.whatsappClicks = (summary.whatsappClicks || 0) + 1;
      if (type === 'share_click') summary.shareClicks = (summary.shareClicks || 0) + 1;

      summary.recentEvents = [
        { type, target, source, timestamp: new Date().toISOString() },
        ...(summary.recentEvents || []),
      ].slice(0, 100);

      await writeEntity('analytics', summary, { createBackup: false });
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(200).json({ ok: false });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
