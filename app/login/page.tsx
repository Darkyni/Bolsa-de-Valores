import { AuthForm } from '@/components/auth/auth-form';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const requested = params.next ?? '/investor';
  const nextPath = requested.startsWith('/') && !requested.startsWith('//') && !requested.includes('\\\\') ? requested : '/investor';

  return (
    <main className="content">
      <section className="page-heading">
        <div>
          <div className="eyebrow">KRYPTON INVESTOR · ACESSO PRIVADO</div>
          <h1>Seu patrimônio, sob seu controle.</h1>
          <p>Entre na sua conta para acessar sua carteira privada e seu histórico financeiro.</p>
        </div>
      </section>
      <AuthForm nextPath={nextPath}/>
    </main>
  );
}
