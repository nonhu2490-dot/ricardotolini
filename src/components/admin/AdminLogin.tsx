import { useState, type FormEvent } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { loginAdmin, setAuthSession } from '../../lib/api';
import { signInWithGoogleFirebase } from '../../lib/firebase';
import type { BrokerConfig } from '../../types/realestate';

interface AdminLoginProps {
  config: BrokerConfig;
  onSuccess: (email: string) => void;
  onNavigate: (path: string) => void;
}

export function AdminLogin({ config, onSuccess, onNavigate }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginAdmin(email.trim(), password);
      onSuccess(res.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciais inválidas.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const { user, idToken } = await signInWithGoogleFirebase();
      setAuthSession(`firebase:${idToken}`, user.email || 'admin');
      onSuccess(user.email || 'admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao autenticar com Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F1] text-[#14161A] flex flex-col justify-between p-5 sm:p-8">
      <div className="max-w-md w-full mx-auto pt-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-[#EFE7DA] bg-[#FFFDF9] text-xs uppercase tracking-[0.18em] text-[#8A8378] hover:text-[#14161A] hover:border-[#B08D4C] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao site público
        </button>
      </div>

      <div className="max-w-md w-full mx-auto bg-[#FFFDF9] border border-[#EFE7DA] rounded-2xl p-8 sm:p-10 space-y-6">
        <div className="space-y-3 border-b border-[#EFE7DA] pb-5">
          <img
            src={config.logoUrl || '/assets/logo-imoveis-tolini.svg'}
            alt={config.nomeComercial}
            referrerPolicy="no-referrer"
            className="h-14 w-auto object-contain"
          />
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#B08D4C]">
            <Lock className="w-3.5 h-3.5" />
            <span>Área Administrativa</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#14161A]">
            {config.nomeCorretor}
          </h1>
          <p className="text-xs text-[#8A8378]">
            CRECI {config.creci} · Gerenciamento de catálogo, marca d’água, landing pages e leads.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-1.5"
            >
              E-mail de acesso
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@..."
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-1.5"
            >
              Senha
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#8C2F2F] bg-[#FBF2F2] border border-[#E5C5C5] rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Validando...' : 'Entrar no painel'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#EFE7DA] space-y-3">
          <button
            type="button"
            disabled={googleLoading}
            onClick={handleGoogleLogin}
            className="w-full min-h-[44px] rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.16em] text-[#14161A] hover:border-[#B08D4C] transition-colors cursor-pointer"
          >
            {googleLoading ? 'Conectando...' : 'Entrar com Google (Firebase)'}
          </button>
          <p className="text-[11px] text-[#8A8378] leading-relaxed">
            Em ambiente Vercel, a senha também pode ser alterada pela variável de servidor{' '}
            <code className="text-[#14161A]">ADMIN_SENHA</code>.
          </p>
        </div>
      </div>

      <div className="max-w-md w-full mx-auto text-center text-[11px] text-[#8A8378] pb-4">
        {config.nomeComercial}
      </div>
    </div>
  );
}
