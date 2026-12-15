import { defineMessages } from 'react-intl';

export default defineMessages({
  saved: { id: 'BundleCommon.saved', defaultMessage: 'Saved.' },
  savedPublished: {
    id: 'BundleCommon.savedPublished',
    defaultMessage: 'Saved and published.',
  },
  failed: {
    id: 'BundleCommon.failed',
    defaultMessage: '{operation} failed. {reason}',
  },
  'operation.saveComponents': {
    id: 'BundleCommon.operation.saveComponents',
    defaultMessage: 'Saving the components',
  },
  'operation.savePrices': {
    id: 'BundleCommon.operation.savePrices',
    defaultMessage: 'Saving the prices',
  },
  'operation.createRebate': {
    id: 'BundleCommon.operation.createRebate',
    defaultMessage: 'Creating the rebate',
  },
  'operation.updateRebate': {
    id: 'BundleCommon.operation.updateRebate',
    defaultMessage: 'Updating the rebate',
  },
  'reason.conflict': {
    id: 'BundleCommon.reason.conflict',
    defaultMessage:
      'The product was changed by someone else. Reload the page and try again.',
  },
  'reason.forbidden': {
    id: 'BundleCommon.reason.forbidden',
    defaultMessage: 'You do not have the permission to do this.',
  },
  'reason.network': {
    id: 'BundleCommon.reason.network',
    defaultMessage: 'The connection failed. Try again.',
  },
  'reason.unknown': {
    id: 'BundleCommon.reason.unknown',
    defaultMessage: 'Try again, or reload the page.',
  },
  pricesSavedRebateFailed: {
    id: 'BundleCommon.pricesSavedRebateFailed',
    defaultMessage:
      'The prices were saved, but a rebate could not be written. Check the rebate column.',
  },
  noPermission: {
    id: 'BundleCommon.noPermission',
    defaultMessage: 'You need the Manage permission to change this.',
  },
});
