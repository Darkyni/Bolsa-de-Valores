import { describe, expect, it } from 'vitest';
import { extractLiveSearchQueries, parseDuckDuckGoResults } from '../lib/intelligence/live-web-research';

describe('Krypton live web research', () => {
  it('creates bounded search queries and removes common stop words', () => {
    const queries = extractLiveSearchQueries('Quais são as últimas notícias sobre a Cloudflare e seus resultados financeiros?');
    expect(queries.length).toBeGreaterThan(0);
    expect(queries.length).toBeLessThanOrEqual(2);
    expect(queries[0]).toContain('Cloudflare');
    expect(queries[0].length).toBeLessThanOrEqual(220);
  });

  it('parses search results with safe HTTPS links and source snippets', () => {
    const html = `
      <div class="result results_links">
        <a class="result__a" href="https://example.com/cloudflare">Cloudflare announces results</a>
        <a class="result__snippet">Revenue and customer growth details.</a>
      </div>
    `;
    const results = parseDuckDuckGoResults(html);
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Cloudflare announces results');
    expect(results[0].url).toBe('https://example.com/cloudflare');
    expect(results[0].description).toContain('Revenue');
    expect(results[0].verification).toBe('unverified');
  });

  it('rejects unsafe destinations and captcha pages', () => {
    const unsafe = '<div class="result"><a class="result__a" href="http://example.com">Unsafe link</a></div>';
    expect(parseDuckDuckGoResults(unsafe)).toHaveLength(0);
    expect(parseDuckDuckGoResults('<html><body>captcha anomaly-modal</body></html>')).toHaveLength(0);
  });
});
