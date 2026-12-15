/**
 * Bundle pricing as pure functions: the sum of the component prices per country,
 * a target price from an amount or a percentage, the `changePrice` payload that keeps
 * everything else on the price, and the Product Discount that carries a bundle rebate.
 */

export type Money = {
  currencyCode: string;
  centAmount: number;
  fractionDigits: number;
};

export type PriceRaw = {
  id?: string;
  key?: string | null;
  country?: string | null;
  value: Money;
  customerGroupRef?: { id: string } | null;
  channelRef?: { id: string } | null;
  validFrom?: string | null;
  validUntil?: string | null;
  custom?: {
    typeRef?: { id: string } | null;
    customFieldsRaw?: { name: string; value: unknown }[] | null;
  } | null;
};

export type ComponentPrices = {
  /** Prices of the variant that counts for this component. */
  prices: PriceRaw[];
};

/** A list price a shopper without customer group or channel pays at `now`. */
export function isPlainPrice(p: PriceRaw, now = new Date()): boolean {
  if (p.customerGroupRef || p.channelRef) return false;
  if (p.validFrom && new Date(p.validFrom) > now) return false;
  if (p.validUntil && new Date(p.validUntil) <= now) return false;
  return true;
}

export function plainPriceFor(
  prices: PriceRaw[],
  country: string,
  currency: string,
  now = new Date()
): PriceRaw | undefined {
  return prices.find(
    (p) =>
      isPlainPrice(p, now) &&
      p.country === country &&
      p.value.currencyCode === currency
  );
}

export type SumResult = { sum: number } | { missing: true };

/** Sum of the components' plain prices for a cell; missing if any component has none. */
export function componentSum(
  components: ComponentPrices[],
  country: string,
  currency: string,
  now = new Date()
): SumResult {
  let sum = 0;
  for (const c of components) {
    const p = plainPriceFor(c.prices, country, currency, now);
    if (!p) return { missing: true };
    sum += p.value.centAmount;
  }
  return components.length ? { sum } : { missing: true };
}

export type PriceMode = 'amount' | 'percent' | 'discount';

/**
 * The bundle's list price for a mode. `amount` is the target price in minor units,
 * `percent` and `discount` take a percentage (0 < p < 100, one decimal) off the sum.
 * Under `discount` the list price stays the sum and the Product Discount does the rest.
 */
export function targetPrice(
  mode: PriceMode,
  value: number,
  sum: number
): { listPrice: number; finalPrice: number } {
  if (mode === 'amount') return { listPrice: value, finalPrice: value };
  const final = Math.round(sum * (1 - value / 100));
  return { listPrice: mode === 'discount' ? sum : final, finalPrice: final };
}

export type PriceErrorCode =
  | 'not-a-number'
  | 'not-positive'
  | 'not-below-sum'
  | 'percent-range';

export function validateTarget(
  mode: PriceMode,
  value: number,
  sum: number
): PriceErrorCode | undefined {
  if (!Number.isFinite(value)) return 'not-a-number';
  if (mode !== 'amount' && (value <= 0 || value >= 100)) return 'percent-range';
  const { finalPrice } = targetPrice(mode, value, sum);
  if (finalPrice <= 0) return 'not-positive';
  if (finalPrice >= sum) return 'not-below-sum';
  return undefined;
}

/** Saving of the final price against the sum, in percent with one decimal. */
export function savingPercent(sum: number, finalPrice: number): number {
  return sum > 0 ? Math.round(((sum - finalPrice) / sum) * 1000) / 10 : 0;
}

/** `changePrice` that replaces only the amount; key, scope, validity and custom fields stay. */
export function changePriceAction(existing: PriceRaw, centAmount: number) {
  const fields = (existing.custom?.customFieldsRaw ?? []).filter(
    (f) => f.value !== null && f.value !== undefined
  );
  return {
    changePrice: {
      priceId: existing.id,
      staged: true,
      price: {
        value: {
          centPrecision: {
            currencyCode: existing.value.currencyCode,
            centAmount,
            fractionDigits: existing.value.fractionDigits,
          },
        },
        ...(existing.key ? { key: existing.key } : {}),
        ...(existing.country ? { country: existing.country } : {}),
        ...(existing.customerGroupRef
          ? {
              customerGroup: {
                typeId: 'customer-group',
                id: existing.customerGroupRef.id,
              },
            }
          : {}),
        ...(existing.channelRef
          ? { channel: { typeId: 'channel', id: existing.channelRef.id } }
          : {}),
        ...(existing.validFrom ? { validFrom: existing.validFrom } : {}),
        ...(existing.validUntil ? { validUntil: existing.validUntil } : {}),
        ...(existing.custom?.typeRef && fields.length
          ? {
              custom: {
                type: { typeId: 'type', id: existing.custom.typeRef.id },
                fields: fields.map((f) => ({
                  name: f.name,
                  value: JSON.stringify(f.value),
                })),
              },
            }
          : {}),
      },
    },
  };
}

// --- Product Discounts -------------------------------------------------------

export type DiscountRaw = {
  id: string;
  version: number;
  key?: string | null;
  predicate: string;
  sortOrder: string;
  isActive: boolean;
  permyriad?: number | null;
};

export const discountKey = (sku: string, country: string) =>
  `bundle-${sku}-${country}`;

export const discountPredicate = (sku: string, country: string) =>
  `country = "${country}" and sku in ("${sku}")`;

/** Discounts other than ours whose predicate names the SKU for this country (or any country). */
export function conflictingDiscounts(
  all: DiscountRaw[],
  sku: string,
  country: string
): DiscountRaw[] {
  const ours = discountKey(sku, country);
  return all.filter((d) => {
    if (!d.isActive || d.key === ours) return false;
    const skus = /sku in \(([^)]*)\)/.exec(d.predicate)?.[1] ?? '';
    if (!skus.includes(`"${sku}"`)) return false;
    const c = /country = "([A-Z]{2})"/.exec(d.predicate)?.[1];
    return !c || c === country;
  });
}

/** Next free slot below 0.5, after the existing country discounts. */
export function nextSortOrder(all: DiscountRaw[]): string {
  const used = all
    .map((d) => Number(d.sortOrder))
    .filter((n) => Number.isFinite(n) && n < 0.5);
  const next =
    Math.round(((used.length ? Math.max(...used) : 0) + 0.0001) * 1e5) / 1e5;
  return String(next).replace(/0+$/, '');
}

export function parseHostUrl(hostUrl: string): string | undefined {
  return /\/products\/([^/?#]+)/.exec(hostUrl)?.[1];
}
