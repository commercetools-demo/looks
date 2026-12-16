import { inView, label, openView, shot } from '../support/screenshots';

// Needs the dev server on port 3001 with
// `HOST_URI_PATH=/<project>/products/<bundleId>/variants/1/prices npm start` for a bundle with
// components and list prices with a country (see cypress/README.md).
describe('Screenshots: prices', () => {
  beforeEach(() => {
    cy.loginToMerchantCenterForCustomView({
      timeouts: { waitForRedirectToLogin: 10000 },
    });
    openView();
  });

  it('Prices per country', () => {
    const hasRows = () =>
      inView(() => {
        cy.findAllByRole('row', { timeout: 30000 }).should(
          'have.length.gte',
          2
        );
      });
    shot('bundles-prices', hasRows);

    inView(() => {
      cy.findByRole('button', { name: label.modePercent }).click();
      cy.findAllByRole('row').eq(1).findByRole('textbox').type('10{enter}');
    });
    shot('bundles-prices-percent', hasRows);

    inView(() => {
      cy.findByRole('button', { name: label.modeDiscount }).click();
    });
    shot('bundles-prices-discount', hasRows);
  });
});
