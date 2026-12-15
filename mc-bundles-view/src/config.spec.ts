import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  DEFAULT_BUNDLE_ATTRIBUTE_NAMES,
  DEFAULT_BUNDLE_PRODUCT_TYPES,
  DEFAULT_VARIANT_ATTRIBUTES,
  parseBundleAttributeNames,
  parseBundleProductTypes,
  parseVariantAttributes,
} from './config';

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

describe('where configuration is read', () => {
  const sources = (dir = join(__dirname)): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(entry.name) &&
        !/\.(spec|d)\.tsx?$/.test(entry.name) &&
        !path.includes('test-utils')
        ? [path]
        : [];
    });

  it('reads process.env nowhere in the app: build time values come through custom-view-config.mjs', () => {
    const offenders = sources().filter((file) =>
      /process\.env/.test(readFileSync(file, 'utf8'))
    );
    expect(offenders).toEqual([]);
  });

  it('names the default product type and attributes only in config.ts', () => {
    const literals = [
      ...DEFAULT_BUNDLE_PRODUCT_TYPES,
      ...Object.values(DEFAULT_BUNDLE_ATTRIBUTE_NAMES),
    ].map((value) => `'${value}'`);
    const offenders = sources()
      .filter((file) => !file.endsWith('/config.ts'))
      .filter((file) => {
        const text = readFileSync(file, 'utf8');
        return literals.some((literal) => text.includes(literal));
      });
    expect(offenders).toEqual([]);
  });
});
