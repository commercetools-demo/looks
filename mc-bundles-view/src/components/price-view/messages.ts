import { defineMessages } from 'react-intl';

export default defineMessages({
  title: { id: 'BundlePrices.title', defaultMessage: 'Bundle prices' },
  subtitle: {
    id: 'BundlePrices.subtitle',
    defaultMessage:
      'Price this bundle per country against the sum of its components: a new price, or a rebate on the sum.',
  },
  notBundle: {
    id: 'BundlePrices.notBundle',
    defaultMessage: 'This product is not a bundle (product type {types}).',
  },
  loadFailed: {
    id: 'BundlePrices.loadFailed',
    defaultMessage: 'The prices could not be loaded.',
  },
  noComponents: {
    id: 'BundlePrices.noComponents',
    defaultMessage:
      'Assign the components first (Bundle components on the product page).',
  },
  empty: {
    id: 'BundlePrices.empty',
    defaultMessage: 'This bundle has no list prices with a country.',
  },
  modeAmount: { id: 'BundlePrices.modeAmount', defaultMessage: 'New price' },
  modePercent: {
    id: 'BundlePrices.modePercent',
    defaultMessage: 'New price, % below sum',
  },
  modeDiscount: {
    id: 'BundlePrices.modeDiscount',
    defaultMessage: 'Rebate on the sum',
  },
  columnCountry: {
    id: 'BundlePrices.columnCountry',
    defaultMessage: 'Country',
  },
  columnSum: {
    id: 'BundlePrices.columnSum',
    defaultMessage: 'Sum of components',
  },
  columnPrice: {
    id: 'BundlePrices.columnPrice',
    defaultMessage: 'Current price',
  },
  columnRebate: { id: 'BundlePrices.columnRebate', defaultMessage: 'Rebate' },
  columnInput: { id: 'BundlePrices.columnInput', defaultMessage: 'New value' },
  columnPreview: { id: 'BundlePrices.columnPreview', defaultMessage: 'Result' },
  noSum: {
    id: 'BundlePrices.noSum',
    defaultMessage: 'A component has no price here',
  },
  noRebate: { id: 'BundlePrices.noRebate', defaultMessage: '—' },
  ownRebate: {
    id: 'BundlePrices.ownRebate',
    defaultMessage: '{percent} % (this view)',
  },
  otherRebate: {
    id: 'BundlePrices.otherRebate',
    defaultMessage: '{percent} % ({key})',
  },
  preview: {
    id: 'BundlePrices.preview',
    defaultMessage: '{price} (−{percent} %)',
  },
  save: { id: 'BundlePrices.save', defaultMessage: 'Save' },
  savePublish: {
    id: 'BundlePrices.savePublish',
    defaultMessage: 'Save and publish',
  },
  'error.not-a-number': {
    id: 'BundlePrices.error.notANumber',
    defaultMessage: 'Enter a number',
  },
  'error.not-positive': {
    id: 'BundlePrices.error.notPositive',
    defaultMessage: 'Price must be above 0',
  },
  'error.not-below-sum': {
    id: 'BundlePrices.error.notBelowSum',
    defaultMessage: 'Must be below the sum',
  },
  'error.percent-range': {
    id: 'BundlePrices.error.percentRange',
    defaultMessage: 'Percentage between 0 and 100',
  },
  'error.conflict': {
    id: 'BundlePrices.error.conflict',
    defaultMessage: 'Another discount already applies',
  },
});
