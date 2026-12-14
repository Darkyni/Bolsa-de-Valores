import Link from 'next/link';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { AcademyLibrary } from '@/components/academy/academy-library';

export const metadata = { title: 'Krypton Academy | Formação financeira' };

export default function AcademyPage() {
  return <main className="tool-page academy-page">
    <style jsx>{`
      .academy-page{width:100%;min-width:0;overflow-x:clip;padding:clamp(18px,3vw,36px) clamp(14px,3vw,32px) 42px}
      .academy-page :global(.tool-page-inner){width:100%;max-width:1180px;min-width:0;margin:0 auto}
      .academy-page .back-link{display:inline-flex;align-items:center;gap:7px;margin:0 0 23px;padding:8px 11px;border:1px solid var(--border-subtle,#e4e8ec);border-radius:9px;background:var(--surface-primary,#fff);color:var(--text-secondary,#687782);font-size:11px;text-decoration:none}
      .academy-page .page-heading{display:block;margin:0 0 14px;min-width:0}
      .academy-page .page-heading .eyebrow{font-size:9px;letter-spacing:.14em;color:#54816f;font-weight:800}
      .academy-page .page-heading h1{font-size:clamp(24px,4vw,32px);line-height:1.15;letter-spacing:-.045em;margin:7px 0 6px}
      .academy-page .page-heading p{max-width:620px;font-size:12px;line-height:1.65;color:var(--text-secondary,#71808a);margin:0}
      .academy-page .tool-intro{display:flex;align-items:flex-start;gap:11px;width:100%;min-width:0;padding:12px 14px;margin:0;border:1px solid #e0eae4;border-radius:12px;background:#f4f8f5;color:#477663}
      .academy-page .tool-intro svg{flex:none;margin-top:1px}
      .academy-page .tool-intro p{min-width:0;margin:0;color:#647a70;font-size:11px;line-height:1.6;overflow-wrap:anywhere}
      @media(max-width:640px){.academy-page{padding:17px 13px 32px}.academy-page .back-link{margin-bottom:18px}.academy-page .page-heading{margin-bottom:12px}.academy-page .tool-intro{padding:11px;border-radius:10px}}
    `}</style>
    <div className="tool-page-inner">
      <Link href="/" className="back-link"><ArrowLeft size={14}/> Voltar ao painel</Link>
      <div className="page-heading"><div><div className="eyebrow">KRYPTON · FORMAÇÃO FINANCEIRA</div><h1>Academia financeira</h1><p>Conhecimento prático para compreender investimentos, avaliar riscos e construir decisões mais conscientes.</p></div></div>
      <div className="tool-intro"><GraduationCap size={18}/><p>Trilhas de aprendizagem com conteúdo teórico, exercícios críticos e fontes públicas. Seu progresso fica salvo neste dispositivo.</p></div>
      <AcademyLibrary />
    </div>
  </main>;
}
