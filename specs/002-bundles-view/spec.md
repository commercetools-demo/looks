# Feature Specification: Bundles (Merchant Center Custom View for bundle products)

**Feature Branch**: `002-bundles-view` (spec directory only; no git branch created)

**Created**: 2026-12-15

**Status**: Draft (retrospective: written after the view was integrated as `mc-bundles-view/`; it describes the behavior of the implemented view and lists the gaps against the project rules in "Known Gaps")

**Input**: The `mc-bundles-view/` project (formerly a separate "bundle" repository) merged into this repository, including its README, `custom-view-config.mjs`, domain logic (`src/domain/`), hooks (`src/hooks/`) and screens (`src/components/`).

**Relation to Looks** ([`../001-looks-app/`](../001-looks-app/spec.md)): both features sell several products as a set below the sum of the single prices, but they are different tools. A **look** is a curated outfit, stored as Custom Object + Discount Group + Cart Discounts and priced in the cart. A **bundle** is a **product** of the product type `bundle`: its components are attributes of that product, and its price is a normal price of the bundle product (optionally with a Product Discount). The two share the product search and the variant-attribute configuration (`VARIANT_ATTRIBUTES`), nothing else.

## Overview

A merchandiser maintains a bundle product in the Merchant Center's Products application. Two things are missing there: which products a bundle consists of, and what it costs compared with buying the components separately. Today both are edited by hand as raw attributes and prices.

**Bundles** closes that gap with one Merchant Center **Custom View** (a panel inside the product pages, not a menu entry), shown in two places and rendering by page:

- On the **product details page** (General tab) of a bundle: assign the component products, optionally restricted to chosen variants.
- On the **variant prices page** of a bundle: price the bundle per country against the sum of its components.

The view acts only on products whose product type key is `bundle`; on any other product it says so and changes nothing.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Assign the components of a bundle (Priority: P1)

A merchandiser opens a bundle product, sees the panel "Bundle components" with the current components, searches products, adds them, removes some, and saves.

**Why this priority**: A bundle without components is not sellable and cannot be priced; this is the slice that makes everything else possible.

**Independent Test**: Open an empty bundle, add two products, save; reload the page and both components are shown; the product's attributes carry the saved values (see data-model.md).

**Acceptance Scenarios**:

1. **Given** a bundle with saved components, **When** the panel opens, **Then** each component is listed with image, name (linked to its product page), and its variant choice, in the saved order.
2. **Given** a bundle without components, **When** the panel opens, **Then** it says "No components yet. Search a product below." and shows the product search with a first browse already loaded.
3. **Given** the search field, **When** the user types, **Then** after a pause of 300 ms products are found by name, description, slug, search keywords, key, product id or variant SKU (substring, case-insensitive), 20 at most; an empty field lists products that have a name; no match shows "No products found."
4. **Given** a search result, **When** the user presses "Add", **Then** the product is appended as a component; a product already in the bundle shows "In bundle" instead and cannot be added twice.
5. **Given** a component, **When** the user presses "Remove", **Then** it leaves the list (not yet saved).
6. **Given** unsaved changes that are valid, **When** the user presses "Save", **Then** the product is updated as staged changes and stays unpublished; with "Save and publish" it is published right after in the same update. Without changes, or with a validation problem, both buttons are disabled and no call is made.
7. **Given** a save succeeded, **Then** the panel reloads the product and shows the saved state without unsaved changes.
8. **Given** the product is not of type `bundle`, **Then** the panel shows "This product is not a bundle (product type bundle)." and no controls.
9. **Given** the product cannot be loaded, **Then** the panel shows "The bundle could not be loaded." and no controls.

---

### User Story 2 - Restrict a component to chosen variants (Priority: P1)

By default a component means the whole product: every variant, including variants added later. A merchandiser can restrict it to some variants (for example only the 50 ml size).

**Why this priority**: Products with sizes would otherwise force a bundle to include every size.

**Independent Test**: Add a product with three variants, choose "Only the following variants", pick one SKU, save; reload and the choice persists. Pick all three SKUs, save; it is stored as "no restriction".

**Acceptance Scenarios**:

