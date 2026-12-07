export const KRYPTON_AGENTS = [
  { id: 'research', name: 'Research Agent', purpose: 'Decompor objetivos e sintetizar evidências recuperadas.' },
  { id: 'news_intelligence', name: 'News Intelligence Agent', purpose: 'Classificar acontecimentos e relacionar publicações.' },
  { id: 'knowledge', name: 'Knowledge Agent', purpose: 'Recuperar e organizar memória com procedência.' },
  { id: 'analysis', name: 'Analysis Agent', purpose: 'Separar fatos, inferências, hipóteses e lacunas.' },
  { id: 'hypothesis', name: 'Hypothesis Agent', purpose: 'Propor hipóteses testáveis sem tratá-las como fatos.' },
  { id: 'evaluation', name: 'Evaluation Agent', purpose: 'Avaliar resultados com métricas e benchmarks.' },
  { id: 'quality_assurance', name: 'Quality Assurance Agent', purpose: 'Verificar fontes, citações, consistência e limitações.' },
  { id: 'improvement', name: 'Improvement Agent', purpose: 'Propor melhorias para revisão humana.' },
] as const;
export type KryptonAgentId = typeof KRYPTON_AGENTS[number]['id'];
