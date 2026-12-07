import { GoogleGenAI } from '@google/genai';
import { verifyRequestAdmin } from '../_lib/auth.js';
import { ApiRequest, ApiResponse, sanitizeString, setNoCacheHeaders } from '../_lib/http.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);

  if (req.method === 'GET') {
    const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
    return res.status(200).json({
      active: Boolean(key && key.trim().length > 0),
      message:
        key && key.trim().length > 0
          ? 'Análise editorial por IA ativa (rascunho revisável).'
          : 'Análise por IA inativa: falta configurar a credencial no servidor.',
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ error: 'Acesso administrativo obrigatório.' });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    return res.status(200).json({
      active: false,
      message: 'Análise por IA inativa: falta configurar a credencial (GEMINI_API_KEY ou GOOGLE_AI_API_KEY).',
    });
  }

  const body = (req.body || {}) as {
    imageBase64?: string;
    mimeType?: string;
    estilo?: string;
    dadosTecnicos?: {
      titulo?: string;
      tipo?: string;
      bairro?: string;
      cidade?: string;
      areaConstruida?: number;
      quartos?: number;
    };
  };

  if (!body.imageBase64) {
    return res.status(400).json({ error: 'Envie uma foto para análise.' });
  }

  const estilo = sanitizeString(body.estilo, 40) || 'luxuoso';
  const contextInfo = body.dadosTecnicos ? JSON.stringify(body.dadosTecnicos) : '{}';

  try {
    const ai = new GoogleGenAI({ apiKey });
    const cleanBase64 = body.imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const prompt = `Você é um redator editorial imobiliário sênior em português do Brasil.
Analise SOMENTE o que é visível nesta fotografia do imóvel e os dados técnicos confirmados pelo corretor (${contextInfo}).
REGRAS RÍGIDAS:
- NUNCA invente metragem, número de quartos, banheiros, endereço, bairro ou equipamento não visível na foto ou não informado nos dados técnicos.
- Responda em JSON válido com as chaves:
  - "ambiente": um dentre ["sala","cozinha","quarto","banheiro","varanda","fachada","piscina","jardim","garagem","lazer","outro"]
  - "acabamentos": array de strings curtas apenas do que é visível
  - "tituloSugerido": título editorial curto no estilo ${estilo}
  - "descricaoSugerida": texto editorial em 2 parágrafos curtos sem exageros ou promessas inventadas
  - "diferenciaisSugeridos": array com até 5 diferenciais visíveis
  - "seoDescription": meta description até 155 caracteres
  - "textoWhatsapp": mensagem curta para compartilhar no WhatsApp`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: body.mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    const parsed = JSON.parse(text);
    return res.status(200).json({
      active: true,
      rascunho: true,
      sugestao: parsed,
    });
  } catch (err) {
    return res.status(500).json({
      active: true,
      error: err instanceof Error ? err.message : 'Falha na análise de IA.',
    });
  }
}
