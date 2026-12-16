import { inView, label, openView, shot } from '../support/screenshots';

// Needs the dev server on port 3001 with
// `HOST_URI_PATH=/<project>/products/<bundleId> npm start` and a bundle with components
// (see cypress/README.md).
describe('Screenshots: components', () => {
  beforeEach(() => {
    // The dev server's host page needs longer than the default 1 s before it redirects to the login.
    cy.loginToMerchantCenterForCustomView({
      timeouts: { waitForRedirectToLogin: 10000 },
    });
    openView();
  });

  it('Component assignment and search', () => {
    shot('bundles-components', () =>
      inView(() => {
        cy.findByRole('heading', {
          name: label.components,
          timeout: 30000,
        }).should('exist');
      })
    );

    inView(() => {
      cy.findByRole('searchbox', { name: label.search }).type(
        Cypress.env('SEARCH_TERM') || 'cream'
      );
    });
    shot(
      'bundles-search',
      () =>
        inView(() => {
          cy.findAllByRole('button', {
            name: label.add,
            timeout: 15000,
          }).should('exist');
        }),
      1500
    );
  });
});
