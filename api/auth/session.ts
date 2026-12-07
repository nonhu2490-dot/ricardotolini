import { verifyRequestAdmin } from '../_lib/auth.js';
import { ApiRequest, ApiResponse, setNoCacheHeaders } from '../_lib/http.js';
import { getStorageMode } from '../_lib/storage.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const admin = await verifyRequestAdmin(req.headers.authorization);
  if (!admin) {
    return res.status(401).json({ authenticated: false, error: 'Não autorizado.' });
  }

  return res.status(200).json({
    authenticated: true,
    email: admin.email,
    role: admin.role,
    storageMode: getStorageMode(),
  });
}
