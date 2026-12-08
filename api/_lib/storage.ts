import fs from 'fs';
import path from 'path';
import { put, list, del } from '@vercel/blob';
import {
  AnalyticsSummary,
  AuditLog,
  BackupEntry,
  BrokerConfig,
  createInitialBrokerConfig,
  Development,
  LandingPage,
  Lead,
  Property,
} from '../../src/types/realestate.js';

export type EntityName =
  | 'configuracao'
  | 'imoveis'
  | 'empreendimentos'
  | 'landingpages'
  | 'leads'
  | 'analytics'
  | 'auditlogs';

const LOCAL_DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_UPLOADS_DIR = path.resolve(LOCAL_DATA_DIR, 'uploads');
const LOCAL_BACKUPS_DIR = path.resolve(LOCAL_DATA_DIR, 'backups');

export function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN && process.env.BLOB_READ_WRITE_TOKEN.trim().length > 0);
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || process.env.VERCEL === 'true';
}

export function getStorageMode(): 'vercel-blob' | 'local-dev' | 'vercel-missing-token' {
  if (hasBlobToken()) return 'vercel-blob';
  if (isVercelRuntime()) return 'vercel-missing-token';
  return 'local-dev';
}

function ensureLocalDirs(): void {
  if (!fs.existsSync(LOCAL_DATA_DIR)) fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_UPLOADS_DIR)) fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_BACKUPS_DIR)) fs.mkdirSync(LOCAL_BACKUPS_DIR, { recursive: true });
}

function safeResolveIn(baseDir: string, relativeName: string): string {
  const clean = relativeName.replace(/[^a-zA-Z0-9._\-]/g, '_');
  const resolved = path.resolve(baseDir, clean);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Caminho inválido.');
  }
  return resolved;
}

function getDefaultData<T>(entity: EntityName): T {
  switch (entity) {
    case 'configuracao':
      return createInitialBrokerConfig() as unknown as T;
    case 'imoveis':
      return [] as unknown as T;
    case 'empreendimentos':
      return [] as unknown as T;
    case 'landingpages':
      return [] as unknown as T;
    case 'leads':
      return [] as unknown as T;
    case 'auditlogs':
      return [] as unknown as T;
    case 'analytics':
      return {
        pageViews: 0,
        propertyViews: {},
        developmentViews: {},
        landingViews: {},
        whatsappClicks: 0,
        shareClicks: 0,
        formSubmits: 0,
        recentEvents: [],
      } as unknown as T;
  }
}

