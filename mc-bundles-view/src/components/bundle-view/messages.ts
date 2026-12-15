import { defineMessages } from 'react-intl';

export default defineMessages({
  title: { id: 'Bundle.title', defaultMessage: 'Bundle components' },
  subtitle: {
    id: 'Bundle.subtitle',
    defaultMessage:
      'The products this bundle consists of. Restrict a product to chosen variants if needed.',
  },
  notBundle: {
    id: 'Bundle.notBundle',
    defaultMessage: 'This product is not a bundle (product type {types}).',
  },
  loadFailed: {
    id: 'Bundle.loadFailed',
    defaultMessage: 'The bundle could not be loaded.',
  },
  empty: {
    id: 'Bundle.empty',
    defaultMessage: 'No components yet. Search a product below.',
  },
  columnProduct: { id: 'Bundle.columnProduct', defaultMessage: 'Product' },
  columnVariants: { id: 'Bundle.columnVariants', defaultMessage: 'Variants' },
  allVariants: { id: 'Bundle.allVariants', defaultMessage: 'All variants' },
  onlyVariants: {
    id: 'Bundle.onlyVariants',
    defaultMessage: 'Only the following variants:',
  },
  variantMode: {
    id: 'Bundle.variantMode',
    defaultMessage: 'Which variants are included',
  },
  variantSkus: {
    id: 'Bundle.variantSkus',
    defaultMessage: 'Included variants (SKU)',
  },
  skuRequired: {
    id: 'Bundle.skuRequired',
    defaultMessage: 'Pick at least one variant, or choose all variants.',
  },
  onlySelected: {
    id: 'Bundle.onlySelected',
    defaultMessage: '{count} of {total} variants',
  },
  remove: { id: 'Bundle.remove', defaultMessage: 'Remove' },
  searchLabel: {
    id: 'Bundle.searchLabel',
    defaultMessage: 'Search products to add',
  },
  searchPlaceholder: {
    id: 'Bundle.searchPlaceholder',
    defaultMessage: 'Name, key or SKU',
  },
  imageMissing: { id: 'Bundle.imageMissing', defaultMessage: 'No image' },
  noHits: { id: 'Bundle.noHits', defaultMessage: 'No products found.' },
  add: { id: 'Bundle.add', defaultMessage: 'Add' },
  added: { id: 'Bundle.added', defaultMessage: 'In bundle' },
  save: { id: 'Bundle.save', defaultMessage: 'Save' },
  savePublish: { id: 'Bundle.savePublish', defaultMessage: 'Save and publish' },
  'validation.too-few': {
    id: 'Bundle.validation.tooFew',
    defaultMessage: 'A bundle needs at least two products.',
  },
  'validation.duplicate': {
    id: 'Bundle.validation.duplicate',
    defaultMessage: 'A product is listed more than once.',
  },
  'validation.self': {
    id: 'Bundle.validation.self',
    defaultMessage: 'A bundle cannot contain itself.',
  },
  'validation.nested-bundle': {
    id: 'Bundle.validation.nestedBundle',
    defaultMessage: 'A bundle cannot contain another bundle.',
  },
  'validation.unknown-sku': {
    id: 'Bundle.validation.unknownSku',
    defaultMessage: 'A selected SKU does not belong to its product.',
  },
});
