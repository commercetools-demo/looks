import {
  changePriceAction,
  componentSum,
  conflictingDiscounts,
  nextSortOrder,
  parseHostUrl,
  savingPercent,
  targetPrice,
  validateTarget,
  type DiscountRaw,
  type PriceRaw,
} from './pricing';

const eur = (centAmount: number) => ({
  currencyCode: 'EUR',
  centAmount,
  fractionDigits: 2,
});
const price = (
  centAmount: number,
  extra: Partial<PriceRaw> = {}
): PriceRaw => ({
  id: `p${centAmount}`,
  country: 'DE',
  value: eur(centAmount),
  ...extra,
});

describe('component sum', () => {
  it('adds the plain prices of the country', () => {
    expect(
      componentSum(
        [{ prices: [price(1000)] }, { prices: [price(2500)] }],
        'DE',
        'EUR'
      )
    ).toEqual({ sum: 3500 });
  });
  it('ignores group, channel and expired prices', () => {
    const r = componentSum(
      [
        {
          prices: [price(900, { customerGroupRef: { id: 'g' } }), price(1000)],
        },
        {
          prices: [
            price(500, { validUntil: '2000-01-01T00:00:00Z' }),
            price(2500),
          ],
        },
      ],
      'DE',
      'EUR'
    );
    expect(r).toEqual({ sum: 3500 });
  });
  it('has no sum when a component lacks the country', () => {
    expect(
      componentSum([{ prices: [price(1000)] }, { prices: [] }], 'DE', 'EUR')
    ).toEqual({
      missing: true,
    });
  });
});

describe('target price', () => {
  it('takes an amount as is', () => {
    expect(targetPrice('amount', 3000, 3500)).toEqual({
      listPrice: 3000,
      finalPrice: 3000,
    });
  });
  it('takes a percentage off the sum; a discount leaves the list price at the sum', () => {
    expect(targetPrice('percent', 10, 3500)).toEqual({
      listPrice: 3150,
      finalPrice: 3150,
    });
    expect(targetPrice('discount', 10, 3500)).toEqual({
      listPrice: 3500,
      finalPrice: 3150,
    });
  });
  it('validates', () => {
    expect(validateTarget('amount', 3500, 3500)).toBe('not-below-sum');
    expect(validateTarget('amount', 0, 3500)).toBe('not-positive');
    expect(validateTarget('percent', 100, 3500)).toBe('percent-range');
    expect(validateTarget('amount', NaN, 3500)).toBe('not-a-number');
    expect(validateTarget('percent', 12.5, 3500)).toBeUndefined();
  });
  it('computes the saving', () => {
    expect(savingPercent(3500, 3150)).toBe(10);
  });
});

describe('changePrice', () => {
  it('keeps key, scope and custom fields', () => {
    const a = changePriceAction(
      price(3500, {
        key: 'price-b1-DE',
        custom: {
          typeRef: { id: 't1' },
          customFieldsRaw: [{ name: 'loyaltyPointsEarnRate', value: 2 }],
        },
      }),
      3150
    );
    expect(a.changePrice.price.value.centPrecision.centAmount).toBe(3150);
    expect(a.changePrice.price.key).toBe('price-b1-DE');
    expect(a.changePrice.price.country).toBe('DE');
    expect(a.changePrice.price.custom).toEqual({
      type: { typeId: 'type', id: 't1' },
      fields: [{ name: 'loyaltyPointsEarnRate', value: '2' }],
    });
  });
  it('omits custom when the price has none', () => {
    expect(
      changePriceAction(price(1000), 900).changePrice.price
    ).not.toHaveProperty('custom');
  });
});

describe('discounts', () => {
  const d = (
    key: string,
    predicate: string,
    sortOrder = '0.0001',
    isActive = true
  ): DiscountRaw => ({
    id: key,
    version: 1,
    key,
    predicate,
    sortOrder,
    isActive,
  });
  it('finds other active discounts for the sku and country', () => {
    const all = [
      d('pd-DE-1', 'country = "DE" and sku in ("b1", "b2")'),
      d('pd-CH-1', 'country = "CH" and sku in ("b1")'),
      d('pd-DE-off', 'country = "DE" and sku in ("b1")', '0.0002', false),
      d('bundle-b1-DE', 'country = "DE" and sku in ("b1")'),
      d('vip', 'customerGroup.key = "vip" and sku in ("b1")'),
    ];
    expect(conflictingDiscounts(all, 'b1', 'DE').map((x) => x.key)).toEqual([
      'pd-DE-1',
      'vip',
    ]);
  });
  it('picks the next sort order below 0.5', () => {
    expect(nextSortOrder([d('a', 'x', '0.00041'), d('v', 'x', '0.9')])).toBe(
      '0.00051'
    );
    expect(nextSortOrder([])).toBe('0.0001');
  });
});

describe('host url', () => {
  it('reads the product id', () => {
    expect(parseHostUrl('/my-project/products/abc/variants/1/prices')).toBe(
      'abc'
    );
  });
});

describe('edge cases', () => {
  it('rounds to the minor unit and accepts the extremes of a percentage', () => {
    // 3333 × (1 − 0.1 %) = 3329.667 → 3330
    expect(targetPrice('percent', 0.1, 3333).finalPrice).toBe(3330);
    expect(validateTarget('percent', 0.1, 3333)).toBeUndefined();
    // 3333 × (1 − 99.9 %) = 3.333 → 3
    expect(targetPrice('percent', 99.9, 3333).finalPrice).toBe(3);
    expect(validateTarget('percent', 99.9, 3333)).toBeUndefined();
  });

  it('refuses a percentage that rounds to a price of zero', () => {
    expect(validateTarget('percent', 99.99, 4)).toBe('not-positive');
  });

  it('refuses a percentage that rounds back to the sum', () => {
    expect(validateTarget('percent', 0.01, 100)).toBe('not-below-sum');
  });

  it('keeps the amount for a currency without fraction digits', () => {
    const jpy = price(1000, {
      value: { currencyCode: 'JPY', centAmount: 1000, fractionDigits: 0 },
    });
    const action = changePriceAction(jpy, 900);
    expect(action.changePrice.price.value.centPrecision).toEqual({
      currencyCode: 'JPY',
      centAmount: 900,
      fractionDigits: 0,
    });
  });

  it('drops custom fields whose value is null', () => {
    const action = changePriceAction(
      price(1000, {
        custom: {
          typeRef: { id: 't1' },
          customFieldsRaw: [
            { name: 'a', value: null },
            { name: 'b', value: 'x' },
          ],
        },
      }),
      900
    );
    expect(action.changePrice.price.custom?.fields).toEqual([
      { name: 'b', value: '"x"' },
    ]);
  });

  it('sends no custom block when every custom field is null', () => {
    const action = changePriceAction(
      price(1000, {
        custom: {
          typeRef: { id: 't1' },
          customFieldsRaw: [{ name: 'a', value: null }],
        },
      }),
      900
    );
    expect(action.changePrice.price).not.toHaveProperty('custom');
  });

  it('reports a saving of 0 for a sum of 0', () => {
    expect(savingPercent(0, 0)).toBe(0);
  });
});
