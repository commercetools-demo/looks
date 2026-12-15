/**
 * The bundle model of a bundle product type (default `bundle`), as pure functions.
 *
 * Source of truth: `bundleProducts` (set of product references) and `bundleSkus`
 * (optional SKU restriction). Nothing else is stored.
 */

export type ComponentVariant = {
  sku: string;
  /** Display values of the configured variant attributes (for example `size`). */
  attributes?: string[];
};

export type BundleComponent = {
  productId: string;
  key: string;
  name: string;
  /** Product type key; a bundle cannot contain another bundle. */
  productTypeKey?: string;
  variants: ComponentVariant[];
  /** Master variant image, for the search results. */
  imageUrl?: string;
  /** Selected SKUs; empty means every variant of the product. */
  skus: string[];
};

export type BundleAttributeValues = {
  bundleProducts: { typeId: 'product'; id: string }[];
  bundleSkus: string[];
};

export type ValidationCode =
  | 'too-few'
  | 'duplicate'
  | 'self'
  | 'nested-bundle'
  | 'unknown-sku';

export const MIN_COMPONENTS = 2;

/** Names of the product attributes the bundle is stored in; configurable (`BUNDLE_ATTRIBUTE_*`). */
export type BundleAttributeNames = Record<keyof BundleAttributeValues, string>;

/** Product id from the Merchant Center host URL (`…/products/<id>[/…]`). */
export function parseHostUrl(hostUrl: string): string | undefined {
  return /\/products\/([^/?#]+)/.exec(hostUrl)?.[1];
}

/**
 * Which of the product's SKUs are restricted by `bundleSkus`: the listed SKUs
 * that belong to this product. None listed ⇒ the whole product.
 */
export function restrictedSkus(
  variants: ComponentVariant[],
  bundleSkus: string[]
): string[] {
  const own = new Set(variants.map((v) => v.sku));
  return bundleSkus.filter((s) => own.has(s));
}

export function validate(
  components: BundleComponent[],
  ownProductId: string,
  bundleTypes: string[]
): ValidationCode[] {
  const codes = new Set<ValidationCode>();
  if (components.length < MIN_COMPONENTS) codes.add('too-few');
  const seen = new Set<string>();
  for (const c of components) {
    if (seen.has(c.productId)) codes.add('duplicate');
    seen.add(c.productId);
    if (c.productId === ownProductId) codes.add('self');
    if (c.productTypeKey && bundleTypes.includes(c.productTypeKey))
      codes.add('nested-bundle');
    const own = new Set(c.variants.map((v) => v.sku));
    if (c.skus.some((s) => !own.has(s))) codes.add('unknown-sku');
  }
  return [...codes];
}

/**
 * A selection of every SKU is the same as no restriction, so it is stored as none:
 * a product that later gets a new variant then includes it.
 */
export function effectiveSkus(c: BundleComponent): string[] {
  return c.skus.length >= c.variants.length ? [] : c.skus;
}

export function toAttributeValues(
  components: BundleComponent[]
): BundleAttributeValues {
  return {
    bundleProducts: components.map((c) => ({
      typeId: 'product',
      id: c.productId,
    })),
    bundleSkus: components.flatMap(effectiveSkus),
  };
}

/**
 * The update actions for the attributes whose value differs from the saved one (references and
 * SKUs compared in order). Nothing differs: no actions, so the caller makes no call.
 */
export function changedAttributeActions(
  saved: BundleAttributeValues,
  next: BundleAttributeValues,
  names: BundleAttributeNames
) {
  const keys = (Object.keys(next) as (keyof BundleAttributeValues)[]).filter(
    (key) => JSON.stringify(saved[key]) !== JSON.stringify(next[key])
  );
  const changed = Object.fromEntries(
    keys.map((key) => [key, next[key]])
  ) as BundleAttributeValues;
  return toUpdateActions(changed, names);
}

/** setAttributeInAllVariants actions (staged) for the GraphQL `updateProduct` mutation. */
export function toUpdateActions(
  values: BundleAttributeValues,
  names: BundleAttributeNames
) {
  return (Object.keys(values) as (keyof BundleAttributeValues)[]).map(
    (key) => ({
      setAttributeInAllVariants: {
        name: names[key],
        value: JSON.stringify(values[key]),
        staged: true,
      },
    })
  );
}

/** Text of a product attribute value: text, number, enum/lenum, localized text, or a set of those. */
export function attributeText(
  value: unknown,
  locale: string
): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'string' || typeof value === 'number')
    return String(value);
  if (Array.isArray(value)) {
    const parts = value
      .map((v) => attributeText(v, locale))
      .filter((v): v is string => !!v);
    return parts.length ? parts.join(', ') : undefined;
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if ('label' in o) return attributeText(o.label, locale);
    if ('key' in o && Object.keys(o).length === 1) return String(o.key);
    // Localized text: the data locale, its language, then any value.
    const lang = locale.split('-')[0];
    const hit =
      o[locale] ??
      o[lang] ??
      Object.values(o).find((v) => typeof v === 'string');
    return typeof hit === 'string' ? hit : undefined;
  }
  return undefined;
}

/** "50 ml · SKU" – the attribute values first, the SKU last; just the SKU without attributes. */
export function variantLabel(v: ComponentVariant): string {
  return [...(v.attributes ?? []), v.sku].join(' · ');
}
