import { describe, expect, it } from 'vitest';
import { parseTreasuryCsv, resolveTreasuryCsvUrl } from '@/lib/market-data/tesouro-transparente';

describe('Tesouro Transparente CSV', () => {
  it('reads only the most recent base date and parses Brazilian decimals', () => {
    const csv = [
      'Tipo Titulo;Data Vencimento;Data Base;Taxa Compra Manha;Taxa Venda Manha;PU Compra Manha;PU Venda Manha;PU Base Manha',
      'Tesouro Selic 2031;01/03/2031;27/11/2026;0,05;0,08;15.123,45;15.100,22;15.110,00',
      'Tesouro Prefixado 2029;01/01/2029;26/11/2026;12,34;12,40;800,50;799,10;800,00',
    ].join('\n');
    const result = parseTreasuryCsv(csv, Date.parse('2026-11-28T12:00:00Z'));
    expect(result).toHaveLength(1);
    expect(result[0].baseDate).toBe('2026-11-27');
    expect(result[0].buyRate).toBe(0.05);
    expect(result[0].buyPrice).toBe(15123.45);
    expect(result[0].indexer).toBe('SELIC');
  });

  it('resolves the active CSV from the official CKAN catalog instead of assuming a permanent resource ID', () => {\n    const url = resolveTreasuryCsvUrl({\n      success: true,\n      result: { resources: [\n        { state: 'active', format: 'PDF', name: 'Metadados', url: 'https://www.tesourotransparente.gov.br/meta.pdf' },\n        { state: 'active', format: 'CSV', name: 'Taxas dos Títulos Ofertados pelo Tesouro Direto', url: 'https://www.tesourotransparente.gov.br/ckan/dataset/example/resource/new-id/download/taxas.csv' },\n      ] },\n    });\n    expect(url).toBe('https://www.tesourotransparente.gov.br/ckan/dataset/example/resource/new-id/download/taxas.csv');\n  });\n\n  it('rejects non-official download URLs from catalog metadata', () => {\n    expect(resolveTreasuryCsvUrl({ success: true, result: { resources: [{ state: 'active', format: 'CSV', url: 'https://example.com/fake.csv' }] } })).toBeNull();\n  });\n\n  it('returns no rows for an unexpected schema instead of inventing values', () => {
    expect(parseTreasuryCsv('foo;bar\na;b')).toEqual([]);
  });
});
