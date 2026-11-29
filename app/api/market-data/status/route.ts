import { NextRequest, NextResponse } from "next/server";
import { fetchTreasuryTransparency } from "@/lib/market-data/tesouro-transparente";

export const dynamic = "force-dynamic";

type Provider = {
  id: string; label: string; configured: boolean; coverage: string[]; note: string;
  configurationHint?: string;
};
type Health = { id: string; availability: "reachable" | "provider_error" | "unreachable"; httpStatus: number | null; latencyMs: number; details?: { rows: number; baseDate: string | null; validation: string } };

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const providers: Provider[] = [
  { id: "yahoo_chart_fallback", label: "Yahoo Finance — gráfico público alternativo", configured: true, coverage: ["Cotações e histórico de ativos mapeados"], note: "Endpoint público não oficial, sem chave; pode mudar, atrasar ou bloquear requisições. Usado apenas como fallback, sem fundamentos." },
  { id: "bcb_sgs", label: "Banco Central — SGS", configured: true, coverage: ["CDI", "Selic", "IPCA", "câmbio PTAX"], note: "Séries estatísticas oficiais; frequência e data de referência variam por indicador." },
  { id: "bcb_news", label: "Banco Central — notícias RSS", configured: true, coverage: ["Comunicados", "Notícias oficiais"], note: "Feed oficial integrado; o formato e a disponibilidade podem mudar." },
  { id: "bcb_copom_calendar", label: "Banco Central — calendário Copom", configured: true, coverage: ["Reuniões Copom publicadas"], note: "Calendário de reuniões; não equivale à agenda econômica completa." },
  { id: "brapi_quotes", label: "brapi.dev — ações e FIIs", configured: true, coverage: ["Cotações brasileiras", "Histórico conforme plano"], note: "Agregador independente, não feed oficial B3. O endpoint simples permite consultas públicas sem chave; cobertura e atraso variam.", configurationHint: process.env.BRAPI_API_KEY ? "Token BRAPI_API_KEY presente no servidor." : "Sem token BRAPI_API_KEY; cobertura pública limitada." },
  { id: "tesouro_transparente", label: "Tesouro Nacional — Tesouro Transparente", configured: true, coverage: ["Taxas e preços oficiais da manhã", "Preços unitários e vencimentos"], note: "Dados abertos oficiais, atualização diária; valores não são intradiários. Licença ODbL com atribuição." },
  { id: "fixed_income", label: "Renda fixa pública — Tesouro Direto", configured: true, coverage: ["Tesouro Selic, Prefixado, IPCA+, RendA+ e Educa+", "Taxas de compra/venda e preços unitários indicativos", "Data-base e vencimentos"], note: "Integração pública do Tesouro Transparente via catálogo CKAN. Taxas da manhã; renda fixa privada (CDB, LCI/LCA e debêntures) permanece sem feed de ofertas validado." },
  { id: "kraken_public", label: "Kraken Spot — API pública", configured: true, coverage: ["Pares cripto em USD", "Ticker e candles diários"], note: "Preço específico da exchange, não média global. Usa endpoints públicos." },
  { id: "coingecko_fallback", label: "CoinGecko — agregador cripto", configured: true, coverage: ["Preço agregado em USD", "Histórico de mercado"], note: "Fallback agregado sujeito a limites dinâmicos.", configurationHint: process.env.COINGECKO_DEMO_API_KEY ? "Chave Demo presente no servidor." : "Chave Demo opcional não configurada; limites públicos podem variar." },
  { id: "frankfurter_fx", label: "Frankfurter — câmbio de referência", configured: true, coverage: ["USD, EUR, GBP, JPY e outras moedas", "Séries diárias e históricas"], note: "Taxas de referência agregadas; não são cotações executáveis ou intradiárias." },
  { id: "cvm_open_data", label: "CVM — fundos", configured: Boolean(supabaseUrl && supabaseKey), coverage: ["Cadastro de fundos", "Informes diários"], note: "Exige Supabase, migrações SQL e ingestão CVM configurados.", configurationHint: supabaseUrl && supabaseKey ? "Variáveis públicas Supabase presentes; esquema e ingestão ainda precisam ser validados." : "Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY e aplique as migrações." },
  { id: "b3_market_data", label: "B3 — feed oficial licenciado (opcional)", configured: Boolean(process.env.B3_DATA_API_URL && process.env.B3_DATA_API_KEY), coverage: ["Dados oficiais intradiários e eventos corporativos"], note: "Não é necessário para o acompanhamento com fechamentos diários: brapi, Yahoo Finance, CVM e BCB cobrem os módulos disponíveis. Feed oficial intradiário exige contrato e licença." },
  { id: "fixed_income_private", label: "Renda fixa privada", configured: false, coverage: ["CDB", "LCI/LCA", "Debêntures"], note: "Sem feed amplo e validado de ofertas por emissor; taxas não serão inventadas." },
  { id: "international_indices", label: "Índices e commodities internacionais", configured: false, coverage: ["Índices globais", "Commodities"], note: "Integração de cotações pendente; o câmbio de referência já está disponível." },
];