1. **Given** a component with more than one variant, **Then** the user can choose "All variants" or "Only the following variants:"; a component with a single variant offers no choice.
2. **Given** "Only the following variants", **Then** the variants are offered as `<attribute values> · <SKU>` (for example `50 ml · WE-123`), using the configured variant attributes in the configured order; empty attributes are left out; without attributes only the SKU is shown. The selection shows as tags, and the summary reads "{count} of {total} variants".
3. **Given** "Only the following variants" with no SKU picked yet, **Then** the message "Pick at least one variant, or choose all variants." is shown and saving is disabled.
4. **Given** the user selects every variant of a product, **When** saving, **Then** this is stored as no restriction, so a variant added to the product later is included automatically.
5. **Given** the user switches back to "All variants", **Then** the SKU selection is cleared.
6. **Given** the saved restriction names SKUs, **When** the panel opens, **Then** only those SKUs that belong to the component are used; SKUs of other products in the list are ignored for that component.

---

### User Story 3 - Price the bundle per country against the component sum (Priority: P1)

On the variant prices page of a bundle, a merchandiser sees one row per country-price of the bundle, the sum of the component prices for that country and currency, and enters a new price per country. Three modes exist: a **new price**, a **new price as a percentage below the sum**, and a **rebate on the sum** (a Product Discount).

**Why this priority**: The saving against the single prices is the point of a bundle.

**Independent Test**: In a bundle with two components, both priced in DE/EUR, enter a price below the sum for DE, save; the bundle's DE list price changes and nothing else on that price (key, validity, custom fields) does.

**Acceptance Scenarios**:

1. **Given** a bundle with components, **When** the prices page opens, **Then** one row per list price of the bundle's master variant that has a country and is valid now without customer group or channel is shown, sorted by country, with: country and currency, sum of the components, current price, current rebate, an input and a result preview.
2. **Given** a row, **Then** the sum is the total of the components' list prices for that country and currency (same rules: valid now, no customer group, no channel); if any component has no such price the row reads "A component has no price here" and its input is disabled.
3. **Given** a component restricted to variants, **Then** the price of its first selected variant counts; an unrestricted component uses its first variant.
4. **Given** mode **New price**, **When** the user enters an amount in the currency's units (comma or dot as decimal separator), **Then** the result shows the price and the saving in percent against the sum, for example "€19.90 (−12.3 %)".
5. **Given** mode **New price, % below sum**, **When** the user enters a percentage, **Then** the new list price is the sum reduced by that percentage, rounded to the minor unit, and the preview shows it.
6. **Given** mode **Rebate on the sum**, **When** the user enters a percentage, **Then** the list price becomes the sum and a Product Discount carries the rebate (see FR-034).
7. **Given** an entry that is not a number, a price of zero or less, a price equal to or above the sum, or a percentage of 0 or less or 100 or more, **Then** the row shows the matching error ("Enter a number", "Price must be above 0", "Must be below the sum", "Percentage between 0 and 100") and saving is disabled.
8. **Given** mode "Rebate" and another active Product Discount already names the bundle's SKU for this country (or any country), **Then** the row shows "Another discount already applies" with that discount's key, and saving is disabled.
9. **Given** at least one valid entry and no invalid one, **When** the user presses "Save", **Then** only the changed list prices are updated; "Save and publish" publishes the product in the same update. Rows without input are not touched. Afterwards the inputs are cleared and the page reloads the data.
10. **Given** the user switches the mode, **Then** all inputs are cleared.
11. **Given** the bundle has no components, **Then** the page says "Assign the components first (Bundle components on the product page)."; given it has no list price with a country, "This bundle has no list prices with a country."; given it is not a bundle or cannot be loaded, the same messages as in story 1.

---

### User Story 4 - See and reuse the rebate of a bundle (Priority: P2)

The prices page shows, per country, whether a rebate applies and where it comes from, so that a merchandiser does not stack discounts by accident.

**Why this priority**: A second discount on top of the bundle price silently undercuts the intended saving.

**Independent Test**: Save a rebate for DE; reload the prices page; the DE row shows "<p> % (this view)". Save a new price in mode "New price" for DE; the rebate is switched off.

**Acceptance Scenarios**:

