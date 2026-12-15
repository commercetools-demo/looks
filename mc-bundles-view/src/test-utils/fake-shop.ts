/* eslint-disable @typescript-eslint/no-explicit-any -- test double: GraphQL payloads are opaque here */
/**
 * An in-memory commercetools project for component specs: one bundle product, component
 * products, Product Discounts, and `msw` handlers for the view's GraphQL operations. Writes are
 * applied (so a reload shows them) and recorded (so a spec can assert the exact payload).
 */
import { buildClientSchema, getOperationAST, parse } from 'graphql';
import { getVariableValues } from 'graphql/execution/values';
import { graphql } from 'msw';
import introspection from '../../schemas/ctp.json';
import type { DiscountRaw, Money, PriceRaw } from '../domain/pricing';

export type FakeVariant = {
  sku: string;
  attributes?: Record<string, unknown>;
  prices?: PriceRaw[];
};
export type FakeProduct = {
  id: string;
  key: string;
  name: string;
  typeKey: string;
  imageUrl?: string;
  variants: FakeVariant[];
};
export type FakeBundle = FakeProduct & {
  version: number;
  /** Attributes of the master variant, by name. */
  attributes: Record<string, unknown>;
};

export type Writes = {
  updateProduct: { id: string; version: number; actions: any[] }[];
  createDiscount: any[];
  updateDiscount: { id: string; version: number; actions: any[] }[];
  searches: any[];
};

export type FakeShop = {
  bundle: FakeBundle;
  products: FakeProduct[];
  discounts: DiscountRaw[];
  writes: Writes;
  /** Fail the next call of this operation (once). `conflict` answers like a version mismatch. */
  failNext?: { operation: string; conflict?: boolean };
};

const schema = buildClientSchema(introspection as never);

/**
 * Checks the variables of a mutation against the real input types, as the API does, so a payload
 * with a field the API does not know (for example `fractionDigits` in `MoneyInput`) fails the spec.
 */
const invalidVariables = (req: any, ctx: any, res: any) => {
  const operation = getOperationAST(parse(req.body.query), req.operationName);
  const result = getVariableValues(
    schema,
    operation?.variableDefinitions ?? [],
    req.variables
  );
  return result.errors
    ? res(
        ctx.errors(
          result.errors.map((error) => ({
            message: error.message,
            extensions: { code: 'InvalidInput' },
          }))
        )
      )
    : undefined;
};

export const money = (centAmount: number, currencyCode = 'EUR'): Money => ({
  currencyCode,
  centAmount,
  fractionDigits: 2,
});

let priceId = 0;
export const price = (
  country: string,
  centAmount: number,
  extra: Partial<PriceRaw> = {}
): PriceRaw => ({
  id: `price-${++priceId}`,
  key: null,
  country,
  value: money(centAmount),
  customerGroupRef: null,
  channelRef: null,
  validFrom: null,
  validUntil: null,
  custom: null,
  ...extra,
});

export const product = (
  id: string,
  prices: PriceRaw[],
  extra: Partial<FakeProduct> = {}
): FakeProduct => ({
  id,
  key: `key-${id}`,
  name: `Product ${id}`,
  typeKey: 'item',
  variants: [{ sku: `${id}-sku`, prices }],
  ...extra,
});

export const createShop = (
  options: {
    bundleAttributes?: Record<string, unknown>;
    products?: FakeProduct[];
    bundlePrices?: PriceRaw[];
    discounts?: DiscountRaw[];
    typeKey?: string;
  } = {}
): FakeShop => ({
  bundle: {
    id: 'bundle-1',
    key: 'bundle-1-key',
    name: 'Bundle One',
    typeKey: options.typeKey ?? 'bundle',
    version: 7,
    attributes: options.bundleAttributes ?? {},
    variants: [
      {
        sku: 'bundle-sku',
        prices: options.bundlePrices ?? [],
      },
    ],
  },
  products: options.products ?? [],
  discounts: options.discounts ?? [],
  writes: {
    updateProduct: [],
    createDiscount: [],
    updateDiscount: [],
    searches: [],
  },
});

