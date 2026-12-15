import { buildProductSearchQuery } from './search-query';

describe('buildProductSearchQuery', () => {
  it('matches name, slug, keywords, key, id and SKU with wildcards', () => {
    const q = buildProductSearchQuery(' exo ', 'de-DE') as {
      or: { wildcard: { field: string; value: string } }[];
    };
    expect(q.or.map((c) => c.wildcard.field)).toEqual([
      'name',
      'slug',
      'searchKeywords',
      'key',
      'id',
      'variants.sku',
    ]);
    expect(q.or.every((c) => c.wildcard.value === '*exo*')).toBe(true);
  });
  it('lists named products for an empty text', () => {
    expect(buildProductSearchQuery('  ', 'de-DE')).toEqual({
      exists: { field: 'name', language: 'de-DE' },
    });
  });
});
