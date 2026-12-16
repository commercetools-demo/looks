# CLAUDE.md

Guidance for Claude Code (claude.ai/code) in this repository.

## Layout

The repository root holds `connect.yaml`, `netlify.toml`, `.env.example`, `specs/` (spec-kit) and `docs/`. The application is the **`mc-looks-app/`** subdirectory, its own npm project (no workspaces): Connect builds from inside the folder named in `connect.yaml`. **Run every command below from inside `mc-looks-app/`.**

A second project, **`mc-bundles-view/`**, is the Bundles Merchant Center **Custom View** (spec: `specs/002-bundles-view/`). It is also its own npm project with the same scripts (`npm start`, `build`, `test`, `lint`, `format`, `typecheck`); run its commands from inside that folder. Details in "Bundles view" below. Everything else in this file is about the Looks app.

## Commands

```shell
npm install                 # postinstall generates the Nimbus theme types
npm start                   # mc-scripts dev server
npm run build               # production build
npm test                    # jest (jest.test.config.js)
npm test -- path/to/file.spec.tsx
npm run lint                # eslint, prettier rules included
npm run format              # prettier --write
npm run typecheck           # tsc --noEmit
npm run extract-intl        # extract the messages (English defaults) into src/i18n/data/en.json
npm run generate-types:ctp  # interactive browser login, then graphql-codegen; do not run headless
```

CI (`.github/workflows/ci.yml`) runs build, lint, typecheck and test on PRs into `main`.

## Architecture

