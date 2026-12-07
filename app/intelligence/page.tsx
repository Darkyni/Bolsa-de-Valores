import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Globe2, Newspaper } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PublicInternetSearch } from '@/components/intelligence/public-internet-search';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pesquisa na Internet | Krypton' };

export default async function IntelligencePage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return <main className="content"><section className="page-heading"><div><span className="eyebrow">KRYPTON · PESQUISA</span><h1>Pesquisa na Internet</h1><p>O serviço de autenticação não está configurado.</p></div></section></main>;
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/intelligence');

  return (
    <main className="content">
      <section className="page-heading">
        <div><span className="eyebrow">KRYPTON · FONTES ABERTAS</span><h1>Pesquisa na Internet</h1><p>Consulte fontes públicas diretamente. Resultados exibem origem, data, trecho e link para conferência.</p></div>
        <Globe2 size={28}/>
      </section>
      <PublicInternetSearch />
      <section className="panel" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div><span className="eyebrow">ACOMPANHAMENTO DE NOTÍCIAS</span><h2 style={{ margin: '6px 0' }}>Monitor de notícias</h2><p style={{ color: 'var(--muted)', margin: 0 }}>Acompanhe fontes e publicações monitoradas separadamente da busca sob demanda.</p></div>
          <Link href="/intelligence/news" className="primary-button" style={{ textDecoration: 'none', padding: '10px 16px', display: 'inline-flex', alignItems: 'center', gap: 8 }}><Newspaper size={16}/> Abrir monitor</Link>
        </div>
      </section>
    </main>
  );
}
