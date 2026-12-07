import { verifyRequestAdmin } from '../_lib/auth.js';
import { ApiRequest, ApiResponse, setNoCacheHeaders } from '../_lib/http.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  const provider = process.env.AI_VIDEO_PROVIDER;
  const active = Boolean(provider && provider.trim().length > 0);

  if (req.method === 'GET') {
    return res.status(200).json({
      active,
      status: active ? 'pronto' : 'inativo',
      message: active
        ? `Provedor de vídeo generativo configurado (${provider}).`
        : 'Geração de vídeo por IA (Veo / Vertex AI) preparada e inativa: falta credencial e aprovação de custo.',
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  if (!active) {
    return res.status(200).json({
      active: false,
      status: 'inativo',
      ilustrativo: true,
      message:
        'Módulo de vídeo generativo por IA preparado e inativo por falta de credencial (AI_VIDEO_PROVIDER). Use a apresentação animada honesta a partir das fotos reais ou envie um vídeo filmado no painel.',
    });
  }

  return res.status(202).json({
    active: true,
    status: 'aguardando',
    ilustrativo: true,
    jobId: `vid-${Date.now()}`,
    message: 'Tarefa registrada na fila. Todo vídeo gerado por IA será exibido com rótulo ilustrativo.',
  });
}
