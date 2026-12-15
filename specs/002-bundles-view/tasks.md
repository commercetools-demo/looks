---

description: "Task list for the Bundles Merchant Center Custom View"
---

# Tasks: Bundles (Merchant Center Custom View for bundle products)

**Input**: Design documents from `/specs/002-bundles-view/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Scope**: The view is already built (see plan.md). These tasks close the spec's Known Gaps (plan.md "Proposed work", W1 to W8) and give each user story automated proof. Gaps 5 and 6 (partial-failure retry, per-variant sums) need a product decision first and are not tasked.

**Already done (not tasked)**: W5 lint is green (`.prettierrc` aligned with `mc-looks-app`, 0 errors); W4 in part (product types and attribute names configurable through `.env`, FR-009); the derived attributes were removed (FR-016).

**Tests**: Included. The spec's success criteria SC-002 to SC-004 and the plan's W6 call for automated proof, so each story ships specs next to the code: plain unit specs for `src/domain/`, `msw`-based component specs for the screens (`onUnhandledRequest: 'error'`), as in `mc-looks-app`.

**Organization**: Grouped by user story. Paths are relative to the repository root; the view lives in `mc-bundles-view/` (its own npm project; run all `npm` commands from inside it).

## Format: `[ID] [P?] [Story] [SKILL: name] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4, only in story phases
- **[SKILL: …]**: load that skill before starting the task (resolved in plan.md "Platform Skills Resolution"): `commercetools-connect`, `commercetools-platform`, `commercetools-commerce-patterns`
- Every task names its file(s)

## Path Conventions

- View code: `mc-bundles-view/src/…` (`components/`, `hooks/`, `domain/`, `i18n/`), config in `mc-bundles-view/`
- Reference for the test setup: `mc-looks-app/src/test-utils/`

---

## Phase 1: Setup

**Purpose**: A baseline and the test harness every later task relies on.

