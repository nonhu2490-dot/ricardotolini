import { verifyRequestAdmin } from './_lib/auth.js';
import { ApiRequest, ApiResponse, setNoCacheHeaders } from './_lib/http.js';
import {
  appendAuditLog,
  BrokerConfig,
  getStorageMode,
  readEntity,
  writeEntity,
} from './_lib/storage.js';

import { createInitialBrokerConfig } from '../src/types/realestate.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method === 'GET') {
    const stored = await readEntity<BrokerConfig>('configuracao');
    const defaults = createInitialBrokerConfig();
    const config: BrokerConfig = {
      ...defaults,
      ...stored,
      logoUrl: stored?.logoUrl || defaults.logoUrl,
      logoTemTransparencia: stored?.logoUrl ? stored.logoTemTransparencia : true,
      fotoCorretorUrl: stored?.fotoCorretorUrl || defaults.fotoCorretorUrl,
      marcaDagua: { ...defaults.marcaDagua, ...(stored?.marcaDagua || {}) },
    };
    return res.status(200).json({
      config,
      storageMode: getStorageMode(),
    });
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    const admin = await verifyRequestAdmin(req.headers.authorization);
    if (!admin) {
      return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
    }

    const incoming = req.body as Partial<BrokerConfig>;
    if (!incoming || typeof incoming !== 'object' || !incoming.nomeCorretor) {
      return res.status(400).json({ error: 'Configuração inválida.' });
    }

    const current = await readEntity<BrokerConfig>('configuracao');
    const next: BrokerConfig = {
      ...current,
      ...incoming,
      updatedAt: new Date().toISOString(),
    };

    try {
      await writeEntity('configuracao', next, { createBackup: true });
      await appendAuditLog('atualizar_configuracao', 'configuracao', 'main', admin.email);
      return res.status(200).json({ config: next });
    } catch (err) {
      return res.status(503).json({
        error: err instanceof Error ? err.message : 'Erro ao gravar configuração.',
      });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
