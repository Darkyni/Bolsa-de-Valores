import Link from 'next/link';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { AcademyLibrary } from '@/components/academy/academy-library';

export const metadata = { title: 'Krypton Academy | Formação financeira' };

export default function AcademyPage() {
  return <main className="tool-page academy-page">
    <div className="tool-page-inner">
      <Link href="/" className="back-link"><ArrowLeft size={14}/> Voltar ao painel</Link>
      <div className="page-heading"><div><div className="eyebrow">KRYPTON · FORMAÇÃO FINANCEIRA</div><h1>Academia financeira</h1><p>Conhecimento prático para compreender investimentos, avaliar riscos e construir decisões mais conscientes.</p></div></div>
      <div className="tool-intro"><GraduationCap size={18}/><p>Trilhas de aprendizagem com conteúdo teórico, exercícios críticos e fontes públicas. Seu progresso fica salvo neste dispositivo.</p></div>
      <AcademyLibrary />
    </div>
  </main>;
}
