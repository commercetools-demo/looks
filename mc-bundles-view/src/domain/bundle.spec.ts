import {
  DEFAULT_BUNDLE_ATTRIBUTE_NAMES,
  DEFAULT_BUNDLE_PRODUCT_TYPES,
} from '../config';
import {
  attributeText,
  parseHostUrl,
  variantLabel,
  restrictedSkus,
  toAttributeValues,
  changedAttributeActions as changedAttributeActionsFor,
  toUpdateActions as toUpdateActionsFor,
  validate as validateFor,
  type BundleAttributeNames,
  type BundleAttributeValues,
  type BundleComponent,
} from './bundle';

// The defaults come from the configuration module; the domain functions take them as arguments.
const validate = (
  components: BundleComponent[],
  ownProductId: string,
  types = DEFAULT_BUNDLE_PRODUCT_TYPES
) => validateFor(components, ownProductId, types);
const toUpdateActions = (
  values: BundleAttributeValues,
  names: BundleAttributeNames = DEFAULT_BUNDLE_ATTRIBUTE_NAMES
) => toUpdateActionsFor(values, names);
const changedAttributeActions = (
  saved: BundleAttributeValues,
  next: BundleAttributeValues,
  names: BundleAttributeNames = DEFAULT_BUNDLE_ATTRIBUTE_NAMES
) => changedAttributeActionsFor(saved, next, names);

const comp = (
  id: string,
  skus: string[] = [],
  extra = {}
): BundleComponent => ({
  productId: id,
  key: `k-${id}`,
  name: `Product ${id}`,
  variants: [{ sku: `${id}-a` }, { sku: `${id}-b` }],
  skus,
  ...extra,
});

describe('bundle model', () => {
  it('reads the product id from the host url', () => {
    expect(parseHostUrl('/my-project/products/abc-1/general')).toBe('abc-1');
    expect(parseHostUrl('/my-project/orders/x')).toBeUndefined();
  });

  it('keeps only SKUs that belong to the product', () => {
    expect(restrictedSkus([{ sku: 'a' }, { sku: 'b' }], ['b', 'zzz'])).toEqual([
      'b',
    ]);
  });

  it('validates count, duplicates, self and nested bundles', () => {
    expect(validate([comp('1')], 'own')).toContain('too-few');
    expect(validate([comp('1'), comp('1')], 'own')).toContain('duplicate');
    expect(validate([comp('own'), comp('2')], 'own')).toContain('self');
    expect(
      validate([comp('1', [], { productTypeKey: 'bundle' }), comp('2')], 'own')
    ).toContain('nested-bundle');
    expect(validate([comp('1', ['x']), comp('2')], 'own')).toContain(
      'unknown-sku'
    );
    expect(validate([comp('1'), comp('2')], 'own')).toEqual([]);
  });

  it('builds the attribute values; selecting every SKU stores no restriction', () => {
    const v = toAttributeValues([
      comp('1', ['1-a']),
      comp('2', ['2-a', '2-b']),
    ]);
    expect(v.bundleProducts).toEqual([
      { typeId: 'product', id: '1' },
      { typeId: 'product', id: '2' },
    ]);
    expect(v.bundleSkus).toEqual(['1-a']);
    expect(Object.keys(v).sort()).toEqual(['bundleProducts', 'bundleSkus']);
  });

  it('turns the values into staged setAttributeInAllVariants actions', () => {
    const actions = toUpdateActions(toAttributeValues([comp('1'), comp('2')]));
    expect(actions).toHaveLength(2);
    expect(actions[0].setAttributeInAllVariants.staged).toBe(true);
    expect(JSON.parse(actions[0].setAttributeInAllVariants.value)).toEqual([
      { typeId: 'product', id: '1' },
      { typeId: 'product', id: '2' },
    ]);
  });
});

describe('variant labels', () => {
  it('reads attribute values of every type', () => {
    expect(attributeText('50 ml', 'de-DE')).toBe('50 ml');
    expect(attributeText(30, 'de')).toBe('30');
    expect(attributeText({ 'de-DE': '50 ml', en: '50 ml EN' }, 'de-DE')).toBe(
      '50 ml'
    );
    expect(attributeText({ de: 'x', en: 'y' }, 'en-GB')).toBe('y');
    expect(attributeText({ key: 'm', label: { en: 'Medium' } }, 'en')).toBe(
      'Medium'
    );
    expect(attributeText(['a', 'b'], 'en')).toBe('a, b');
    expect(attributeText(null, 'en')).toBeUndefined();
  });
  it('puts the attribute values before the SKU', () => {
    expect(variantLabel({ sku: 'g1', attributes: ['50 ml'] })).toBe(
      '50 ml · g1'
    );
    expect(variantLabel({ sku: 'g1' })).toBe('g1');
  });

  it('detects nested bundles of every configured bundle type', () => {
    const nested = [comp('1', [], { productTypeKey: 'gift-set' }), comp('2')];
    expect(validate(nested, 'own')).not.toContain('nested-bundle');
    expect(validate(nested, 'own', ['bundle', 'gift-set'])).toContain(
      'nested-bundle'
    );
  });

  it('writes to the configured attribute names', () => {
    const names = {
      ...DEFAULT_BUNDLE_ATTRIBUTE_NAMES,
      bundleProducts: 'parts',
      bundleSkus: 'partSkus',
    };
    const actions = toUpdateActions(
      toAttributeValues([comp('1'), comp('2')]),
      names
    );
    const written = actions.map((a) => a.setAttributeInAllVariants.name);
    expect(written).toContain('parts');
    expect(written).toContain('partSkus');
    expect(written).not.toContain('bundleProducts');
    expect(written).toHaveLength(2);
  });

  describe('changedAttributeActions', () => {
    const saved = toAttributeValues([comp('1'), comp('2')]);

    it('has no actions when nothing differs', () => {
      expect(
        changedAttributeActions(
          saved,
          toAttributeValues([comp('1'), comp('2')])
        )
      ).toEqual([]);
    });

    it('writes only bundleSkus when only the SKUs differ', () => {
      const actions = changedAttributeActions(
        saved,
        toAttributeValues([comp('1', ['1-a']), comp('2')])
      );
      expect(actions.map((a) => a.setAttributeInAllVariants.name)).toEqual([
        'bundleSkus',
      ]);
      expect(JSON.parse(actions[0].setAttributeInAllVariants.value)).toEqual([
        '1-a',
      ]);
    });

    it('writes both attributes when both differ, and treats the order as a change', () => {
      expect(
        changedAttributeActions(
          saved,
          toAttributeValues([comp('2', ['2-a']), comp('1')])
        ).map((a) => a.setAttributeInAllVariants.name)
      ).toEqual(['bundleProducts', 'bundleSkus']);
    });

    it('uses the configured attribute names', () => {
      const actions = changedAttributeActions(
        saved,
        toAttributeValues([comp('1')]),
        { ...DEFAULT_BUNDLE_ATTRIBUTE_NAMES, bundleProducts: 'parts' }
      );
      expect(actions[0].setAttributeInAllVariants.name).toBe('parts');
    });
  });
});
