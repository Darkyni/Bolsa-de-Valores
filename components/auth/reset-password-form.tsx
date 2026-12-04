'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (password.length < 8) return setError('A senha precisa ter pelo menos 8 caracteres.');
    if (password !== confirmation) return setError('As senhas informadas não coincidem.');
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return setError('A autenticação não está configurada neste ambiente.');
    setBusy(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('O link de recuperação é inválido ou expirou. Solicite um novo link.');
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setMessage('Senha atualizada. Você já pode entrar novamente.');
      setPassword('');
      setConfirmation('');
      window.setTimeout(() => { router.replace('/login'); router.refresh(); }, 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível atualizar a senha.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" style={{ maxWidth: 520, padding: 24 }}>
      <div className="panel-heading"><div><span className="eyebrow">SEGURANÇA DA CONTA</span><h2>Definir nova senha</h2></div></div>
      <form className="portfolio-form" onSubmit={submit}>
        <label>Nova senha<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo de 8 caracteres"/></label>
        <label>Confirmar nova senha<input type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Digite a senha novamente"/></label>
        {error && <p role="alert" className="negative-value">{error}</p>}
        {message && <p role="status" className="positive-value">{message}</p>}
        <button className="primary-tool-button" type="submit" disabled={busy}>{busy ? 'Atualizando…' : 'Salvar nova senha'}</button>
      </form>
    </section>
  );
}
