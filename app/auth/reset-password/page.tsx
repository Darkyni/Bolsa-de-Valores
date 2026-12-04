import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export default function ResetPasswordPage() {
  return (
    <main className="content">
      <section className="page-heading">
        <div><div className="eyebrow">KRYPTON INVESTOR · RECUPERAÇÃO DE ACESSO</div><h1>Recupere o acesso à sua conta.</h1><p>Defina uma nova senha exclusiva para proteger seu ambiente patrimonial.</p></div>
      </section>
      <ResetPasswordForm />
    </main>
  );
}
