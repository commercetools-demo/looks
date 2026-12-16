// Shared by the screenshot specs. They only navigate and type: nothing is saved, no
// "Add"/"Hinzufügen" is pressed, so no data in the project is created or changed.

// The page body renders long after the Merchant Center shell: wait for the view's own
// content (`ready`), then for the spinners to go, then for the layout to settle.
export const settle = (ms = 800) => {
  cy.get('[role="progressbar"]', { timeout: 15000 }).should('not.exist');
  cy.wait(ms);
};

export const shot = (name: string, ready: () => void, ms?: number) => {
  ready();
  settle(ms);
  // Only the panel: the shell's header shows the project key and the user's avatar, which
  // never go into the docs (the panel starts at x = 242 of the 1440 px viewport).
  cy.screenshot(name, {
    capture: 'viewport',
    clip: { x: 242, y: 64, width: 1198, height: 836 },
    overwrite: true,
  });
};

// Labels are matched in German and English, whichever the Merchant Center user's language is.
export const label = {
  components: /^(Bundle-Komponenten|Bundle components)$/i,
  search: /(Produkte zum Hinzufügen suchen|Search products to add)/i,
  add: /^(Hinzufügen|Add)/i,
  prices: /^(Bundle-Preise|Bundle prices)$/i,
  modeDiscount: /^(Rabatt auf die Summe|Rebate on the sum)$/i,
  modePercent: /^(Neuer Preis, % unter Summe|New price, % below sum)$/i,
};

// The dev host page ("Custom View loader") shows the view only after this button is pressed.
export const openView = () => {
  cy.findByRole('button', {
    name: /Open the Custom View|Custom View öffnen/i,
    timeout: 30000,
  }).click();
};

// The view renders in an iframe of the host page: run the commands inside its body.
export const inView = (fn: () => void) => {
  cy.get('iframe', { timeout: 30000 })
    .its('0.contentDocument.body')
    .should('not.be.empty')
    .then((body) => cy.wrap(body))
    .within(fn);
};
