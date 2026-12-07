import { describe, expect, it } from 'vitest';
import { classifyNews, detectNewsLanguage, isTrustedFeedUrl, newsContentHash, parseFeed } from '../lib/intelligence/news-feed';

describe('Krypton news feed utilities',()=> {
  it('only accepts HTTPS feeds from approved publishers',()=> {
    expect(isTrustedFeedUrl('https://feeds.bbci.co.uk/news/world/rss.xml')).toBe(true);
    expect(isTrustedFeedUrl('https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml')).toBe(true);
    expect(isTrustedFeedUrl('http://feeds.bbci.co.uk/news/world/rss.xml')).toBe(false);
    expect(isTrustedFeedUrl('https://127.0.0.1/feed')).toBe(false);
    expect(isTrustedFeedUrl('https://example.com/feed')).toBe(false);
    expect(isTrustedFeedUrl('https://evil.feeds.bbci.co.uk/feed')).toBe(false);
    expect(isTrustedFeedUrl('https://feeds.bbci.co.uk.evil.example/feed')).toBe(false);
  });
  it('parses RSS items and normalizes dates',()=> {
    const xml='<rss><channel><item><title>Global technology update</title><link>https://www.bbc.co.uk/news/1</link><description>New AI research</description><pubDate>Mon, 01 Dec 2025 10:00:00 GMT</pubDate></item></channel></rss>';
    const result=parseFeed(xml,'https://feeds.bbci.co.uk/news/world/rss.xml');
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Global technology update');
    expect(result[0].publishedAt).toBe('2025-12-01T10:00:00.000Z');
  });
  it('does not let malformed numeric XML entities abort feed parsing',()=> {
    const xml='<rss><channel><item><title>Bad &#999999999999999; entity</title><link>https://www.bbc.co.uk/news/2</link></item><item><title>Valid &#x1F680; entity</title><link>https://www.bbc.co.uk/news/3</link></item></channel></rss>';
    const result=parseFeed(xml,'https://feeds.bbci.co.uk/news/world/rss.xml');
    expect(result).toHaveLength(2);
    expect(result[0].title).toContain('\uFFFD');
    expect(result[1].title).toContain('🚀');
  });
  it('rejects XML with a document type declaration',()=> {
    expect(parseFeed('<!DOCTYPE rss [<!ENTITY x "x">]><rss/>','https://feeds.bbci.co.uk/news/world/rss.xml')).toEqual([]);
  });
  it('detects common languages conservatively and leaves ambiguous text unknown',()=> {
    expect(detectNewsLanguage('The government says the market is changing',null)).toBe('en');
    expect(detectNewsLanguage('O governo brasileiro anuncia nova política para a economia',null)).toBe('pt');
    expect(detectNewsLanguage('zzqxx 123',null)).toBe('und');
  });
  it('classifies topical news and creates stable URL fingerprints',()=> {
    expect(classifyNews('Banco Central mantém juros',null)).toContain('economia');
    expect(newsContentHash('https://example.com/a')).toBe(newsContentHash('https://example.com/a'));
    expect(newsContentHash('https://example.com/a')).not.toBe(newsContentHash('https://example.com/b'));
  });
});
