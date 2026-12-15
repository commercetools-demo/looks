# Data Model: Bundles

The view owns no database. It reads and writes **attributes and prices of a bundle product** and **Product Discounts**, and reads the components' prices. Field names are the platform's. Source: `mc-bundles-view/src/domain/bundle.ts`, `pricing.ts` and the GraphQL operations in `src/hooks/`.

## Bundle product (product type `bundle`)

Everything is on the **master variant**, in the **staged** projection. Attributes are written with `setAttributeInAllVariants` (`staged: true`).

| Attribute | Type | Written by | Rule |
|---|---|---|---|
| `bundleProducts` | set of product references `{ typeId: "product", id }` | view (source of truth) | at least 2, distinct, not the bundle itself, no bundle; order is display order |
| `bundleSkus` | set of text | view (source of truth) | optional SKU restriction; the concatenated SKUs of all restricted components; a component with none listed means all its variants; a selection of every variant is stored as none |

The attribute **names** above are the defaults; each is configurable (`BUNDLE_ATTRIBUTE_PRODUCTS`, `BUNDLE_ATTRIBUTE_SKUS`, see Configuration). These two are all the view stores: the component count and the quantity (always 1) are not stored, and the view never writes derived copies of the components.

Removed on purpose: `componentCount`, `componentsResolved`, `bundleContents` and `bundleComponents` are no longer written (they are derivable from `bundleProducts`). A catalog that still has them keeps the old values; the view neither updates nor clears them, so a reader that still uses them sees stale data.

## Bundle list prices

Rows of the prices screen are the master variant's `prices` with a `country`, valid now, without `customerGroup` and `channel`.

| Operation | Action | Notes |
|---|---|---|
| change a price | `changePrice` (`staged: true`) | replaces only `value.centAmount` (the money input is `currencyCode` and `centAmount`; the API rejects `fractionDigits`); `key`, `country`, `customerGroup`, `channel`, `validFrom`, `validUntil` and non-null custom fields are sent back unchanged; not sent when the amount is equal |
| publish | `publish { scope: All }` | only for "Save and publish", appended to the same update |

Per mode:

| Mode | New list price | Final price (what shoppers pay) | Product Discount |
|---|---|---|---|
| `amount` (input = price in major units × 10^fractionDigits) | input | input | own discount for SKU and country set inactive |
| `percent` (input p, 0 < p < 100) | round(sum × (1 − p/100)) | same | own discount set inactive |
| `discount` (input p, 0 < p < 100) | sum | round(sum × (1 − p/100)) | own discount created or updated |

A price is valid when `0 < final < sum`. `sum` is the total over the components of the plain list price in the row's country and currency; one missing component price makes the sum undefined (no input). The price of a component is that of its first selected variant, or of its first variant when unrestricted.

Saving in percent: `round((sum − final) / sum × 1000) / 10`.

## Bundle rebate (Product Discount, created by the view)

| Field | Value |
|---|---|
| `key` | `bundle-<sku>-<country>` (SKU of the bundle's master variant) |
| `name`, `description` | `Bundle <sku> <country>` (locale `en`) |
| `predicate` | `country = "<country>" and sku in ("<sku>")` |
| `value` | `relative { permyriad }`, permyriad = `round(p × 100)` |
| `isActive` | `true` on create; `false` when a price mode replaces the rebate; unchanged otherwise |
| `sortOrder` | next free slot below 0.5: highest existing `sortOrder` below 0.5 plus 0.0001, trailing zeros removed |

Updates send the discount's version as loaded with the screen (`changeValue`, `changeIsActive`). Discounts without this key are **foreign**: they are read (to show a rebate, and to detect a conflict) and never changed.

**Conflict** (mode `discount` only): an active foreign discount whose predicate lists the SKU (`sku in (...)`) and either has no `country = "XX"` clause or the same country.

## Read-only data

| Data | Operation | Used for |
|---|---|---|
| Bundle: id, version, product type key, staged name, master variant (SKU, attributes `bundleProducts` and `bundleSkus`, prices) | `product(id)` | both screens |
| Components: key, name, product type key, staged master image, all variants (SKU, configured attributes, prices) | `products(where: id in (...))` | components list, sums |
| Search hits: id, key, product type key, current name (accept-language `[dataLocale, de, en]`), master image, variants | `productsSearch` | product search |
| Product Discounts: id, version, key, predicate, sortOrder, isActive, relative permyriad | `productDiscounts(limit: 500)` | rebate column, conflicts, next sort order |

GraphQL operations live in `mc-bundles-view/src/hooks/use-bundle/` and `use-pricing/`; all run against the `ctp` target.

## Configuration

| Name | Time | Meaning |
|---|---|---|
| `BUNDLE_PRODUCT_TYPES` | build | product type keys that are bundles, comma-separated, default `bundle` |
| `BUNDLE_ATTRIBUTE_PRODUCTS`, `BUNDLE_ATTRIBUTE_SKUS` | build | names of the two attributes above, defaults `bundleProducts`, `bundleSkus` |
| `VARIANT_ATTRIBUTES` | build | attributes shown next to a SKU, comma-separated, default `size` |
| `CUSTOM_VIEW_ID` | build/deploy | id of the registered Custom View (production) |
| `APPLICATION_URL` | build/deploy | URL the view is served from (production) |
| `CLOUD_IDENTIFIER` | build/deploy | `gcp-eu` (default), `gcp-us`, `aws-eu`, `aws-us` |
| `HOST_URI_PATH` | development | page the view is mounted on locally, `/<project>/products/<id>[/variants/1/prices]` |
