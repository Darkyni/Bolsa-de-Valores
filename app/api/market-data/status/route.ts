import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const providers = [
  { id: "bcb_sgs", label: "Banco Central — SGS", configured: true, coverage: ["CDI", "Selic", "IPCA", "câmbio de referência"], note: "Fonte pública conectada pelas rotas macroeconômicas existentes." },
  { id: "bcb_news", label: "Banco Central — notícias RSS", configured: true, coverage: ["Manchetes", "Comunicados e notícias"], note: "Rota oficial RSS implementada; disponibilidade e formato do feed precisam de monitoramento." },
  { id: "bcb_copom_calendar", label: "Banco Central — calendário Copom", configured: true, coverage: ["Reuniões Copom 2026–2027"], note: "Datas publicadas integradas; a agenda completa de indicadores e outros órgãos permanece pendente." },
  { id: "brapi_quotes", label: "brapi.dev — cotações brasileiras", configured: true, coverage: ["Ações", "FIIs (cobertura gratuita limitada)", "Cotações e histórico conforme plano"], note: "Plano gratuito documentado: 15 mil requisições/mês, um ativo por chamada e até três meses de histórico. Sem token, somente tickers de teste/amostra; cobertura e atraso variam por ativo." },
  { id: "brapi_treasury", label: "brapi.dev — Tesouro Direto", configured: true, coverage: ["Taxas e preços indicativos de títulos públicos"], note: "Amostra gratuita de três títulos; dados diários. Conferir a data-base de cada título." },
  { id: "coinpaprika", label: "CoinPaprika — criptoativos", configured: true, coverage: ["Preços agregados", "Variação de 24 horas", "Volume de mercado"], note: "API sem chave, até 20 mil chamadas/mês e atualização de até 10 minutos no plano gratuito. Uso pessoal; não redistribuir publicamente nem usar comercialmente sem licença adequada. Crédito obrigatório." },
  { id: "cvm_open_data", label: "CVM — fundos", configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY), coverage: ["Cadastro de fundos", "Informes diários"], note: "Exige Supabase configurado, migrações aplicadas e ingestão CVM executada." },
  { id: "b3_market_data", label: "B3 — dados oficiais licenciados", configured: Boolean(process.env.B3_DATA_API_URL && process.env.B3_DATA_API_KEY), coverage: ["Dados oficiais e eventos corporativos"], note: "A integração oficial só será habilitada após contrato, licença e validação de redistribuição. A brapi é fonte agregadora alternativa, não redistribuidora licenciada da B3." },
  { id: "fixed_income", label: "Renda fixa — Tesouro e emissores", configured: true, coverage: ["Tesouro Direto — amostra gratuita", "Simulador de cenários"], note: "Taxas indicativas de títulos públicos conectadas via brapi; CDB, LCI, LCA e debêntures por emissor ainda não possuem feed amplo conectado." },
  { id: "crypto_market_data", label: "Criptoativos — CoinGecko", configured: Boolean(process.env.COINGECKO_DEMO_API_KEY), coverage: ["Cotações agregadas", "Volume", "Variação de 24 horas"], note: "CoinPaprika sem chave habilitado para uso pessoal; não autorizado para redistribuição pública/comercial no plano gratuito." },
  { id: "international_market_data", label: "Mercados internacionais, FX e commodities", configured: false, coverage: ["Índices", "Moedas", "Commodities"], note: "Aguardando fonte gratuita com cobertura e termos adequados para exibição pública." },
];

export async function GET() {
  const result = providers.map((provider) => ({
    ...provider,
    status: provider.configured ? "configured_or_public_endpoint" : "not_configured",
  }));
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    policy: "A presença de uma rota pública ou variável de ambiente não comprova cobertura integral, atualização em tempo real ou direito de redistribuição. Cada observação deve mostrar fonte e data de referência.",
    providers: result,
    summary: {
      total: result.length,
      configured: result.filter((p) => p.configured).length,
      pending: result.filter((p) => !p.configured).length,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
