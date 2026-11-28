import { z } from 'zod';

export const DataStatusSchema = z.enum(['realtime', 'delayed', 'close', 'indicative', 'historical', 'unavailable']);
export type DataStatus = z.infer<typeof DataStatusSchema>;

export const QuoteSchema = z.object({
  symbol: z.string().min(1),
  name: z.string().min(1),
  currency: z.string().length(3),
  price: z.number().finite().nonnegative(),
  changeAbsolute: z.number().finite(),
  changePercent: z.number().finite(),
  asOf: z.string().datetime({ offset: true }),
  status: DataStatusSchema,
  source: z.string().min(1),
});
export type Quote = z.infer<typeof QuoteSchema>;

export interface MarketDataProvider {
  readonly id: string;
  getQuote(symbol: string): Promise<Quote | null>;
}
