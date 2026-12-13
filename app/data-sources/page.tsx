import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { KryptonDataIcon } from '@/components/icons/krypton-data-icon';
import { DataSourceStatus } from '@/components/data-sources/status-panel';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fontes de dados | Finance Intelligence' };

export default function DataSourcesPage() {
  return <main className="tool-page"><div className="tool-page-inner">
    <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
    <div className="page-heading"><div><div className="eyebrow">DADOS · TRANSPARÊNCIA</div><h1><KryptonDataIcon size={26}/> Fontes e integrações</h1><p>Veja quais famílias de dados possuem configuração técnica e quais ainda dependem de integração, licença ou validação.</p></div></div>
    <DataSourceStatus />
  </div></main>;
}
