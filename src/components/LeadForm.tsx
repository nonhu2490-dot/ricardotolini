import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { submitLead } from '../lib/api';
import { submitPublicLeadToFirestore } from '../lib/firebase';
import type { Lead } from '../types/realestate';

interface LeadFormProps {
  defaultInterest?: Lead['interesse'];
  referenciaTipo?: Lead['referenciaTipo'];
  referenciaId?: string;
  referenciaTitulo?: string;
  origem: string;
  onOpenPrivacy: () => void;
}

export function LeadForm({
  defaultInterest = 'visita',
  referenciaTipo = 'geral',
  referenciaId,
  referenciaTitulo,
  origem,
  onOpenPrivacy,
}: LeadFormProps) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [interesse, setInteresse] = useState<Lead['interesse']>(defaultInterest);
  const [mensagem, setMensagem] = useState(
    referenciaTitulo ? `Gostaria de receber mais detalhes sobre: ${referenciaTitulo}` : ''
  );
  const [consentimentoLgpd, setConsentimentoLgpd] = useState(false);
  const [website, setWebsite] = useState(''); // Anti-spam honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (nome.trim().length < 2 || telefone.trim().length < 6) {
      setError('Informe seu nome e telefone para retorno.');
      return;
    }
    if (!consentimentoLgpd) {
      setError('Marque o consentimento com a Política de Privacidade.');
      return;
    }

    setSubmitting(true);
    const fallbackLeadId = `lead-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      let savedId = fallbackLeadId;
      try {
        const res = await submitLead({
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim(),
          mensagem: mensagem.trim(),
          interesse,
          referenciaTipo,
          referenciaId,
          referenciaTitulo,
          origem,
          consentimentoLgpd: true,
          website,
        });
        if (res.id) savedId = res.id;
      } catch (apiErr) {
        const msg = apiErr instanceof Error ? apiErr.message : '';
        if (!msg.includes('BLOB_READ_WRITE_TOKEN') && !msg.includes('503')) {
          throw apiErr;
        }
      }

      // Mirror / persist lead directly to Firestore
      await submitPublicLeadToFirestore({
        id: savedId,
        nome: nome.trim(),
        telefone: telefone.trim(),
        email: email.trim(),
        mensagem: mensagem.trim(),
        interesse,
        referenciaTipo,
        referenciaId,
        referenciaTitulo,
        origem,
        consentimentoLgpd: true,
        status: 'novo',
        observacoes: '',
        createdAt: new Date().toISOString(),
      });

      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar sua mensagem.');
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-2xl bg-[#FFFDF9] border border-[#B08D4C] p-6 sm:p-8 space-y-3">
        <div className="flex items-center gap-2.5 text-[#B08D4C]">
          <CheckCircle2 className="w-5 h-5" />
          <span className="text-xs uppercase tracking-[0.18em]">Solicitação registrada</span>
        </div>
        <h4 className="font-display text-2xl text-[#14161A]">Obrigado pelo contato, {nome}.</h4>
        <p className="text-sm text-[#8A8378] leading-relaxed">
          Sua solicitação foi encaminhada diretamente para atendimento reservado.
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setNome('');
            setTelefone('');
            setEmail('');
            setMensagem('');
            setConsentimentoLgpd(false);
          }}
          className="px-5 py-2.5 rounded-full border border-[#EFE7DA] bg-[#FAF7F1] text-xs uppercase tracking-[0.18em] text-[#14161A] hover:border-[#B08D4C] cursor-pointer"
        >
          Enviar nova mensagem
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl bg-[#FFFDF9] border border-[#EFE7DA] p-6 sm:p-8 space-y-5">
      {/* Honeypot anti-spam */}
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-2">
            Nome completo *
          </label>
          <input
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome"
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
          />
        </div>
        <div>
          <label className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-2">
            Telefone / WhatsApp *
          </label>
          <input
            type="tel"
            required
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            placeholder="(00) 00000-0000"
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-2">
            E-mail
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
          />
        </div>
        <div>
          <label className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-2">
            Objetivo
          </label>
          <select
            value={interesse}
            onChange={(e) => setInteresse(e.target.value as Lead['interesse'])}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
          >
            <option value="visita">Agendar visita</option>
            <option value="comprar">Comprar imóvel</option>
            <option value="alugar">Alugar imóvel</option>
            <option value="investir">Investir</option>
            <option value="vender">Anunciar / Vender imóvel</option>
            <option value="empreendimento">Conhecer empreendimento</option>
            <option value="informacoes">Solicitar informações</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[11px] uppercase tracking-[0.18em] text-[#8A8378] mb-2">
          Mensagem
        </label>
        <textarea
          rows={3}
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          placeholder="Descreva sua preferência de horário ou dúvida..."
          className="w-full p-4 rounded-xl bg-[#FAF7F1] border border-[#EFE7DA] text-sm text-[#14161A] focus:outline-none focus:border-[#B08D4C]"
        />
      </div>

      <label className="flex items-start gap-3 text-xs text-[#8A8378] cursor-pointer">
        <input
          type="checkbox"
          checked={consentimentoLgpd}
          onChange={(e) => setConsentimentoLgpd(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[#B08D4C]"
        />
        <span>
          Autorizo o tratamento dos meus dados exclusivamente para retorno deste atendimento, conforme a{' '}
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="underline text-[#14161A] hover:text-[#B08D4C] cursor-pointer"
          >
            Política de Privacidade (LGPD)
          </button>
          .
        </span>
      </label>

      {error && (
        <p role="alert" className="text-xs text-[#8C2F2F] bg-[#FBF2F2] border border-[#E5C5C5] rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors disabled:opacity-60 cursor-pointer"
      >
        {submitting ? 'Enviando...' : 'Enviar solicitação'}
      </button>
    </form>
  );
}