const rawAttributes = (
  attrs: Record<string, unknown>,
  include?: string[] | null
) =>
  Object.entries(attrs)
    .filter(([name]) => !include || include.includes(name))
    .map(([name, value]) => ({ name, value }));

const asPriceGql = (p: PriceRaw) => ({ __typename: 'ProductPrice', ...p });

const productAttributes = (v: FakeVariant) => v.attributes ?? {};

export function createHandlers(shop: FakeShop) {
  const fail = (operation: string, ctx: any, res: any) => {
    if (shop.failNext?.operation !== operation) return undefined;
    const conflict = shop.failNext.conflict;
    shop.failNext = undefined;
    return res(
      ctx.errors([
        conflict
          ? {
              message: 'Object has a different version than expected.',
              extensions: { code: 'ConcurrentModification' },
            }
          : { message: 'boom', extensions: { code: 'InternalServerError' } },
      ])
    );
  };

  const checkVersion = (version: number, ctx: any, res: any) =>
    version !== shop.bundle.version
      ? res(
          ctx.errors([
            {
              message: 'Object has a different version than expected.',
              extensions: { code: 'ConcurrentModification' },
            },
          ])
        )
      : undefined;

  const productView = (p: FakeProduct, include?: string[] | null) => ({
    id: p.id,
    key: p.key,
    productType: { key: p.typeKey },
    masterData: {
      staged: {
        name: p.name,
        masterVariant: { images: p.imageUrl ? [{ url: p.imageUrl }] : [] },
        allVariants: p.variants.map((v) => ({
          sku: v.sku,
          attributesRaw: rawAttributes(productAttributes(v), include),
        })),
      },
    },
  });

  return [
    graphql.query('FetchBundle', (req, res, ctx) => {
      const failed = fail('FetchBundle', ctx, res);
      if (failed) return failed;
      const b = shop.bundle;
      if (req.variables.id !== b.id) return res(ctx.data({ product: null }));
      return res(
        ctx.data({
          product: {
            id: b.id,
            version: b.version,
            productType: { key: b.typeKey },
            masterData: {
              staged: {
                name: b.name,
                masterVariant: {
                  attributesRaw: rawAttributes(
                    b.attributes,
                    req.variables.attributes
                  ),
                },
              },
            },
          },
        })
      );
    }),
    graphql.query('FetchBundlePricing', (req, res, ctx) => {
      const failed = fail('FetchBundlePricing', ctx, res);
      if (failed) return failed;
      const b = shop.bundle;
      if (req.variables.id !== b.id) return res(ctx.data({ product: null }));
      return res(
        ctx.data({
          product: {
            id: b.id,
            version: b.version,
            productType: { key: b.typeKey },
            masterData: {
              staged: {
                masterVariant: {
                  sku: b.variants[0].sku,
                  attributesRaw: rawAttributes(
                    b.attributes,
                    req.variables.attributes
                  ),
                  prices: (b.variants[0].prices ?? []).map(asPriceGql),
                },
              },
            },
          },
        })
      );
    }),
    graphql.query('FetchBundleProducts', (req, res, ctx) => {
      const ids = [...String(req.variables.where).matchAll(/"([^"]+)"/g)].map(
        (m) => m[1]
      );
      return res(
        ctx.data({
          products: {
            results: shop.products
              .filter((p) => ids.includes(p.id))
              .map((p) => productView(p, req.variables.attributes)),
          },
        })
      );
    }),
    graphql.query('FetchComponentPrices', (req, res, ctx) => {
      const ids = [...String(req.variables.where).matchAll(/"([^"]+)"/g)].map(
        (m) => m[1]
      );
      return res(
        ctx.data({
          products: {
            results: shop.products
              .filter((p) => ids.includes(p.id))
              .map((p) => ({
                id: p.id,
                masterData: {
                  staged: {
                    allVariants: p.variants.map((v) => ({
                      sku: v.sku,
                      prices: (v.prices ?? []).map(asPriceGql),
                    })),
                  },
                },
              })),
          },
        })
      );
    }),
    graphql.query('SearchBundleProducts', (req, res, ctx) => {
      shop.writes.searches.push(req.variables);
      return res(
        ctx.data({
          productsSearch: {
            total: shop.products.length,
            results: shop.products.map((p) => {
              const v = productView(p, req.variables.attributes);
              return {
                id: p.id,
                product: {
                  id: p.id,
                  key: p.key,
                  productType: v.productType,
                  masterData: { current: v.masterData.staged },
                },
              };
            }),
          },
        })
      );
    }),
    graphql.query('FetchProductDiscounts', (_req, res, ctx) =>
      res(
        ctx.data({
          productDiscounts: {
            results: shop.discounts.map((d) => ({
              id: d.id,
              version: d.version,
              key: d.key ?? null,
              predicate: d.predicate,
              sortOrder: d.sortOrder,
              isActive: d.isActive,
              value: d.permyriad != null ? { permyriad: d.permyriad } : null,
            })),
          },
        })
      )
    ),
    ...['UpdateBundle', 'UpdateBundlePrices'].map((operation) =>
      graphql.mutation(operation, (req, res, ctx) => {
        const failed = fail(operation, ctx, res);
        if (failed) return failed;
        const invalid = invalidVariables(req, ctx, res);
        if (invalid) return invalid;
        const { id, version, actions } = req.variables;
        const conflict = checkVersion(version, ctx, res);
        if (conflict) return conflict;
        shop.writes.updateProduct.push({ id, version, actions });
        for (const a of actions) {
          if (a.setAttributeInAllVariants) {
            const { name, value } = a.setAttributeInAllVariants;
            shop.bundle.attributes[name] = JSON.parse(value);
          }
          if (a.changePrice) {
            const target = shop.bundle.variants[0].prices?.find(
              (p) => p.id === a.changePrice.priceId
            );
            if (target)
              target.value = {
                ...target.value,
                centAmount: a.changePrice.price.value.centPrecision.centAmount,
              };
          }
        }
        shop.bundle.version += 1;
        return res(
          ctx.data({ updateProduct: { id, version: shop.bundle.version } })
        );
      })
    ),
    graphql.mutation('CreateBundleDiscount', (req, res, ctx) => {
      const failed = fail('CreateBundleDiscount', ctx, res);
      if (failed) return failed;
      const invalid = invalidVariables(req, ctx, res);
      if (invalid) return invalid;
      const draft = req.variables.draft;
      shop.writes.createDiscount.push(draft);
      shop.discounts.push({
        id: `discount-${shop.discounts.length + 1}`,
        version: 1,
        key: draft.key,
        predicate: draft.predicate,
        sortOrder: draft.sortOrder,
        isActive: draft.isActive,
        permyriad: draft.value.relative.permyriad,
      });
      return res(ctx.data({ createProductDiscount: { id: 'new' } }));
    }),
    graphql.mutation('UpdateBundleDiscount', (req, res, ctx) => {
      const failed = fail('UpdateBundleDiscount', ctx, res);
      if (failed) return failed;
      const invalid = invalidVariables(req, ctx, res);
      if (invalid) return invalid;
      const { id, version, actions } = req.variables;
      shop.writes.updateDiscount.push({ id, version, actions });
      const d = shop.discounts.find((x) => x.id === id);
      if (d) {
        for (const a of actions) {
          if (a.changeValue)
            d.permyriad = a.changeValue.value.relative.permyriad;
          if (a.changeIsActive) d.isActive = a.changeIsActive.isActive;
        }
        d.version += 1;
      }
      return res(ctx.data({ updateProductDiscount: { id } }));
    }),
  ];
}
