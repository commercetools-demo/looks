import { useMemo } from 'react';
import { useCustomViewContext } from '@commercetools-frontend/application-shell-connectors';
import type { BundleAttributeNames } from './domain/bundle';

/** Used when the Custom View config sets no `bundleProductTypes`. */
export const DEFAULT_BUNDLE_PRODUCT_TYPES = ['bundle'];

/** Used for every attribute the Custom View config does not name. */
export const DEFAULT_BUNDLE_ATTRIBUTE_NAMES: BundleAttributeNames = {
  bundleProducts: 'bundleProducts',
  bundleSkus: 'bundleSkus',
};

/** Used when the Custom View config sets no `variantAttributes`. */
export const DEFAULT_VARIANT_ATTRIBUTES = ['size'];

/**
 * The attribute names from the config value: a comma separated string or a list. Blank
 * entries are dropped, and an empty result falls back to the default.
 */
export function parseVariantAttributes(raw: unknown): string[] {
  return parseList(raw, DEFAULT_VARIANT_ATTRIBUTES);
}

/** A comma separated string or a list, trimmed, blanks dropped; the fallback when nothing is left. */
function parseList(raw: unknown, fallback: string[]): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
    ? raw.split(',')
    : [];
  const items = list.map((n) => String(n).trim()).filter(Boolean);
  return items.length ? items : fallback;
}

/** Product type keys of bundles (`BUNDLE_PRODUCT_TYPES`). */
export function parseBundleProductTypes(raw: unknown): string[] {
  return parseList(raw, DEFAULT_BUNDLE_PRODUCT_TYPES);
}

/** Attribute names from the config; a missing or blank name keeps its default. */
export function parseBundleAttributeNames(raw: unknown): BundleAttributeNames {
  const given = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const names = { ...DEFAULT_BUNDLE_ATTRIBUTE_NAMES };
  for (const key of Object.keys(names) as (keyof BundleAttributeNames)[]) {
    const v = given[key];
    if (typeof v === 'string' && v.trim()) names[key] = v.trim();
  }
  return names;
}

/**
 * Variant attributes shown next to the SKU, in this order. Set per catalogue in
 * `custom-view-config.mjs` (`additionalEnv.variantAttributes`, from `VARIANT_ATTRIBUTES` at build time).
 */
export function useVariantAttributes(): string[] {
  const raw = useCustomViewContext(
    (c) =>
      (c.environment as { variantAttributes?: unknown } | undefined)
        ?.variantAttributes
  );
  // A stable list: it is a dependency of the hooks that load the variants.
  const key = JSON.stringify(raw ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => parseVariantAttributes(raw), [key]);
}

export type BundleConfig = {
  /** Product types a bundle can have. */
  productTypes: string[];
  /** Product attributes the bundle is stored in. */
  attributes: BundleAttributeNames;
};

/**
 * Where bundles are stored and which product types are bundles. Set per catalogue in `.env`
 * (`BUNDLE_PRODUCT_TYPES`, `BUNDLE_ATTRIBUTE_*`), read by `custom-view-config.mjs` at build time.
 */
export function useBundleConfig(): BundleConfig {
  const env = useCustomViewContext(
    (c) =>
      c.environment as
        | { bundleProductTypes?: unknown; bundleAttributes?: unknown }
        | undefined
  );
  const types = JSON.stringify(env?.bundleProductTypes ?? null);
  const attrs = JSON.stringify(env?.bundleAttributes ?? null);
  return useMemo(
    () => ({
      productTypes: parseBundleProductTypes(env?.bundleProductTypes),
      attributes: parseBundleAttributeNames(env?.bundleAttributes),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [types, attrs]
  );
}
