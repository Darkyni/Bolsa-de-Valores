import Link from 'next/link';
import { ArrowLeft, Building2 } from 'lucide-react';
import { MarketModule } from '@/components/markets/market-module';
import { FiiIndicatorsPanel } from '@/components/markets/fii-indicators-panel';

export const metadata = { title: 'Fundos imobiliários | Finance Intelligence' };

export default function FiisPage() {
  return (
    <main className="tool-page">
      <div className="tool-page-inner">
        <Link href="/" className="back-link"><ArrowLeft size={15}/> Voltar ao painel</Link>
        <div className="page-heading">
          <div>
            <div className="eyebrow">FUNDOS LISTADOS · B3</div>
            <h1><Building2 size={24}/> Fundos imobiliários</h1>
            <p>Analise FIIs por estratégia, patrimônio, rendimentos, liquidez e riscos imobiliários.</p>
          </div>
        </div>
        <MarketModule
          providerId="brapi_quotes"
          title="Fundos imobiliários"
          eyebrow="B3"
          description="Acompanhe FIIs listados e seus documentos."
          coverage={[
            "Cotações e histórico de negociação",
            "Rendimentos distribuídos e datas-com",
            "Patrimônio, valor patrimonial por cota e P/VP",
            "Vacância, inadimplência e concentração quando divulgados",
          ]}
          capabilities={[
            "Filtros por segmento e estratégia",
            "Retorno total com rendimentos reinvestidos ou não",
            "Comparação de liquidez e concentração",
            "Leitura de relatórios gerenciais e fatos relevantes",
          ]}
          learningTrack="funds"
        />
        <FiiIndicatorsPanel symbols="MXRF11,HGLG11" />
      </div>
    </main>
  );
}
