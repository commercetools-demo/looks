# Research: Bundles

Retrospective: each entry records a decision already built into `mc-bundles-view/`, why, and what was rejected. No `NEEDS CLARIFICATION` remains in the spec. Open points are in R9.

## R1. A Custom View, not a Custom Application

- **Decision**: `CustomPanel` (size `LARGE`) with two locators, `products.product_details.general` and `products.product_variant_details.prices`.
- **Rationale**: Bundles are edited where the product is edited; the merchandiser keeps product context, and the host URL gives the product id. No menu entry, no routing of its own.
- **Alternatives**: a Custom Application like Looks (loses the product context, needs its own product picker for the bundle itself); a `CustomTab` (needs a product-type tab slot per page, no benefit over a panel).

## R2. One bundle, two screens chosen by host URL

- **Decision**: `routes.tsx` shows `PriceView` when the host URL matches `/variants/<n>/prices`, else `BundleView`.
- **Rationale**: one build, one registration, one `CUSTOM_VIEW_ID` and one `connect.yaml` application serve both locators; a Custom View has no router of its own.
- **Alternatives**: two views (two registrations and deployments for shared code).

## R3. Components are attributes, not a separate resource

- **Decision**: a bundle is stored in two attributes on the master variant, `bundleProducts` and `bundleSkus`, written with `setAttributeInAllVariants` (staged). Nothing derived is written.
- **Rationale**: the two attributes are the whole truth; counts, key lists and JSON copies can be derived by any reader and go stale when a product is renamed. Staged writes follow the Products application: the merchant publishes deliberately ("Save and publish" is the shortcut).
- **Alternatives**: a Custom Object per bundle like Looks (the shop would need a second lookup, and the product page could not carry the data); also writing `bundleContents`, `bundleComponents`, `componentCount` and `componentsResolved` as the earlier version did (dropped on request: nothing in this repository reads them; any reader outside it must switch to `bundleProducts`).
- **Configuration**: product types and attribute names are build-time settings in `.env` (`BUNDLE_PRODUCT_TYPES`, `BUNDLE_ATTRIBUTE_*`), like `VARIANT_ATTRIBUTES`, so another catalogue needs only other values.

## R4. "All variants" is stored as nothing

- **Decision**: a selection containing every variant is stored as no `bundleSkus` entries (`effectiveSkus`).
- **Rationale**: a variant added to the component later is then included without touching the bundle.
- **Alternatives**: always store explicit SKUs (silently excludes new variants).

## R5. Pricing: three modes, one validity rule

- **Decision**: `amount`, `percent`, `discount`. A price is valid when `0 < final < sum`. Only plain list prices count (valid now, no customer group, no channel), for the bundle and for the components alike.
- **Rationale**: those are the prices a shopper without context pays, the ones the saving claim is about. `changePrice` keeps everything but the amount so prices with keys, validity or custom fields survive (SC-003).
- **Alternatives**: `setPrices` (replaces the whole set, loses ids and custom fields); using a Cart Discount like Looks (the bundle is a product with its own price, a cart rule is not needed).

## R6. Rebate as a Product Discount, one per SKU and country

- **Decision**: key `bundle-<sku>-<country>`, predicate `country = "XX" and sku in ("SKU")`, relative permyriad, `sortOrder` in the next slot below 0.5; foreign discounts are only read.
- **Rationale**: a deterministic key makes the view idempotent (find, update, never duplicate) and lets it recognize its own discounts. The predicate scopes by SKU and country, matching the per-country rows. Reading foreign discounts prevents stacking a second discount on top of the bundle price.
- **Alternatives**: one discount per bundle (cannot differ by country); deleting the discount when a price mode replaces it (loses history; inactive is enough and re-activation is an update).

## R7. Write order is product first, then discounts, without a transaction

- **Decision**: one `updateProduct` (price changes, publish), then discount creates/updates sequentially, then reload both.
- **Rationale**: the platform has no cross-resource transaction. Price first means a failed discount write leaves a visible, valid state (the new list price), and the reload shows the truth.
- **Alternatives**: discounts first (a rebate could apply to the old list price); compensating rollback (more code than the risk justifies, see Known Gap 5).

## R8. Reuse from the Looks app

- **Decision**: the product search query (`buildProductSearchQuery`), tile layout and the `VARIANT_ATTRIBUTES` configuration mirror `mc-looks-app`; code is **copied**, not shared.
- **Rationale**: Connect builds each folder on its own and the repository has no workspaces (see `CLAUDE.md`).
- **Alternatives**: a shared package (needs workspaces or publishing; rejected by the repository layout).

## R9. Open points

- **Product Search in the local schema**: `schemas/ctp.json` in `mc-bundles-view/` predates `productsSearch` and `SearchQueryInput`; the other nine operations validate against it, the search operation does not (see `contracts/operations.graphql`). The query is the one Looks already uses against the live API. Refresh the schema snapshot (`generate-types:ctp` is interactive in Looks; the Bundles project has no script for it) or accept the gap.
- **Lint is red**: `npm run lint` reports 43 prettier errors in tooling files (`eslint.config.js`, `jest.*.js`, `custom-view-config.mjs`, `@types*`), none in `src/`. The new CI job `bundles_view_build_lint_and_test` would fail on it. There is no prettier config in `mc-bundles-view/` (Looks has one with `singleQuote`); the source is formatted with double quotes.
- **Known Gaps 1 to 8** of the spec: decisions for the team; see the plan's "Proposed work".