1. **Given** an active Product Discount created by this view for the bundle's SKU and country, **Then** the rebate column shows "{percent} % (this view)".
2. **Given** another active Product Discount naming the SKU for the country (or without a country), **Then** the column shows "{percent} % ({key})" (its key, or its id without a key).
3. **Given** a rebate of this view already exists, **When** the user saves a new percentage in mode "Rebate", **Then** the existing discount is changed; no second discount is created. If the percentage is unchanged, it is not written.
4. **Given** a rebate of this view exists, **When** the user saves a price in mode "New price" or "New price, % below sum" for that country, **Then** the rebate is switched off (kept, inactive) so the new price is not discounted a second time.
5. **Given** a rebate of this view that was switched off earlier, **When** the user saves a percentage in mode "Rebate on the sum", **Then** that same discount is switched on again (with the new value if it differs); no second discount with the same key is created.

---

### Edge Cases

- A **bundle cannot contain itself** nor **another bundle**; a product cannot be listed twice. These are shown as messages next to the list and disable saving.
- A component product that no longer exists is dropped when the panel opens; it disappears from the stored attributes with the next save.
- The panel shows the **staged** state of the product (what the merchant is editing), not the published one; saves write staged changes.
- Changing the components does not change prices; changing prices does not change the components. Neither view warns that the other is out of date, except "Assign the components first" when none exist.
- Prices of the bundle itself that have a customer group, a channel, a validity not covering now, or no country are neither shown nor changed.
- A price whose update would leave it unchanged is not sent; if nothing changes at all (and no publish is requested), no call is made.
- A concurrent edit of the product by someone else makes the update fail on the version check; the user reloads and repeats (the view does not retry).
- The view runs inside the Merchant Center frame: loading shows a spinner, and an unexpected error falls back to the load-failed text.

## Requirements *(mandatory)*

### Functional Requirements

#### Custom View shell and configuration

- **FR-001**: The feature MUST be a Merchant Center **Custom View** (type `CustomPanel`, size `LARGE`) named "Bundles" with the locators `products.product_details.general` and `products.product_variant_details.prices`, and MUST NOT add a menu entry.
- **FR-002**: One bundle of code MUST serve both locators. It MUST choose the screen from the host URL: a path containing `/variants/<n>/prices` shows the prices screen, every other path the components screen. The product id MUST be read from the host URL (`…/products/<id>[/…]`); without one the load-failed state is shown.
- **FR-003**: The view MUST declare the OAuth scopes `view_products` (View) and `manage_products` (Manage), and no others.
- **FR-004**: The view MUST be built with the Nimbus design system (`@commercetools/nimbus`) and MUST NOT use the legacy UI kit.
- **FR-005**: All data access MUST go through the Merchant Center GraphQL proxy (`ctp` target). Reads that feed a write MUST bypass the cache.
- **FR-006**: The attributes shown next to a variant's SKU MUST be configurable at build time with `VARIANT_ATTRIBUTES` (comma-separated, display order, default `size`), passed through `custom-view-config.mjs` as `additionalEnv.variantAttributes`. `src/config.ts` MUST be the only place that interprets it; blanks are dropped and an empty result falls back to the default.
- **FR-009**: Which product types are bundles and in which product attributes a bundle is stored MUST be configurable at build time through `.env` (defaults, tracked) and `.env.local` (per project): `BUNDLE_PRODUCT_TYPES` (comma-separated product type keys, default `bundle`) and `BUNDLE_ATTRIBUTE_PRODUCTS` and `BUNDLE_ATTRIBUTE_SKUS` (attribute names, defaults as in the data model). They reach the app through `additionalEnv` in `custom-view-config.mjs`; `src/config.ts` is the only place that interprets them. The view MUST act only on products of the configured types, MUST refuse components of any configured bundle type (`nested-bundle`), and MUST read and write the configured attribute names. A blank value falls back to the default. The same variables MUST be offered in `connect.yaml`.
- **FR-007**: Production registration MUST come from `CUSTOM_VIEW_ID` and `APPLICATION_URL`; `CLOUD_IDENTIFIER` selects the region (default `gcp-eu`). The view MUST be deployable through `connect.yaml` (application `mc-bundles-view`, type `merchant-center-custom-view`) and MUST be built, linted, type-checked and tested by its own CI job.
- **FR-008**: Every piece of the view's own UI text MUST exist in English and German (English as the reference, defined as `defaultMessage`s in `messages.ts` next to the component; German in `src/i18n/data/de.json`), chosen by the Merchant Center user's language. Product content (names) MUST be read in the data locale, falling back to `de`, then `en`.