- **Merchant Center custom application** on Nimbus (`@commercetools/nimbus`), React 19, deployed via Connect (production) or Netlify (development/preview) from the same bundle. Entry point path `looks`.
- **Data** goes through the Merchant Center GraphQL proxy (`ctp` target). `src/domain/look-api.ts` is the port the domain flows run against; `src/hooks/use-looks-connector/look-api.ts` implements it with the shell's Apollo client. Reads that feed a write bypass the cache so versions are fresh.
- **A look is three kinds of resources**: a Custom Object `look-<key>` (container `look`), one Discount Group `look-<key>` (name = look name, description = optional look description, `sortOrder` = the look's single rank, `isActive` = the switch) and one Cart Discount per country with set prices (main `look-<key>`, others `look-<key>-<COUNTRY>` or `-ALL`; `cartPredicate` `country = "XX"` or `country is not defined`; no own `sortOrder`; `discountGroup` reference). Details in `specs/001-looks-app/data-model.md` and `contracts/discount-shape.md`.
- **`src/domain/`** is pure logic with unit specs:
  - keys (`keys.ts`) and rank allocation (`sort-order.ts`: 0.7 to 0.7999 in steps of 0.0001, never ending in a zero, unique among all Cart Discounts and Discount Groups);
  - prices per price cell, currency and country, key `EUR/DE` or `EUR` (`prices.ts`: master-variant list prices valid now, never customer-group or channel prices) and the set-price table rows and percent helpers (`price-table.ts`);
  - validation (`validate.ts`), discount and group drafts and update actions (`look-actions.ts`: percentage cells give a relative discount, price cells an absolute one, one kind per country), the look's Discount Group (`look-group.ts`), rows and completeness (`look-rows.ts`), sorting and paging, past-look sales;
  - the write flows: `save-look.ts` (group inactive, country discounts inactive, Custom Object, optional activation: group first, country discounts, main last; resumable and idempotent per key) and `look-writes.ts` (switch: group first, then on: country then main, off: main then country; reprice; complete; delete: country discounts, main discount, group, Custom Object last).
- **Product search** (`src/hooks/use-looks-connector/search-query.ts`) uses `productsSearch` over name, description, slug, searchKeywords, key, product id and variant SKU.
- **Routes**: `/` list, `/new/:step?` creation (`/new`, `/new/pieces`, `/new/price`, `/new/review`; a step opened without entered data shows step 1), `/:lookKey` detail (header with status, switch and a trash icon button that opens a Nimbus `ConfirmationDialog`).
- **Configuration** (only `VARIANT_ATTRIBUTES`) is read only in `src/config.ts`; `config.spec.ts` guards that no other file reads `process.env` and that production code contains no currency code literal.
- **Rules from the constitution** (`.specify/memory/constitution.md`): View/Manage with controls disabled, never hidden; every UI string through react-intl in English and German (`messages.ts` next to the component holds the English default messages, `src/i18n/data/de.json` the German texts; run `npm run extract-intl` after changing a message and add the German text by hand); updates send the current version and make no call when nothing changed.
- **Components** are arrow functions typed with `FC`, props in a `type <Name>Props` above them: `const NewLookButton: FC<NewLookButtonProps> = ({ onPress }) => { ... };` (define a component before the one that uses it; default exports as `export default Name;` after the definition).

## Testing

- Jest preset `@commercetools-frontend/jest-preset-mc-app/typescript` plus Nimbus fixes: `jest.setup.nimbus.js` (browser API polyfills) and `jest.resolver.js` (Nimbus CJS packaging bug).
- Component specs use `renderLooks` with an in-memory `LookApi` (`src/test-utils/fake-look-api.ts`: versions, conflicts, `failNext` for failure injection). The GraphQL layer is covered by `msw` specs of `createLookApi`.
- Nimbus `Select` has no `isReadOnly`, and `isDisabled` on `Select.Root` inside a `FormField` is overridden by the field's state: put `isDisabled` on the `FormField` root and assert `disabled`.
- Nimbus injects a theme-bootstrapping `<script>` into the render container, so assert through `screen`, not `container.textContent`.

## Docs screenshots

`mc-looks-app/scripts/screenshots/` (its own npm project, Playwright, see its README) regenerates `docs/screenshots/*.png`. `npm run login` (headed, manual Merchant Center login, needs `npm start` running on port 3001) saves a gitignored `auth-state.json`; `npm run capture` then runs headless against the dev server and needs real looks in the project (`LOOK_KEY`, default `demo-look-01`) and `MC_PROJECT_KEY` set to the project key. It only navigates: the creation flow ends with "Abbrechen" and the delete dialog is never confirmed. Chromium runs with `--disable-features=ViewTransition,ViewTransitionOnNavigation`, otherwise every screenshot times out.

The Bundles view uses **Cypress** instead (`mc-bundles-view/cypress/`, see its README): `npm run cypress:screenshots` logs in with `cy.loginToMerchantCenterForCustomView` (`CYPRESS_LOGIN_USER`/`CYPRESS_LOGIN_PASSWORD` in `.env.local`, blank in `.env`) and writes `docs/screenshots/bundles-*.png`. It needs the dev server on the default port 3001 (the host page loads its scripts from there, whatever `HTTP_PORT` says), started once per locator because `HOST_URI_PATH` is fixed per server: `/<project>/products/<bundleId>` (components), then `.../variants/1/prices`; `npm run cypress:screenshots:components` / `:prices`. The login needs a non-SSO user. It never presses add or save. `cypress` stays on `^15` (16 removed `Cypress.env()`).

## Environment notes

- `mc-looks-app/.env` is tracked and holds only non-secret build flags: `ENABLE_NEW_JSX_TRANSFORM="true"` (without it `mc-scripts` compiles JSX with the classic runtime, the build still succeeds, and the browser fails with "React is not defined"; `src/build-flags.spec.ts` guards it), `FAST_REFRESH` and `ENTRY_POINT_URI_PATH`. Per-project values go into `mc-looks-app/.env.local` (copy of `.env.example`, gitignored, wins). CI sets the variables it needs in `.github/workflows/ci.yml`, Netlify and Connect in their settings.
- If npm fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` behind a TLS-inspecting proxy, run npm with `NODE_OPTIONS=--use-system-ca` (keeps verification on). The registry may refuse very recent releases; pin the offending package in `overrides`.
- `tsconfig` `typeRoots` includes `@types-extensions`; TypeScript loads every folder in a type root, so a stray empty folder there aborts `tsc`.

## Bundles view (`mc-bundles-view/`)

- **Custom View** (`CustomPanel`, `LARGE`), not an application: one build, two locators on the product pages (`products.product_details.general` = assign components, `products.product_variant_details.prices` = price the bundle per country). `src/routes.tsx` picks the screen from the host URL (`/variants/<n>/prices` = prices). It acts only on products whose product type is in `BUNDLE_PRODUCT_TYPES`.
- **Storage**: a bundle is two attributes on the master variant, `bundleProducts` (product references) and `bundleSkus` (optional SKU restriction), written staged with `setAttributeInAllVariants`; only attributes that changed are sent, and no call is made when nothing changed. Prices are changed with `changePrice` (only the amount); a rebate is one Product Discount per SKU and country (`bundle-<sku>-<country>`). Details in `specs/002-bundles-view/data-model.md`.
- **Configuration** is build time: defaults in the tracked `mc-bundles-view/.env`, per project in `.env.local`, listed in `.env.example`; `custom-view-config.mjs` passes them as `additionalEnv` and `src/config.ts` is the only place that interprets them and holds the defaults (`config.spec.ts` guards that no other file reads `process.env` or names them).
- **Local development**: `HOST_URI_PATH=/<project>/products/<id>[/variants/1/prices] HTTP_PORT=3100 npm start` (and `INITIAL_PROJECT_KEY`); the dev server needs the Merchant Center login like the Looks app.
- **Permissions and feedback**: `useCanManage` (the Custom View host's Manage key from `computeCustomViewPermissionsKeys()`, not `ManageProducts`) disables every writing control, never hides it; `useNotify` reports success and failures through the Merchant Center notification channel, naming the operation.
- **Tests**: component specs use `renderBundles` and an in-memory `FakeShop` answered by `msw` (`src/test-utils/`, `onUnhandledRequest: 'error'`); it applies writes and records their payloads. Nimbus' ComboBox logs "not wrapped in act" after `act` returns, so those specs use `ignoreActWarnings()`. Apollo 3.14 wants `context` on `useMcLazyQuery`'s execute call, not on the hook (the console error fails the test).
- **Rules from the constitution still open for the view**: see "Known Gaps" in `specs/002-bundles-view/spec.md`.

