import type { MarketDataProvider } from './types';

/** Providers are registered explicitly; an unconfigured market never falls back to fabricated values. */
const providers = new Map<string, MarketDataProvider>();

export function registerMarketDataProvider(provider: MarketDataProvider): void {
  providers.set(provider.id, provider);
}

export function getMarketDataProvider(id: string): MarketDataProvider | undefined {
  return providers.get(id);
}

export function listMarketDataProviders(): string[] {
  return [...providers.keys()];
}
