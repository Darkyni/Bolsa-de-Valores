import { z } from 'zod';

/**
 * Shared, provider-neutral contract for every market module.
 * Timestamps are ISO-8601 with an explicit offset; source and licensing
 * metadata travel with each observation so UI layers cannot imply freshness.
 */
export const AssetClassSchema = z.enum([
  'equity',
  'fii',
  'fund',
  'fixed_income',
  'crypto',
  'etf',
  'index',
  'fx',
  'commodity',
  'benchmark',
]);
export type AssetClass = z.infer<typeof AssetClassSchema>;

export const QuoteStatusSchema = z.enum([
  'realtime',
  'delayed',
  'close',
  'indicative',
  'historical',
]);
export type QuoteStatus = z.infer<typeof QuoteStatusSchema>;

export const DataQualitySchema = z.enum(['verified', 'partial', 'suspect']);
export type DataQuality = z.infer<typeof DataQualitySchema>;

export const LicenseStatusSchema = z.enum([
  'approved',
  'restricted',
  'pending_review',
  'unknown',
]);
export type LicenseStatus = z.infer<typeof LicenseStatusSchema>;

const TimestampSchema = z.string().datetime({ offset: true });

export const MarketObservationSchema = z.object({
  kind: z.literal('quote'),
  symbol: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  assetClass: AssetClassSchema,
  currency: z.string().regex(/^[A-Z]{3}$/),
  price: z.number().finite().nonnegative(),
  changeAbsolute: z.number().finite().optional(),
  changePercent: z.number().finite().optional(),
  volume: z.number().finite().nonnegative().optional(),
  status: QuoteStatusSchema,
  asOf: TimestampSchema,
  retrievedAt: TimestampSchema,
  timezone: z.string().min(1),
  source: z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    url: z.string().url(),
    license: LicenseStatusSchema,
  }),
  quality: DataQualitySchema,
  delayedMinutes: z.number().int().nonnegative().optional(),
  notes: z.array(z.string().min(1)).default([]),
}).superRefine((value, context) => {
  if (Date.parse(value.asOf) > Date.parse(value.retrievedAt)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['asOf'],
      message: 'A data de referência não pode ser posterior à data de consulta.',
    });
  }
  if (value.status === 'delayed' && value.delayedMinutes === undefined) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['delayedMinutes'],
      message: 'Informe o atraso conhecido para dados classificados como atrasados.',
    });
  }
});
export type MarketObservation = z.infer<typeof MarketObservationSchema>;

export const MarketUnavailableSchema = z.object({
  kind: z.literal('unavailable'),
  symbol: z.string().trim().min(1).max(40),
  assetClass: AssetClassSchema,
  reason: z.enum([
    'provider_not_configured',
    'provider_error',
    'symbol_not_found',
    'license_not_approved',
    'stale_data',
    'insufficient_coverage',
  ]),
  checkedAt: TimestampSchema,
  sourceId: z.string().optional(),
  message: z.string().min(1),
});
export type MarketUnavailable = z.infer<typeof MarketUnavailableSchema>;

export const MarketDataResultSchema = z.discriminatedUnion('kind', [
  MarketObservationSchema,
  MarketUnavailableSchema,
]);
export type MarketDataResult = z.infer<typeof MarketDataResultSchema>;

/** Parse untrusted provider payloads before they reach API responses or UI. */
export function validateMarketDataResult(input: unknown): MarketDataResult {
  return MarketDataResultSchema.parse(input);
}
