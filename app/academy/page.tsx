import Link from 'next/link';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { AcademyLibrary } from '@/components/academy/academy-library';

export const metadata = { title: 'Academia financeira | Finance Intelligence' };

export default function AcademyPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">FORMAÇÃO · DO BÁSICO AO AVANÇADO</div><h1>Academia financeira</h1><p>Aprenda a interpretar produtos, mercados, indicadores e riscos antes de tomar decisões.</p></div></div>
    <div className="tool-intro"><GraduationCap size={19}/><p>Trilhas estruturadas com objetivos, conteúdo teórico, exercícios críticos e fontes públicas. O progresso é armazenado localmente neste dispositivo.</p></div>
    <AcademyLibrary />
  </div></main>;
}
