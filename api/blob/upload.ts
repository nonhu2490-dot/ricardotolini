import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { verifyRequestAdmin } from '../_lib/auth.js';
import { ApiRequest, ApiResponse, setNoCacheHeaders } from '../_lib/http.js';
import { hasBlobToken } from '../_lib/storage.js';

const ALLOWED_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
  'model/gltf-binary',
  'model/gltf+json',
];

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório para upload.' });
  }

  if (!hasBlobToken()) {
    return res.status(503).json({
      error: 'BLOB_READ_WRITE_TOKEN não configurada no servidor.',
      fallbackLocalAvailable: process.env.VERCEL !== '1',
    });
  }

  try {
    const body = req.body as HandleUploadBody;
    const jsonResponse = await handleUpload({
      body,
      request: req as unknown as Request,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        let parsedPayload: { kind?: string; size?: number } = {};
        if (typeof clientPayload === 'string') {
          try {
            parsedPayload = JSON.parse(clientPayload);
          } catch {
            parsedPayload = {};
          }
        }
        const isVideo = parsedPayload.kind === 'video';
        const maxSize = isVideo ? 500 * 1024 * 1024 : 25 * 1024 * 1024;
        if (typeof parsedPayload.size === 'number' && parsedPayload.size > maxSize) {
          throw new Error(isVideo ? 'Vídeo excede o limite de 500 MB.' : 'Arquivo excede o limite de 25 MB.');
        }

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: maxSize,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            adminEmail: admin.email,
            kind: parsedPayload.kind || 'media',
          }),
        };
      },
      onUploadCompleted: async () => {
        // Metadata is recorded when the item is saved by the admin form
      },
    });

    return res.status(200).json(jsonResponse);
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Falha ao autorizar upload direto.',
    });
  }
}
