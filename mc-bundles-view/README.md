# Bundles (Merchant Center Custom View)

One Custom View for `bundle` products, shown in two places and rendering by page:

- **Product details** (`products.product_details.general`): assign the component products, optionally
  restricted to chosen variants.
- **Variant prices** (`products.product_variant_details.prices`): price the bundle per country against
  the sum of its components (new price, % below the sum, or a Product Discount rebate).

Source of truth on the bundle product: `bundleProducts` (set of product references) and `bundleSkus`
(optional SKU restriction; none listed for a product means all its variants). Nothing else is stored.

- `HTTP_PORT=3100 HOST_URI_PATH=/my-project/products/<id>[/variants/1/prices] npm start` – local development.
- `npm test`, `npm run typecheck`, `npm run lint`.
- Scopes: `view_products`, `manage_products`.
- Register and install like the other views; set `CUSTOM_VIEW_ID` and `APPLICATION_URL` for production.

## Configuration

- `VARIANT_ATTRIBUTES` (build time, default `size`): product attributes shown next to a variant's SKU, comma
  separated and in display order, for example `size,color`. It feeds `additionalEnv.variantAttributes` in
  `custom-view-config.mjs`, so another catalogue only needs another value at build time.
- `BUNDLE_PRODUCT_TYPES` (build time, default `bundle`): comma separated product type keys that are
  bundles; the view works on these only and refuses them as components of a bundle.
- `BUNDLE_ATTRIBUTE_PRODUCTS` and `BUNDLE_ATTRIBUTE_SKUS`: the names of the two product attributes a bundle is
  stored in, named as in the product type (defaults `bundleProducts`, `bundleSkus`). They reach the app through
  `additionalEnv` in `custom-view-config.mjs`.
- Every variable is listed in [`.env.example`](./.env.example). Defaults live in the tracked `.env`; per project override them in `.env.local` (gitignored, wins), or in the
  Connect deployment settings (`connect.yaml`).
- `.env` carries build flags and these defaults only (`ENABLE_NEW_JSX_TRANSFORM`, `FAST_REFRESH`); without the first the app
  fails in the browser with "React is not defined".

## Screenshots

The images for the docs (`docs/screenshots/bundles-*.png`) are regenerated with Cypress (`npm run cypress:screenshots`);
they need the dev server on port 3001 (once per locator) and a Merchant Center login in `.env.local`, see [`cypress/README.md`](./cypress/README.md).
