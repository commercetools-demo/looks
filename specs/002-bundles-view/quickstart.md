# Quickstart: validating Bundles end to end

A run and validation guide. Contracts: [operations.graphql](./contracts/operations.graphql). Entities: [data-model.md](./data-model.md).

## Prerequisites

- Node 22 (`mc-bundles-view/.nvmrc`), npm.
- A commercetools sandbox project with a product type `bundle` (attributes in the data model), at least one bundle product, and 3+ other products with master-variant list prices per country (and one with several variants).
- A Merchant Center user with Manage on products, and one with View only.
- The project key set in `custom-view-config.mjs` (`initialProjectKey`, placeholder `my-project`, or set `INITIAL_PROJECT_KEY`).

## Set up (once)

```shell
cd mc-bundles-view
npm install
```

## Automated checks

```shell
npm run typecheck && npm run lint && npm test && npm run build
```

Expected: all four pass (lint reports three `no-template-curly-in-string` warnings in tooling files, no errors).

| Area | Proof |
|---|---|
| `src/domain/bundle.spec.ts` | validation codes, `effectiveSkus`, attribute values, `changedAttributeActions`, update actions, `attributeText`, `variantLabel`, `parseHostUrl` |
| `src/domain/pricing.spec.ts` | sums, plain-price rules, `targetPrice`, `validateTarget`, `changePriceAction` keeps key/scope/validity/custom fields, conflicts, `nextSortOrder` |
| `src/domain/search-query.spec.ts` | search query shape |
| `src/config.spec.ts` | parsing and defaults of the build-time settings; guard that only `config.ts` names the defaults and nothing reads `process.env` |
| `src/domain/errors.spec.ts`, `src/i18n/catalogs.spec.ts` | error classification; `en`/`de` key and placeholder parity |
| `src/components/bundle-view/bundle-view.spec.tsx`, `component-row.spec.tsx` | browsing, adding, validation, variant restriction, saving, errors, View-only |
| `src/components/price-view/price-view.spec.tsx` | rows and sums, modes and validation, `changePrice` payload, rebate create/update/re-activate/off, failures, View-only |
| `src/components/bundle-view/product-result-card.spec.tsx` | result tile |

## Manual scenarios (local)

Run against the real project; the view is mounted on a product page through `HOST_URI_PATH`.

```shell
# components screen
HTTP_PORT=3100 HOST_URI_PATH=/<project>/products/<bundleId> npm start
# prices screen
HTTP_PORT=3100 HOST_URI_PATH=/<project>/products/<bundleId>/variants/1/prices npm start
```

| # | Scenario | Spec | Expected |
|---|---|---|---|
| 1 | Open a product of another type | US1.8 | "This product is not a bundle", no controls |
| 2 | Empty bundle, search "WE" | US1.2, 1.3 | hint, tiles after the pause; "Add" turns into "In bundle" |
| 3 | Add one component, change something | US1.6, FR-012 | "A bundle needs at least two products", both buttons disabled |
| 4 | Add a second one, "Save" | US1.6, FR-015 | staged update, not published; reload shows both |
| 5 | Component with 3 variants: "Only the following", pick none | US2.3 | "Pick at least one variant…", save disabled |
| 6 | Pick all 3 variants, save | US2.4 | stored as no `bundleSkus` for that component |
| 7 | Add the bundle itself / another bundle | FR-012 | the matching message, save disabled |
| 8 | Prices screen, new price below the sum for DE | US3.4, 3.9 | preview with saving; only that price changes; key, validity, custom fields intact |
| 9 | Price at or above the sum; 0; text; percent 100 | US3.7 | matching row error, save disabled |
| 10 | Mode "Rebate", 10 % for DE | US3.6, FR-027 | list price = sum; Product Discount `bundle-<sku>-DE`, active; column "10 % (this view)" |
| 11 | Same again with 12 % | US4.3 | the discount is updated, not duplicated |
| 12 | Mode "New price" for DE afterwards | US4.4 | the rebate is inactive |
| 13 | Another active discount names the SKU, mode "Rebate" | US3.8 | "Another discount already applies (key)", save disabled |
| 14 | "Save and publish" | FR-015, US3.9 | product published |
| 15 | View-only user | FR-003 | every writing control disabled with the text "You need the Manage permission to change this."; nothing hidden |
| 16 | Switch Merchant Center to German | FR-008 | all texts German |