async function probe(id: string, url: string, headers?: HeadersInit): Promise<Health> {
  const started = Date.now();
  try {
    const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(6000) });
    return { id, availability: response.ok ? "reachable" : "provider_error", httpStatus: response.status, latencyMs: Date.now() - started };
  } catch {
    return { id, availability: "unreachable", httpStatus: null, latencyMs: Date.now() - started };
  }
}


async function probeTreasuryData(): Promise<Health> {
  const started = Date.now();
  try {
    const data = await fetchTreasuryTransparency();
    return {
      id: "fixed_income",
      availability: data.results.length > 0 ? "reachable" : "provider_error",
      httpStatus: 200,
      latencyMs: Date.now() - started,
      details: { rows: data.results.length, baseDate: data.baseDate, validation: "CSV oficial baixado e linhas de títulos interpretadas com sucesso." },
    };
  } catch (error) {
    return {
      id: "fixed_income",
      availability: "provider_error",
      httpStatus: null,
      latencyMs: Date.now() - started,
      details: { rows: 0, baseDate: null, validation: error instanceof Error ? error.message : "Falha ao validar o CSV oficial." },
    };
  }
}

export async function GET(request: NextRequest) {
  const shouldProbe = request.nextUrl.searchParams.get("probe") === "1";
  let health: Health[] = [];
  if (shouldProbe) {
    const probes: Array<Promise<Health>> = [
      probe("bcb_sgs", "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json"),
      probe("bcb_news", "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=" + new Date().getFullYear()),
      probe("brapi_quotes", "https://brapi.dev/api/quote/PETR4"),
      probe("yahoo_chart_fallback", "https://query1.finance.yahoo.com/v8/finance/chart/PETR4.SA?range=1d&interval=1d"),
      probe("tesouro_transparente", "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=taxas-dos-titulos-ofertados-pelo-tesouro-direto"),
      probeTreasuryData(),
      probe("kraken_public", "https://api.kraken.com/0/public/Ticker?pair=XBTUSD"),
      probe("coingecko_fallback", "https://api.coingecko.com/api/v3/ping", process.env.COINGECKO_DEMO_API_KEY ? { "x-cg-demo-api-key": process.env.COINGECKO_DEMO_API_KEY } : undefined),
      probe("frankfurter_fx", "https://api.frankfurter.dev/v2/rates?base=USD&quotes=BRL"),
    ];
    if (supabaseUrl && supabaseKey) {
      probes.push(probe("cvm_open_data", `${supabaseUrl.replace(/\/$/, "")}/rest/v1/cvm_fund_classes?select=cnpj_classe&limit=1`, { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }));
    }
    health = await Promise.all(probes);
  }

  const result = providers.map((provider) => {
    const check = health.find((item) => item.id === provider.id);
    return { ...provider, status: !provider.configured ? "not_configured" : check?.availability ?? "implemented_not_checked", health: check ?? null };
  });
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    probePerformed: shouldProbe,
    policy: "Integração implementada não significa feed em tempo real ou licença de redistribuição. Para o Tesouro Direto, a verificação baixa o CSV oficial e valida se há títulos interpretáveis; outros provedores são verificados apenas por resposta HTTP.",
    providers: result,
    summary: {
      total: result.length,
      configured: result.filter((item) => item.configured).length,
      pending: result.filter((item) => !item.configured).length,
      reachable: health.filter((item) => item.availability === "reachable").length,
      failed: health.filter((item) => item.availability !== "reachable").length,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
