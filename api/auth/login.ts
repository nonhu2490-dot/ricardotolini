import { signSessionToken, verifyAdminCredentials } from '../_lib/auth.js';
import { ApiRequest, ApiResponse, setNoCacheHeaders } from '../_lib/http.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  setNoCacheHeaders(res);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const body = (req.body || {}) as { email?: unknown; password?: unknown; senha?: unknown };
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password =
    typeof body.password === 'string'
      ? body.password
      : typeof body.senha === 'string'
        ? body.senha
        : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Informe e-mail e senha.' });
  }

  if (!verifyAdminCredentials(email, password)) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  }

  const token = signSessionToken(email);
  return res.status(200).json({
    token,
    email: email.toLowerCase(),
    role: 'administrador',
  });
}
