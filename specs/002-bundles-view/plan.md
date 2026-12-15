# Implementation Plan: Bundles (Merchant Center Custom View for bundle products)

**Branch**: `002-bundles-view` (spec directory only; no git branch) | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-bundles-view/spec.md`

**Note**: Retrospective plan. The view already exists in `mc-bundles-view/`; this plan records the design as built, checks it against the constitution, and lists the work that would close the spec's Known Gaps.

## Summary

**Bundles** is one Merchant Center Custom View (`CustomPanel`, `LARGE`) with two locators on the product pages. On the product details page it assigns the component products of a `bundle` product (optionally restricted to variants) and writes them as staged attributes; on the variant prices page it prices the bundle per country against the sum of its components in three modes (new price, percent below sum, rebate as Product Discount). All data goes through the Merchant Center GraphQL proxy; the design is in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.9, React 19.2, Node 22 (`.nvmrc`)

**Primary Dependencies**: `@commercetools/nimbus` 3.9 + `nimbus-icons`, `@commercetools-frontend/*` 27.17 (`CustomViewShell`, `useCustomViewContext`, `useMcQuery`/`useMcMutation`, `mc-scripts`), `@apollo/client` 3.14 (via the shell), `react-intl` 7

**Storage**: none of its own. Project data: Products (attributes, prices, staged/published), Product Discounts (read, create, update), Product Search (read)

**Testing**: Jest 30 with `@commercetools-frontend/jest-preset-mc-app/typescript`, Nimbus polyfills (`jest.setup.nimbus.js`) and resolver patch (`jest.resolver.js`); `msw` 1.x installed; plain unit specs for `src/domain/`. Baseline: 5 suites, 25 tests pass

**Target Platform**: Merchant Center Custom View in evergreen browsers; Connect (`connect.yaml`, application `mc-bundles-view`, type `merchant-center-custom-view`) for production

**Project Type**: web, single-page Custom View, its own npm project (no workspaces)

**Performance Goals**: none stated; the view loads one product, its components (`limit: 100`), and up to 500 Product Discounts. A bundle with more than 100 components would be truncated by the component query, a case the spec does not cover

**Constraints**: scopes `view_products` and `manage_products` only; English and German for every text; Nimbus only; one configuration module (`src/config.ts`); `ENABLE_NEW_JSX_TRANSFORM` in `.env`

**Scale/Scope**: 2 screens, about 10 components, 2 hooks, 2 domain modules, 10 GraphQL operations

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design: unchanged.* The constitution is written for the Looks app (a custom application). Principles are applied to this view where they make sense; the result shows what is already met and what the planned work closes.

| # | Principle | Verdict | How the design stands |
|---|---|---|---|
| I | Nimbus-first UI | PASS | Nimbus components only, no UI kit. |
| II | MC platform constraints | PASS (adapted) | A Custom View, not an application (R1): uses `CustomViewShell`, `dataLocale`, the `ctp` GraphQL proxy. Notifications missing (see VII). |
| III | View/Manage (NON-NEGOTIABLE) | PASS | `useCanManage` disables every writing control on both screens, never hides one (T006, T018, T029). |
| IV | Localization | PASS | `defineMessages` per screen, `en.json` extracted, `de.json` by hand; `catalogs.spec.ts` checks key and placeholder parity (T010). |
| V | Optimistic concurrency, minimal updates | PASS | Versions are always sent, no silent retry; only changed attributes, prices and rebates are written, and nothing changed means no call (T016, T017, T028). |
| VI | Key rule | N/A | The view creates no keys from user input; the discount key is derived from SKU and country. |
| VII | Feedback and error handling | PASS | `useNotify` reports success and failure through the Merchant Center channel, naming the operation; raw errors are never shown (T007, T008). Loading and load-failed states exist on both screens. |
| VIII | List conventions | N/A | No lists in the constitution's sense (a search grid and a price table). |
| — | Data Layer Conventions | PARTIAL | Hooks per feature (`use-bundle`, `use-pricing`) with `.ctp.graphql` files; no `fragments/`, no `conversion.ts`. Kept as is: two small hooks, nothing is shared between operations. |
| — | Development Workflow | PASS | CI job `bundles_view_build_lint_and_test`; `npm run lint`, `typecheck`, `test` and `build` pass. |

**Complexity Tracking**: the gaps above are accepted as of the date of this plan and are not justified deviations; they are the proposed work below.

## Platform Skills Resolution (commercetools)

| Area / component | Skill | Why |
|---|---|---|
| Custom View: config, locators, scopes, registration, Connect hosting | `commercetools-connect`, `commercetools-custom-application` | `connect.yaml` for `merchant-center-custom-view`, `CUSTOM_VIEW_ID`/`APPLICATION_URL`, `CLOUD_IDENTIFIER` |
| GraphQL access, product attributes, staged updates and publish, Product Search, optimistic concurrency | `commercetools-platform` | foundational data-model and GraphQL patterns |
| Rebate semantics: Product Discount predicate, `sortOrder`, relative value, stacking | `commercetools-commerce-patterns` | discount behavior and limits |

Every implementation task generated from this plan MUST inherit its area's skill as a `[SKILL: <name>]` annotation. Checkout, Storefront, Integrations, Integration Layer and Catalog-migration skills do not apply.

## Project Structure

### Documentation (this feature)

```text
specs/002-bundles-view/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── operations.graphql        # the 10 GraphQL operations, copied from src/hooks
├── checklists/requirements.md
└── tasks.md                      # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
connect.yaml                      # deployAs: mc-bundles-view (merchant-center-custom-view)
.github/workflows/ci.yml          # job bundles_view_build_lint_and_test
mc-bundles-view/                  # folder name == connect.yaml `name`; own npm project
├── package.json  .nvmrc  .env (tracked build flags)  .gitignore (public, node_modules)
├── custom-view-config.mjs        # name, locators, scopes, additionalEnv.variantAttributes
├── jest.test.config.js  jest.setup.nimbus.js  jest.resolver.js  intl-formatter.js
├── schemas/ctp.json              # schema snapshot (predates Product Search)
├── src/
│   ├── index.tsx  routes.tsx     # routes.tsx picks the screen from the host URL
│   ├── config.ts                 # VARIANT_ATTRIBUTES (the configuration module)
│   ├── load-messages.ts  i18n/data/{core,en,de}.json
│   ├── domain/                   # pure, unit-tested
│   │   ├── bundle.ts             # model, validation, attribute values, update actions
│   │   ├── pricing.ts            # sums, target price, changePrice, discount helpers
│   │   └── search-query.ts       # Product Search query
│   ├── hooks/
│   │   ├── use-bundle/           # fetch bundle/products, search, update product
│   │   └── use-pricing/          # fetch bundle/components/discounts, create/update
│   └── components/
│       ├── entry-point/  common-page.tsx
│       ├── bundle-view/          # components screen, component row, result card, messages
│       └── price-view/           # prices screen, messages
```

**Structure Decision**: `connect.yaml` at the repository root and the view in a sibling folder named after `deployAs[].name`, as for Looks; Connect builds from inside `mc-bundles-view/`. Domain logic stays free of React and Apollo so the rules (validation, sums, price actions) are covered by fast unit specs. Code shared in spirit with Looks (search query, tile, variant attributes) is copied, not shared (R8).

## Proposed work (closing the Known Gaps)

Not started; each item is a decision (the spec says "to decide on"). Suggested order is by value over effort. `/speckit-tasks` turns the accepted ones into `tasks.md`.

| ID | Gap | Work | Effort |
|---|---|---|---|
| W5 | Lint red | Add a prettier config and format the tooling files, or exclude them from `eslint` and the format script; keeps CI green | S |
| W1 | View/Manage | Read the user's Manage permission, disable both save buttons and the price inputs and component controls without it; unit/component spec | S–M |
| W2 | Notifications | Success and error notifications via the MC channel, errors mapped to readable text naming the operation | M |
| W3 | Minimal updates | Compare the attribute values with the loaded ones; write only changed attributes; no call when nothing changed | S |
| W4 | Hard-coded values | **Done in part**: product types and attribute names are configurable (`.env`, FR-009). Open: the remaining default literals and the development placeholders | S |
| W6 | Component specs | `msw`-based specs for both screens and the hooks (save flow, mode switch, conflict, partial failure) | L |
| W7 | i18n parity | A spec that checks `en.json`/`de.json` key and placeholder parity | S |
| W8 | Docs | Mention the view in `CLAUDE.md` (layout, commands, `HOST_URI_PATH`); decide where `feature.json` points | S |
| — | Gaps 5, 6 | Partial-failure retry affordance, per-variant component sums: product decisions first, not planned | — |

## Phase outputs

- Phase 0: [research.md](./research.md) (decisions as built; open points in R9).
- Phase 1: [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md).
