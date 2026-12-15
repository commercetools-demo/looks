import {
  DEFAULT_VARIANT_ATTRIBUTES,
  parseBundleAttributeNames,
  parseBundleProductTypes,
  parseVariantAttributes,
} from './config';
import {
  DEFAULT_BUNDLE_ATTRIBUTE_NAMES,
  DEFAULT_BUNDLE_PRODUCT_TYPES,
} from './domain/bundle';

describe('parseVariantAttributes', () => {
  it('reads a comma separated string and a list, trimmed', () => {
    expect(parseVariantAttributes(' size , color ,')).toEqual([
      'size',
      'color',
    ]);
    expect(parseVariantAttributes(['size', ' finish '])).toEqual([
      'size',
      'finish',
    ]);
  });
  it('falls back to the default', () => {
    expect(parseVariantAttributes(undefined)).toEqual(
      DEFAULT_VARIANT_ATTRIBUTES
    );
    expect(parseVariantAttributes('  , ')).toEqual(DEFAULT_VARIANT_ATTRIBUTES);
  });
});

describe('parseBundleProductTypes', () => {
  it('reads several product type keys', () => {
    expect(parseBundleProductTypes('bundle, gift-set,')).toEqual([
      'bundle',
      'gift-set',
    ]);
  });
  it('falls back to the default', () => {
    expect(parseBundleProductTypes(undefined)).toEqual(
      DEFAULT_BUNDLE_PRODUCT_TYPES
    );
    expect(parseBundleProductTypes(' ')).toEqual(DEFAULT_BUNDLE_PRODUCT_TYPES);
  });
});

describe('parseBundleAttributeNames', () => {
  it('overrides single names and keeps the others', () => {
    expect(
      parseBundleAttributeNames({ bundleProducts: ' parts ', bundleSkus: '' })
    ).toEqual({ ...DEFAULT_BUNDLE_ATTRIBUTE_NAMES, bundleProducts: 'parts' });
  });
  it('falls back to the defaults', () => {
    expect(parseBundleAttributeNames(undefined)).toEqual(
      DEFAULT_BUNDLE_ATTRIBUTE_NAMES
    );
  });
});
