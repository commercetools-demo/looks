# Screenshots with Cypress

Regenerates the Bundles view images in `docs/screenshots/` (`bundles-*.png`) against a real Merchant
Center login. `cy.loginToMerchantCenterForCustomView` (from `@commercetools-frontend/cypress`) logs in, so
there is no saved browser session to refresh by hand. The specs only navigate and type: no "Add" or save
button is pressed, so nothing in the project is created or changed.

## Prerequisites

- A bundle product (product type in `BUNDLE_PRODUCT_TYPES`) with components and list prices with a country.
- In `.env.local` (gitignored, never a tracked file): `CYPRESS_LOGIN_USER`, `CYPRESS_LOGIN_PASSWORD` and
  `INITIAL_PROJECT_KEY`. `.env` holds blank placeholders only. Optional: `CYPRESS_SEARCH_TERM` (default
  `cream`, matched against product names).
- One dev server **on the default port 3001**, started per locator, one after the other (`HOST_URI_PATH` is
  fixed per server). The host page loads the shell's scripts from `localhost:3001` whatever `HTTP_PORT` says, so
  a server on another port gives an empty page and the login never redirects.
- `HOST_URI_PATH` from `.env.local` wins over the one on the command line (and over the shell): set the
  active line there to the page you capture, and stop a server that still holds port 3001 first.
- A login that works with email and password. An SSO or MFA account does not: use a dedicated test user.

## Usage

```shell
# 1. components
HOST_URI_PATH=/<project>/products/<bundleId> npm start               # terminal 1
npm run cypress:screenshots:components   # bundles-components.png, bundles-search.png
# stop the server, then
# 2. prices
HOST_URI_PATH=/<project>/products/<bundleId>/variants/1/prices npm start
npm run cypress:screenshots:prices       # bundles-prices.png, -percent.png, -discount.png
npm run cypress:open                     # interactive
```

## Notes

- `cypress` is pinned to `^15`: Cypress 16 removed `Cypress.env()`, which `@commercetools-frontend/cypress`
  still calls. Behind a TLS-inspecting proxy use `NODE_EXTRA_CA_CERTS` (or `NODE_OPTIONS=--use-system-ca` for
  npm); `npx cypress install` downloads the binary.
- Each shot first waits for the view's own content (`shot(name, ready)` in `support/screenshots.ts`); the
  shell renders long before the page body, so "the page loaded" proves nothing.
- `cypress.config.ts` moves the screenshots into `docs/screenshots/` (`after:screenshot`), sets the Electron
  window to the viewport size and disables Chromium's View Transition (otherwise screenshots can time out).
- Labels are matched in German and English; adapt `label` in `support/screenshots.ts` when a message changes.
- Open the generated PNGs before committing: a green run only means the clicks worked.
- Each image is clipped to the panel (`clip` in `support/screenshots.ts`), so the shell's header with the project key and the
  user's avatar is not in it. The product names, images and brand logos in the panel come from the project's data.
- Verified once against a real project (login, loader page, view in an iframe, five images).
