// Build-time settings come from `.env` (defaults, tracked) and `.env.local` (per project, gitignored).
// An unset or blank variable stays undefined: the defaults live in `src/config.ts` only.
const env = (name) => process.env[name]?.trim() || undefined;

/**
 * @type {import('@commercetools-frontend/application-config').ConfigOptionsForCustomView}
 */
const config = {
  name: 'Bundles',
  cloudIdentifier: '${env:CLOUD_IDENTIFIER}',
  env: {
    development: {
      initialProjectKey: process.env.INITIAL_PROJECT_KEY || 'my-project',
      // Page the view is shown on in local development: the product page shows the
      // components, `/variants/1/prices` the prices. Set HOST_URI_PATH to a real bundle product.
      hostUriPath:
        process.env.HOST_URI_PATH || '/my-project/products/product-id',
    },
    production: {
      customViewId: '${env:CUSTOM_VIEW_ID}',
      url: '${env:APPLICATION_URL}',
    },
  },
  oAuthScopes: {
    view: ['view_products'],
    manage: ['manage_products'],
  },
  // Product attributes shown next to a variant's SKU (comma separated, in display order).
  // Set VARIANT_ATTRIBUTES when building for another catalogue, for example "size,color".
  additionalEnv: {
    variantAttributes: env('VARIANT_ATTRIBUTES'),
    // Product types that are bundles (comma separated).
    bundleProductTypes: env('BUNDLE_PRODUCT_TYPES'),
    // Where a bundle is stored: the names of the product attributes.
    bundleAttributes: {
      bundleProducts: env('BUNDLE_ATTRIBUTE_PRODUCTS'),
      bundleSkus: env('BUNDLE_ATTRIBUTE_SKUS'),
    },
  },
  type: 'CustomPanel',
  typeSettings: {
    size: 'LARGE',
  },
  locators: [
    'products.product_details.general',
    'products.product_variant_details.prices',
  ],
};

export default config;
