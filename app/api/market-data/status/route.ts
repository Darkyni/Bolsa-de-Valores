import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const providers = [
  { id: "bcb_sgs", label: "Banco Central — SGS", configured: true, coverage: ["CDI", "Selic", "IPCA", "câmbio de referência"], note: "Fonte pública conectada pelas rotas macroeconômicas existentes." },
  { id: "bcb_news", label: "Banco Central — notícias RSS", configured: true, coverage: ["Manchetes", "Comunicados e notícias"], note: "Rota oficial RSS implementada; disponibilidade e formato do feed precisam de monitoramento." },
  { id: "bcb_copom_calendar", label: "Banco Central — calendário Copom", configured: true, coverage: ["Reuniões Copom 2026–2027"], note: "Datas publicadas integradas; a agenda completa de indicadores e outros órgãos permanece pendente." },
  { id: "cvm_open_data", label: "CVM — fundos", configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY), coverage: ["Cadastro de fundos", "Informes diários"], note: "Exige Supabase configurado, migrações aplicadas e ingestão CVM executada." },
  { id: "b3_market_data", label: "B3 — ações, FIIs e ETFs", configured: Boolean(process.env.B3_DATA_API_URL && process.env.B3_DATA_API_KEY), coverage: ["Ações", "FIIs", "ETFs", "Eventos corporativos"], note: "A integração só será habilitada após contrato, licença e validação de redistribuição." },
  { id: "fixed_income", label: "Renda fixa — curvas e emissores", configured: Boolean(process.env.FIXED_INCOME_DATA_API_URL && process.env.FIXED_INCOME_DATA_API_KEY), coverage: ["Curvas de referência", "Termos de emissores"], note: "O simulador educativo funciona com premissas informadas pelo usuário; dados de emissores ainda não estão conectados." },
  { id: "crypto_market_data", label: "Criptoativos", configured: Boolean(process.env.CRYPTO_DATA_API_URL && process.env.CRYPTO_DATA_API_KEY), coverage: ["Cotações", "Volume", "Histórico"], note: "Requer provedor aprovado e revisão dos termos de uso e redistribuição." },
  { id: "international_market_data", label: "Mercados internacionais, FX e commodities", configured: Boolean(process.env.GLOBAL_MARKET_DATA_API_URL && process.env.GLOBAL_MARKET_DATA_API_KEY), coverage: ["Índices", "Moedas", "Commodities"], note: "Requer provedor e licença compatíveis com exibição pública." },
];

export async function GET() {
  const result = providers.map((provider) => ({
    ...provider,
    status: provider.configured ? "configured_not_yet_verified" : "not_configured",
  }));
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    policy: "A presença de variáveis de ambiente não comprova disponibilidade, qualidade ou licença dos dados.",
    providers: result,
    summary: {
      total: result.length,
      configured: result.filter((p) => p.configured).length,
      pending: result.filter((p) => !p.configured).length,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