#### Components screen

- **FR-010**: The screen MUST read the bundle's `bundleProducts` (set of product references) and `bundleSkus` (set of text) from the staged master variant, load the referenced products (staged), and show them in the stored order.
- **FR-011**: Search MUST use the Product Search API over name, slug and search keywords (data language), key, id and variant SKU, as the Looks app does (`search-query.ts`), 20 hits per search.
- **FR-012**: Validation MUST refuse, with a message each: fewer than two components (`too-few`), a product twice (`duplicate`), the bundle itself (`self`), a component of product type `bundle` (`nested-bundle`), a selected SKU that does not belong to its component (`unknown-sku`). A component restricted to variants with none picked MUST also block saving. Messages appear once something was changed.
- **FR-013**: A selection that contains every variant of a component MUST be stored as no restriction.
- **FR-014**: "Save" and "Save and publish" MUST be enabled only when there are unsaved changes, no validation problem, no incomplete variant choice and no save in progress.
- **FR-015**: A save MUST be one product update carrying the current product version, with `setAttributeInAllVariants` (staged) for each attribute in the data model, plus `publish` (scope `All`) for "Save and publish". After it, the screen MUST reload the product.
- **FR-016**: A save MUST write only `bundleProducts` and `bundleSkus`; it MUST NOT write any derived copy of the components (count, keys, JSON).

#### Prices screen

- **FR-020**: The rows MUST come from the master variant's list prices that have a country and are valid now without customer group or channel. The bundle's SKU is the master variant's SKU.
- **FR-021**: The sum of a cell MUST be the total of the components' list prices in that country and currency (same validity rules); it is undefined if any component lacks one, and such a row MUST NOT accept input.
- **FR-022**: Modes: `amount` (the input is the new price in major units), `percent` (new list price = sum × (1 − p/100), rounded to the minor unit) and `discount` (list price = sum, final price = sum × (1 − p/100), carried by a Product Discount).
- **FR-023**: Validation per touched row: the input is a finite number; for `percent` and `discount` it is greater than 0 and less than 100; the resulting final price is greater than 0 and less than the sum. In mode `discount` an active foreign Product Discount naming the SKU for the country (or any country) is a conflict.
- **FR-024**: The result column MUST show the final price and the saving in percent (one decimal) for a valid row, or the row's error.
- **FR-025**: Saving MUST be enabled only with at least one valid entry, no invalid entry and no save in progress.
- **FR-026**: A list price MUST be changed with `changePrice` (staged) that replaces only the amount; key, country, customer group, channel, validity and custom fields of the price MUST be preserved. A list price that already has the target amount MUST NOT be sent.
- **FR-027**: In mode `discount` the view MUST manage one Product Discount per SKU and country with key `bundle-<sku>-<country>`, predicate `country = "<country>" and sku in ("<sku>")`, relative value in permyriad (`round(p × 100)`), `isActive: true`, name and description `Bundle <sku> <country>` (English), and a `sortOrder` in the next free slot below 0.5 after the existing ones (steps of 0.0001, never ending in a zero). An existing discount of the view, active or switched off earlier, MUST be updated rather than created again: `changeValue` only when the value differs, `changeIsActive true` only when it was switched off; if neither applies it MUST NOT be touched.
- **FR-028**: In mode `amount` or `percent`, an active discount of the view for that SKU and country MUST be set inactive (`changeIsActive`), never deleted.
- **FR-029**: Order of writes: the product update (prices, plus `publish` for "Save and publish") first, then the Product Discount changes one after another using the versions loaded with the screen; afterwards both the bundle and the discounts MUST be reloaded and the inputs cleared. If the product update fails, no discount is written.
- **FR-030**: Foreign discounts MUST NOT be changed by the view.

