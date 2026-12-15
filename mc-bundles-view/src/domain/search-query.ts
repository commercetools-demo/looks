/** One `SearchQueryInput` of the Product Search API. */
export type ProductSearchQuery = Record<string, unknown>;

const wildcard = (field: string, value: string, extra = {}) => ({
  wildcard: { field, value, caseInsensitive: true, ...extra },
});

/**
 * Products whose name, slug or search keywords (in the data language), key, product id or any
 * variant SKU contain the text, as in the Looks app. An empty text lists products that have a name.
 */
export function buildProductSearchQuery(
  text: string,
  language: string
): ProductSearchQuery {
  const term = text.trim();
  if (!term) return { exists: { field: 'name', language } };
  const value = `*${term}*`;
  return {
    or: [
      wildcard('name', value, { language }),
      wildcard('slug', value, { language }),
      wildcard('searchKeywords', value, { language }),
      wildcard('key', value),
      wildcard('id', value),
      wildcard('variants.sku', value),
    ],
  };
}
