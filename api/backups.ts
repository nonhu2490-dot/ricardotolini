import { verifyRequestAdmin } from './_lib/auth.js';
import { ApiRequest, ApiResponse, setNoCacheHeaders } from './_lib/http.js';
import {
  appendAuditLog,
  AuditLog,
  getStorageMode,
  listBackups,
  readEntity,
  restoreBackup,
} from './_lib/storage.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);
  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  if (req.method === 'GET') {
    const [backups, auditLogs] = await Promise.all([
      listBackups(),
      readEntity<AuditLog[]>('auditlogs'),
    ]);
    return res.status(200).json({
      backups,
      auditLogs: auditLogs.slice(0, 40),
      storageMode: getStorageMode(),
    });
  }

  if (req.method === 'POST') {
    const body = (req.body || {}) as { backupId?: string };
    if (!body.backupId) {
      return res.status(400).json({ error: 'backupId obrigatório.' });
    }
    try {
      const restoredEntity = await restoreBackup(body.backupId);
      await appendAuditLog('restaurar_backup', restoredEntity, body.backupId, admin.email);
      return res.status(200).json({ ok: true, restoredEntity });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Erro ao restaurar backup.',
      });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