#### Common

- **FR-040**: While loading, a spinner is shown; a failed load shows the load-failed text; a product of another type shows the not-a-bundle text.
- **FR-041**: Every action that writes MUST send the current version of the resource it changes. The view MUST NOT retry silently or overwrite on a version conflict.

### Key Entities *(include if feature involves data)*

- **Bundle product**: product of type `bundle`; its master variant carries the component attributes and the bundle's own list prices.
- **Component**: a product referenced from the bundle, optionally restricted to a subset of its SKUs.
- **Price cell**: a country and currency of one list price of the bundle (for example `DE · EUR`).
- **Bundle rebate**: a Product Discount created by this view, one per SKU and country; see [data-model.md](./data-model.md).

Full field-level description: [data-model.md](./data-model.md).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A merchandiser can assign two components to an empty bundle and save in under two minutes without editing a raw attribute.
- **SC-002**: A saved bundle never contains fewer than two components, a duplicate, itself, or another bundle (the view refuses; verified by unit specs of `validate`).
- **SC-003**: Prices saved through the view never alter a price's key, scope, validity or custom fields (verified by a unit spec of `changePriceAction`).
- **SC-004**: A bundle price at or above the sum of its components cannot be saved through the view, in any mode.
- **SC-005**: The view works on both locators from one build, in English and German, with no untranslated text.
- **SC-006**: `npm run build`, `lint`, `typecheck` and `test` in `mc-bundles-view/` pass in CI on every pull request.

## Known Gaps (deviations from the project rules)

The Looks constitution (`.specify/memory/constitution.md`) is written for the Looks app. These points showed where the integrated view differed; each now says whether it is closed (and by which task in [tasks.md](./tasks.md)) or still open for a decision.

1. **View/Manage**: **closed** (T006, T018, T029). `useCanManage` (the Custom View host's Manage permission, the one the shell checks for View) disables every control that writes, on both screens, and says why; nothing is hidden.
2. **Notifications**: **closed** (T007 to T009, T017, T028). Success and failure go through the Merchant Center notification channel; a failure names the operation and says what to do (reload on a version conflict).
3. **Minimal updates**: **closed** (T016, T017). Only attributes whose value changed are written; nothing changed means no call.
4. **Hard-coded values**: **closed** (T036). Product types and attribute names are configurable (FR-009) and their defaults live only in `src/config.ts` (guarded by `config.spec.ts`). The development placeholders (`my-project`, `product-id`) remain in `custom-view-config.mjs` on purpose.
5. **Discount writes are not atomic** (open): after the product update, a failing discount write leaves prices changed and the rebate not. The view now says so (T028) and reloads the real state, but offers no retry; a retry is a product decision.
6. **Price of a restricted component** (open): only the first selected variant's price counts toward the sum; components whose variants differ in price are not summed per variant. Needs a product decision.
7. **Tests**: **closed** (T002 to T004, T011 to T015, T020 to T027, T031 to T034). Both screens, the hooks' write paths and the domain edge cases are covered by specs (`msw`, `FakeShop`).
8. **Docs**: **closed** (T038). `CLAUDE.md` describes the view; `.specify/feature.json` points to `002-bundles-view` while this feature is worked on and must be pointed back when another feature is.
9. **Lint**: **closed**. `.prettierrc` aligned with `mc-looks-app`; `npm run lint` reports no errors (three `no-template-curly-in-string` warnings in tooling files remain).
10. **Schema snapshot** (open): `schemas/ctp.json` predates Product Search; the search operation does not validate against it (the other nine do). The query is the one Looks uses against the live API.

## Assumptions

- The catalog has a product type with the key `bundle` whose master variant has the attributes `bundleProducts` and `bundleSkus` (types in the data model; names configurable, see FR-009). Creating that product type is out of scope.
- Bundle products are priced with list prices per country on the master variant; a price without a country is not handled by this view.
- Each component counts once (`quantity: 1`).
- Registration of the Custom View in the Merchant Center and installing it in projects are done as for the other custom applications ([`docs/SETUP.md`](../../docs/SETUP.md)); this spec does not cover them.
- The Product Search index is current enough for merchandisers to find the products they add.
