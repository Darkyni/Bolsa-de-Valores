export const KRYPTON_AGENTS = [
  { id: 'research', name: 'Research Agent', purpose: 'Decompor objetivos e sintetizar evidências recuperadas.', execution: 'active' },
  { id: 'news_intelligence', name: 'News Intelligence Agent', purpose: 'Classificar acontecimentos e relacionar publicações.', execution: 'provider_required' },
  { id: 'knowledge', name: 'Knowledge Agent', purpose: 'Recuperar e organizar memória com procedência.', execution: 'planned' },
  { id: 'analysis', name: 'Analysis Agent', purpose: 'Separar fatos, inferências, hipóteses e lacunas.', execution: 'planned' },
  { id: 'hypothesis', name: 'Hypothesis Agent', purpose: 'Propor hipóteses testáveis sem tratá-las como fatos.', execution: 'provider_required' },
  { id: 'evaluation', name: 'Evaluation Agent', purpose: 'Avaliar resultados com métricas e benchmarks.', execution: 'planned' },
  { id: 'quality_assurance', name: 'Quality Assurance Agent', purpose: 'Verificar fontes, citações, consistência e limitações.', execution: 'planned' },
  { id: 'improvement', name: 'Improvement Agent', purpose: 'Propor melhorias para revisão humana.', execution: 'planned' },
] as const;
export type KryptonAgentId = typeof KRYPTON_AGENTS[number]['id'];
