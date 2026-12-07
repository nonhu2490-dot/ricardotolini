import { ApiRequest, ApiResponse, setNoCacheHeaders } from '../_lib/http.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  return res.status(200).json({ ok: true });
}
