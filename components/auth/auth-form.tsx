'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function AuthForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError('A autenticação ainda não está configurada neste ambiente. Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        router.replace(nextPath);
        router.refresh();
      } else {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + '/auth/callback?next=' + encodeURIComponent(nextPath) } });
        if (authError) throw authError;
        if (data.session) {
          router.replace(nextPath);
          router.refresh();
        } else {
          setMessage('Cadastro iniciado. Verifique seu e-mail para confirmar a conta antes de entrar.');
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a autenticação.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" style={{ maxWidth: 520, padding: 24 }}>
      <div className="panel-heading">
        <div><span className="eyebrow">CONTA KRYPTON</span><h2>{mode === 'signin' ? 'Entrar na conta' : 'Criar conta'}</h2></div>
      </div>
      <form className="portfolio-form" onSubmit={submit}>
        <label>E-mail<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com"/></label>
        <label>Senha<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo de 8 caracteres"/></label>
        {error && <p role="alert" className="negative-value">{error}</p>}
        {message && <p role="status" className="positive-value">{message}</p>}
        <button className="primary-tool-button" type="submit" disabled={busy}>{busy ? 'Aguarde…' : mode === 'signin' ? 'Entrar com segurança' : 'Criar minha conta'}</button>
      </form>
      <p style={{ marginTop: 18, color: 'var(--muted)', fontSize: 13 }}>
        {mode === 'signin' ? 'Ainda não possui conta?' : 'Já possui uma conta?'}{' '}
        <button type="button" className="text-button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage(''); }}>
          {mode === 'signin' ? 'Criar cadastro' : 'Voltar ao acesso'}
        </button>
      </p>
      <p className="tool-legal">O Krypton Investor não recebe senhas bancárias, não acessa corretoras e não movimenta recursos. Use uma senha exclusiva para esta plataforma.</p>
    </section>
  );
}
