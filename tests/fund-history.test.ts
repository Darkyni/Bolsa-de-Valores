import { describe, expect, it } from 'vitest';
import { aggregateFundHistory } from '@/lib/funds/history';

describe('aggregateFundHistory', () => {
  it('soma patrimônio e fluxos de subclasses na mesma data', () => {
    const points = aggregateFundHistory([
      { competence_date: '2026-01-02', net_asset_value: '100.10', subscriptions: '20', redemptions: '5' },
      { competence_date: '2026-01-02', net_asset_value: '50.20', subscriptions: '10', redemptions: '2' },
    ]);
    expect(points).toEqual([{ date: '2026-01-02', netAssetValue: 150.3, netFlow: 23 }]);
  });

  it('ordena datas e mantém patrimônio ausente como null', () => {
    const points = aggregateFundHistory([
      { competence_date: '2026-01-03', net_asset_value: null, subscriptions: null, redemptions: null },
      { competence_date: '2026-01-01', net_asset_value: '12.50', subscriptions: '0', redemptions: '0' },
    ]);
    expect(points[0]).toEqual({ date: '2026-01-01', netAssetValue: 12.5, netFlow: 0 });
    expect(points[1]).toEqual({ date: '2026-01-03', netAssetValue: null, netFlow: 0 });
  });

  it('não deixa valores inválidos contaminarem o resultado', () => {
    const points = aggregateFundHistory([
      { competence_date: '2026-02-01', net_asset_value: 'NaN', subscriptions: '10', redemptions: '3' },
    ]);
    expect(points[0]).toEqual({ date: '2026-02-01', netAssetValue: null, netFlow: 7 });
  });
});