- [x] T001 In `mc-bundles-view/`, run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and record any failure in the pull request description; all four must be green before the following tasks start (build needs `CLOUD_IDENTIFIER`, `CUSTOM_VIEW_ID` and `APPLICATION_URL` as in the CI job `bundles_view_build_lint_and_test`) **Result:** all four green at the start (typecheck, lint, 25 tests, build); build rerun after the last change.
- [x] T002 [P] Add `mc-bundles-view/src/test-utils/render-ui.tsx`: a `renderBundles(ui, { hostUrl, dataLocale, permissions })` helper that wraps a component in the Merchant Center test providers (custom view context with `hostUrl`, `dataLocale` and the user's permissions, intl with the English messages, Nimbus provider) and an Apollo client the `msw` server answers; mirror `mc-looks-app/src/test-utils/render-ui.tsx` **Result:** `renderCustomView` of the shell blocks on route permissions, so `render-ui.tsx` uses `renderApp` with `CustomViewContextProvider` and `disableRoutePermissionCheck`.
- [x] T003 [P] Add `mc-bundles-view/src/test-utils/fixtures.ts` and `mc-bundles-view/src/test-utils/handlers.ts`: a bundle product (type `bundle`, empty and with two components), three component products (one with three variants), plain list prices for `DE/EUR` and `AT/EUR`, a foreign active Product Discount, and `msw` GraphQL handlers by operation name for all operations in [contracts/operations.graphql](./contracts/operations.graphql), recording the variables of every write (`updateProduct`, `createProductDiscount`, `updateProductDiscount`)
- [x] T004 Add `mc-bundles-view/src/test-utils/index.tsx` exporting the helpers, the `msw` server (`setupServer`, `onUnhandledRequest: 'error'`) with `beforeAll/afterEach/afterAll` wiring in `mc-bundles-view/jest.setup.nimbus.js` or a new `jest.setup.msw.js` registered in `mc-bundles-view/jest.test.config.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The three cross-cutting pieces every story needs: the permission check, the notification and error channel, and proof that the German catalog stays complete.

**⚠️ CRITICAL**: No user story task starts before T005 to T010 are done.

- [x] T005 [SKILL: commercetools-connect] Look up in the Custom View documentation how a Custom View learns whether the signed-in user has the Manage permission (custom view context, or `useIsAuthorized` with `manage_products`), and write the finding with the chosen call into `specs/002-bundles-view/research.md` as R10 (Decision, Rationale, Alternatives)
- [x] T006 [SKILL: commercetools-connect] Add `mc-bundles-view/src/hooks/use-can-manage.ts` exporting `useCanManage(): boolean` using the call chosen in T005; View is implied by the view rendering at all (FR-003, constitution III)
- [x] T007 [P] Add `mc-bundles-view/src/domain/errors.ts` with `toReadableError(operation, error)`: maps GraphQL/network errors (including a version conflict, `ConcurrentModification`) to a short human-readable text naming the failed operation, never the raw error object (constitution VII, FR-041); unit spec `mc-bundles-view/src/domain/errors.spec.ts`
- [x] T008 Add `mc-bundles-view/src/hooks/use-notify.ts` exporting `useNotify()` with `success(message)` and `error(operation, error)` over the Merchant Center notification channel (`useShowNotification` from `@commercetools-frontend/actions-global`, domain `side` for success, `page` for error), using `toReadableError` from T007
- [x] T009 [P] Add the shared messages to `mc-bundles-view/src/components/common/messages.ts` (saved, saved and published, save failed {operation}, version conflict "reload and try again", no permission "You need the Manage permission to change this") with unique ids prefixed `BundleCommon.`; add the German texts to `mc-bundles-view/src/i18n/data/de.json` and the English to `en.json` and `core.json`
- [x] T010 [P] Add `mc-bundles-view/src/i18n/catalogs.spec.ts`: `en.json` and `de.json` have the exact same key set and the same `{placeholder}` tokens per key (constitution IV, plan W7); run it and fix any drift it finds in `de.json`

**Checkpoint**: `useCanManage`, `useNotify` and the parity spec exist; stories can start.

---

## Phase 3: User Story 1 - Assign the components of a bundle (Priority: P1) 🎯 MVP

**Goal**: The components screen is read-only without Manage, tells the user what happened on save, and writes only what changed.

**Independent Test**: Open an empty bundle with Manage, add two products, save: one `updateProduct` with exactly the changed attribute actions, a success notification, the reloaded state. Open it as a View-only user: search results and the list render, every control that changes something is disabled with an explanation. Change nothing: no call.

### Tests for User Story 1

- [x] T011 [P] [US1] Add `mc-bundles-view/src/components/bundle-view/bundle-view.spec.tsx` (uses `renderBundles` and the `msw` handlers): empty bundle shows the hint and the first browse; searching after the pause shows tiles; "Add" turns into "In bundle"; fewer than two components shows `too-few` and disables both save buttons; adding itself, another bundle and a duplicate shows the matching messages (spec US1.2 to US1.5, FR-012)
- [x] T012 [P] [US1] In the same spec file: the not-a-bundle text for another product type and the load-failed text for a failing `FetchBundle` (spec US1.8, US1.9); a custom `BUNDLE_PRODUCT_TYPES` (two types) is honored (FR-009)
- [x] T013 [P] [US1] In the same spec file: "Save" sends one `updateProduct` with the current product version, `staged: true` and no `publish`; "Save and publish" appends `publish { scope: All }`; after success the success notification is shown and the list is reloaded without unsaved changes (spec US1.6, US1.7, FR-015)
- [x] T014 [P] [US1] In the same spec file: a View-only user (permissions without Manage) sees every control that adds, removes, restricts or saves disabled, none hidden, and the no-permission text (FR-003)
- [x] T015 [P] [US1] Add unit specs to `mc-bundles-view/src/domain/bundle.spec.ts` for `changedAttributeActions` from T016: no actions when the saved and the edited values are equal; only the changed attribute when only `bundleSkus` differs; both when both differ

### Implementation for User Story 1

- [x] T016 [US1] [SKILL: commercetools-platform] In `mc-bundles-view/src/domain/bundle.ts` add `changedAttributeActions(saved: BundleAttributeValues, next: BundleAttributeValues, names)` returning `setAttributeInAllVariants` actions only for attributes whose value differs (deep comparison of references and SKU lists in order); keep `toUpdateActions` for the full set (plan W3, constitution V)
- [x] T017 [US1] In `mc-bundles-view/src/hooks/use-bundle/index.ts` keep the saved values from the load (`toAttributeValues` of the loaded components), use `changedAttributeActions` in `save`, make no `updateProduct` call when there are no actions and the user did not ask to publish, and report success and failure through `useNotify` (T008), naming the operation; on a version conflict show the reload hint and do not retry
- [x] T018 [US1] In `mc-bundles-view/src/components/bundle-view/bundle-view.tsx` and `component-row.tsx` use `useCanManage` (T006): disable both save buttons, the "Add" buttons of `product-result-card.tsx`, the remove button, the variant mode select and the SKU combo box without Manage, and show the no-permission text; add the new messages to `messages.ts` with German in `de.json`
- [x] T019 [US1] Run `npm test -- src/components/bundle-view src/domain` and `npm run lint`; fix findings; update `specs/002-bundles-view/quickstart.md` scenario 15 from "today: buttons still enabled" to the expected disabled behavior

**Checkpoint**: Known Gaps 1 to 3 closed for the components screen; US1 verified by specs.

---

## Phase 4: User Story 2 - Restrict a component to chosen variants (Priority: P1)

**Goal**: The variant restriction is proven by specs and follows the same permission rule.

**Independent Test**: Add a product with three variants, choose "Only the following variants", pick one SKU, save: `bundleSkus` holds that SKU. Pick all three: `bundleSkus` is not written for that component.

- [x] T020 [P] [US2] Add `mc-bundles-view/src/components/bundle-view/component-row.spec.tsx`: a component with one variant offers no choice; with several, "All variants" and "Only the following variants:" appear; the options read `<attributes> · <SKU>` using the configured `VARIANT_ATTRIBUTES` and fall back to the SKU; the summary reads "{count} of {total} variants" (spec US2.1, US2.2)
- [x] T021 [P] [US2] Extend `mc-bundles-view/src/components/bundle-view/bundle-view.spec.tsx`: "Only the following" with no SKU picked shows the message and disables saving; picking every variant saves no restriction; switching back to "All variants" clears the selection; saved SKUs that do not belong to a component are ignored (spec US2.3 to US2.6, FR-013)
- [x] T022 [US2] Fix whatever T020 and T021 expose in `mc-bundles-view/src/components/bundle-view/component-row.tsx` or `mc-bundles-view/src/hooks/use-bundle/index.ts`; if nothing fails, record that in the pull request description and make no change **Result:** the specs found that the "{count} of {total} variants" summary was defined but never shown; `component-row.tsx` now shows it.

**Checkpoint**: US1 and US2 together deliver the full components screen.

---

## Phase 5: User Story 3 - Price the bundle per country against the component sum (Priority: P1)

**Goal**: The prices screen is read-only without Manage, reports every outcome, and is proven by specs for sums, modes, validation and the exact `changePrice` payload.

**Independent Test**: With two components priced in `DE/EUR`, enter a price below the sum for DE and save: one `updateProduct` with one `changePrice` that keeps key, validity and custom fields, a success notification, inputs cleared. As a View-only user the inputs and buttons are disabled.

### Tests for User Story 3

- [x] T023 [P] [US3] Add `mc-bundles-view/src/components/price-view/price-view.spec.tsx`: one row per plain bundle list price with a country, sorted by country; the sum equals the components' plain prices; a component without a price in that cell shows "A component has no price here" and disables the input; customer-group, channel, future and expired prices are not rows (spec US3.1 to US3.3, FR-020, FR-021)
- [x] T024 [P] [US3] In the same spec file: each mode previews the final price and saving; invalid entries (text, zero, at or above the sum, percent 0 and 100) show the matching error and disable saving; switching the mode clears the inputs; comma and dot decimals both parse (spec US3.4 to US3.7, US3.10, FR-022 to FR-024)
- [x] T025 [P] [US3] In the same spec file: saving sends a single `updateProduct` with only the changed `changePrice` actions, a price already at the target is not sent, `publish` is appended for "Save and publish", and rows without input are untouched (spec US3.9, FR-026)
- [x] T026 [P] [US3] In the same spec file: View-only user sees inputs, mode buttons and both save buttons disabled with the no-permission text (FR-003); not-a-bundle, no components and no prices states show their messages (spec US3.11)
- [x] T027 [P] [US3] Add to `mc-bundles-view/src/domain/pricing.spec.ts` the remaining edge cases of `targetPrice`, `validateTarget` and `savingPercent` (rounding at the minor unit, 0.1 % and 99.9 %, a zero-fraction-digit currency); `changePriceAction` with no custom fields and with a null custom field value

### Implementation for User Story 3

- [x] T028 [US3] [SKILL: commercetools-platform] In `mc-bundles-view/src/hooks/use-pricing/index.ts` report success and failure of `save` through `useNotify` (T008), naming the operation; when the product update succeeded but a later discount write failed, show an error that says the prices were saved and the rebate was not, then reload both queries as today; make no call when `actions` and `discountOps` are both empty
- [x] T029 [US3] In `mc-bundles-view/src/components/price-view/price-view.tsx` use `useCanManage` (T006) to disable the mode buttons, all `TextInput`s and both save buttons, and show the no-permission text; add messages with German texts
- [x] T030 [US3] Run `npm test -- src/components/price-view src/domain` and `npm run lint`; fix findings

**Checkpoint**: Known Gaps 1 and 2 closed for the prices screen; US3 verified by specs.

---

## Phase 6: User Story 4 - See and reuse the rebate of a bundle (Priority: P2)

**Goal**: The Product Discount handling is proven: one discount per SKU and country, updated rather than duplicated, switched off when a price mode replaces it, and conflicts block saving.

**Independent Test**: Save a 10 % rebate for DE: a `createProductDiscount` with key `bundle-<sku>-DE` and the predicate from FR-027. Save 12 %: an `updateProductDiscount` with `changeValue`, no second create. Save a price in mode "New price": `changeIsActive false` on that discount.

- [x] T031 [P] [US4] [SKILL: commercetools-commerce-patterns] Extend `mc-bundles-view/src/components/price-view/price-view.spec.tsx`: mode "Rebate" creates the discount with key, predicate, relative permyriad (`round(p × 100)`), `isActive: true`, name and description, and `sortOrder` in the next free slot below 0.5; the list price becomes the sum (spec US3.6, FR-027)
- [x] T032 [P] [US4] [SKILL: commercetools-commerce-patterns] In the same spec file: the rebate column shows "{percent} % (this view)" for an own discount and "{percent} % ({key})" for a foreign one; mode "Rebate" with an active foreign discount naming the SKU shows "Another discount already applies (key)" and disables saving; an inactive foreign discount does not conflict (spec US4.1, US4.2, US3.8, FR-023)
- [x] T033 [P] [US4] [SKILL: commercetools-commerce-patterns] In the same spec file: saving a different percentage updates the own discount with `changeValue` and its loaded version; an unchanged percentage writes nothing; saving mode "New price" or "New price, % below sum" sets the own discount inactive; foreign discounts are never written (spec US4.3, US4.4, FR-028, FR-030)
- [x] T034 [P] [US4] In the same spec file: when `updateProduct` fails, no discount is written (FR-029); when a discount write fails after the product update, the partial-failure error from T028 is shown
- [x] T035 [US4] Fix whatever T031 to T034 expose in `mc-bundles-view/src/hooks/use-pricing/index.ts` or `mc-bundles-view/src/domain/pricing.ts`; if nothing fails, record that in the pull request description and make no change **Result:** the specs found that a rebate switched off earlier made the next "Rebate" save create a second discount with the same key; `use-pricing/index.ts` now finds its own discount by key, active or not, and switches it on again (spec US4.5).

**Checkpoint**: All four stories verified by specs.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T036 [P] [SKILL: commercetools-connect] Move the remaining default literals (`bundle`, the two attribute names, `my-project`, `HOST_URI_PATH`) so that `mc-bundles-view/src/config.ts` and `mc-bundles-view/custom-view-config.mjs` are the only places that name them; add to `mc-bundles-view/src/config.spec.ts` a guard (as `mc-looks-app/src/config.spec.ts`) that no other source file contains the literal product type key or reads `process.env` (plan W4, Known Gap 4)
- [x] T037 [P] Add `mc-bundles-view/.env.example` documenting every variable (`CLOUD_IDENTIFIER`, `CUSTOM_VIEW_ID`, `APPLICATION_URL`, `INITIAL_PROJECT_KEY`, `HOST_URI_PATH`, `BUNDLE_PRODUCT_TYPES`, `BUNDLE_ATTRIBUTE_PRODUCTS`, `BUNDLE_ATTRIBUTE_SKUS`, `VARIANT_ATTRIBUTES`) with one line each, and link it from `mc-bundles-view/README.md`
- [x] T038 [P] Update `CLAUDE.md`: add the `mc-bundles-view/` project to "Layout" and "Commands" (its own npm project, scripts, `HOST_URI_PATH` for local development), the two-screen architecture in one paragraph, and the Bundles constitution deviations that remain; decide in the same change where `.specify/feature.json` should point after this feature (plan W8)
- [x] T039 [P] Update `.github/workflows/ci.yml` only if T002 to T004 changed the test command (for example a new setup file); otherwise make no change **Result:** no change needed; the CI job runs `npm run test` as before.
- [x] T040 Update the Known Gaps list in `specs/002-bundles-view/spec.md` and the Constitution Check table in `specs/002-bundles-view/plan.md`: mark gaps 1, 2, 3, 4, 7 and 8 closed with the task ids, leave 5 and 6 open; tick `tasks.md`
- [ ] T041 Run the whole of [quickstart.md](./quickstart.md) once against a sandbox project (automated checks plus the 16 manual scenarios) and record deviations in the pull request description **Result:** not run: it needs a sandbox project with a bundle product type and a Merchant Center login. Scenarios 1 to 16 are covered by specs except the real-project checks (registration, German UI in the Merchant Center, publishing).

---

## Dependencies & Execution Order

- **Setup (Phase 1)**: T001 first; T002 and T003 in parallel; T004 after both.
- **Foundational (Phase 2)**: needs Phase 1 for tests only. T005 before T006; T007 before T008; T009 and T010 independent. Blocks all stories.
- **US1 (Phase 3)**: after Phase 2. T016 before T017; T017 and T018 touch different files and can overlap after T016 and T006/T008; tests T011 to T015 may be written first and fail first.
- **US2 (Phase 4)**: after T018 (same screen), otherwise independent of the other stories.
- **US3 (Phase 5)**: after Phase 2; independent of US1 and US2 (different screen and hook), so it can run in parallel with them.
- **US4 (Phase 6)**: after US3's T023 (shares the spec file and fixtures); implementation fixes in T035 after T028.
- **Polish (Phase 7)**: after the stories it documents; T036 to T039 in parallel, T040 and T041 last.

### Parallel Opportunities

- Phase 1: T002 and T003.
- Phase 2: T007, T009 and T010 together; T005 alongside them.
- Phase 3: T011 to T015 (all specs) together.
- Phase 5: T023 to T027 together; US3 as a whole beside US1 and US2.
- Phase 6: T031 to T034 together (same file: split by `describe` blocks, merge sequentially).
- Phase 7: T036 to T039 together.

### Parallel Example: User Story 1 specs

```text
Task: "T011 bundle-view.spec.tsx: empty bundle, search, add, validation messages"
Task: "T014 bundle-view.spec.tsx: View-only user sees every control disabled"
Task: "T015 bundle.spec.ts: changedAttributeActions"
```

---

## Implementation Strategy

### MVP first

1. Phase 1 and Phase 2 (harness, permission, notifications, catalog parity).
2. Phase 3 (US1): the components screen is the part a merchandiser uses first, and it carries the minimal-update fix (T016, T017).
3. **Stop and validate**: run quickstart scenarios 1 to 7 and 15.

### Incremental delivery

1. US1, then US2 (small), then US3 and US4 (prices and rebate); each phase ends with a green `npm run typecheck && npm run lint && npm test`.
2. Phase 7 last, so the docs describe the final state.

### Notes

- A task that changes a message updates `en.json`, `core.json` and `de.json` and keeps `catalogs.spec.ts` (T010) green.
- Writes keep sending the current `version` and never retry silently (FR-041).
- Commit after each task or logical group; the baseline commit is `ab2abaf` on `feature/bundles-view`.