export async function readEntity<T>(entity: EntityName): Promise<T> {
  const mode = getStorageMode();

  if (mode === 'vercel-blob') {
    const pathname = `data/${entity}.json`;
    try {
      const { blobs } = await list({ prefix: pathname, limit: 1 });
      const match = blobs.find((b) => b.pathname === pathname) || blobs[0];
      if (!match) {
        return getDefaultData<T>(entity);
      }
      const resp = await fetch(`${match.url}?t=${Date.now()}`, {
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!resp.ok) return getDefaultData<T>(entity);
      return (await resp.json()) as T;
    } catch {
      return getDefaultData<T>(entity);
    }
  }

  if (mode === 'vercel-missing-token') {
    return getDefaultData<T>(entity);
  }

  // local-dev
  ensureLocalDirs();
  const filePath = safeResolveIn(LOCAL_DATA_DIR, `${entity}.json`);
  if (!fs.existsSync(filePath)) {
    const initial = getDefaultData<T>(entity);
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return getDefaultData<T>(entity);
  }
}

export async function writeEntity<T>(
  entity: EntityName,
  data: T,
  options: { createBackup?: boolean } = { createBackup: true }
): Promise<void> {
  const mode = getStorageMode();

  if (mode === 'vercel-missing-token') {
    throw new Error(
      'BLOB_READ_WRITE_TOKEN não configurada na Vercel. Conecte um Vercel Blob Store e adicione BLOB_READ_WRITE_TOKEN nas variáveis de ambiente.'
    );
  }

  const serialized = JSON.stringify(data, null, 2);

  if (mode === 'vercel-blob') {
    if (options.createBackup && entity !== 'analytics' && entity !== 'auditlogs') {
      try {
        const previous = await readEntity<unknown>(entity);
        const ts = new Date().toISOString().replace(/[:.]/g, '-');
        await put(`data/backups/${entity}-${ts}.json`, JSON.stringify(previous, null, 2), {
          access: 'public',
          addRandomSuffix: false,
          contentType: 'application/json',
        });
      } catch {
        // Backup best-effort if first write
      }
    }

    await put(`data/${entity}.json`, serialized, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return;
  }

  // local-dev
  ensureLocalDirs();
  const filePath = safeResolveIn(LOCAL_DATA_DIR, `${entity}.json`);
  if (options.createBackup && fs.existsSync(filePath) && entity !== 'analytics' && entity !== 'auditlogs') {
    try {
      const prevRaw = fs.readFileSync(filePath, 'utf8');
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = safeResolveIn(LOCAL_BACKUPS_DIR, `${entity}-${ts}.json`);
      fs.writeFileSync(backupPath, prevRaw, 'utf8');
    } catch {
      // ignore backup error
    }
  }
  fs.writeFileSync(filePath, serialized, 'utf8');
}

export async function listBackups(): Promise<BackupEntry[]> {
  const mode = getStorageMode();
  if (mode === 'vercel-blob') {
    const { blobs } = await list({ prefix: 'data/backups/', limit: 50 });
    return blobs
      .map((b) => {
        const fileName = b.pathname.replace('data/backups/', '');
        const dashIdx = fileName.indexOf('-');
        const entidade = (dashIdx > 0 ? fileName.slice(0, dashIdx) : 'configuracao') as BackupEntry['entidade'];
        return {
          id: b.pathname,
          entidade,
          createdAt: b.uploadedAt instanceof Date ? b.uploadedAt.toISOString() : String(b.uploadedAt),
          url: b.url,
          itemCount: 0,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  if (mode === 'vercel-missing-token') return [];

  ensureLocalDirs();
  const files = fs.readdirSync(LOCAL_BACKUPS_DIR).filter((f) => f.endsWith('.json'));
  return files
    .map((f) => {
      const dashIdx = f.indexOf('-');
      const entidade = (dashIdx > 0 ? f.slice(0, dashIdx) : 'configuracao') as BackupEntry['entidade'];
      const full = safeResolveIn(LOCAL_BACKUPS_DIR, f);
      const stat = fs.statSync(full);
      let itemCount = 0;
      try {
        const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
        itemCount = Array.isArray(parsed) ? parsed.length : 1;
      } catch {
        itemCount = 0;
      }
      return {
        id: f,
        entidade,
        createdAt: stat.mtime.toISOString(),
        itemCount,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 40);
}

export async function restoreBackup(backupId: string): Promise<BackupEntry['entidade']> {
  const mode = getStorageMode();
  if (mode === 'vercel-missing-token') {
    throw new Error('BLOB_READ_WRITE_TOKEN não configurada na Vercel.');
  }

  if (mode === 'vercel-blob') {
    const { blobs } = await list({ prefix: backupId, limit: 1 });
    const match = blobs[0];
    if (!match) throw new Error('Backup não encontrado.');
    const fileName = match.pathname.replace('data/backups/', '');
    const entidade = fileName.slice(0, fileName.indexOf('-')) as BackupEntry['entidade'];
    const resp = await fetch(`${match.url}?t=${Date.now()}`);
    if (!resp.ok) throw new Error('Falha ao ler backup.');
    const data = await resp.json();
    await writeEntity(entidade, data, { createBackup: true });
    return entidade;
  }

  ensureLocalDirs();
  const full = safeResolveIn(LOCAL_BACKUPS_DIR, backupId);
  if (!fs.existsSync(full)) throw new Error('Backup não encontrado.');
  const entidade = backupId.slice(0, backupId.indexOf('-')) as BackupEntry['entidade'];
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  await writeEntity(entidade, data, { createBackup: true });
  return entidade;
}

export async function appendAuditLog(acao: string, entidade: string, entidadeId: string | undefined, actorEmail: string): Promise<void> {
  try {
    const logs = await readEntity<AuditLog[]>('auditlogs');
    const entry: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      acao,
      entidade,
      entidadeId,
      actorEmail,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...logs].slice(0, 100);
    await writeEntity('auditlogs', next, { createBackup: false });
  } catch {
    // Non-fatal
  }
}

export async function deleteBlobUrls(urls: string[]): Promise<void> {
  if (!hasBlobToken() || urls.length === 0) return;
  const blobUrls = urls.filter((u) => typeof u === 'string' && u.includes('.blob.vercel-storage.com'));
  if (blobUrls.length === 0) return;
  try {
    await del(blobUrls);
  } catch {
    // Best-effort cleanup
  }
}

export function saveLocalUpload(fileName: string, buffer: Buffer): string {
  ensureLocalDirs();
  const safeName = `${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._\-]/g, '_')}`;
  const target = safeResolveIn(LOCAL_UPLOADS_DIR, safeName);
  fs.writeFileSync(target, buffer);
  return `/api/uploads/${encodeURIComponent(safeName)}`;
}

export function readLocalUpload(fileName: string): { buffer: Buffer; contentType: string } | null {
  ensureLocalDirs();
  const target = safeResolveIn(LOCAL_UPLOADS_DIR, fileName);
  if (!fs.existsSync(target)) return null;
  const ext = path.extname(target).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.pdf': 'application/pdf',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
  };
  return {
    buffer: fs.readFileSync(target),
    contentType: mimeMap[ext] || 'application/octet-stream',
  };
}

export type {
  BrokerConfig,
  Property,
  Development,
  LandingPage,
  Lead,
  AnalyticsSummary,
  AuditLog,
};
