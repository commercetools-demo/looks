import fs from 'fs';
import path from 'path';
import { defineConfig } from 'cypress';
import { customViewConfig } from '@commercetools-frontend/cypress/task';

export default defineConfig({
  retries: 1,
  video: false,
  viewportWidth: 1440,
  viewportHeight: 900,
  e2e: {
    async setupNodeEvents(on, cypressConfig) {
      // Real env vars (CI) > .env.local > .env. dotenv never overrides a variable that is
      // already set, so the most specific file is loaded first. Blank values count as unset.
      if (!process.env.CI) {
        const dotenv = await import('dotenv');
        dotenv.config({ path: path.join(__dirname, '.env.local') });
        dotenv.config({ path: path.join(__dirname, '.env') });
      }

      on('task', { customViewConfig });

      on('before:browser:launch', (browser, launchOptions) => {
        if (browser.family === 'chromium') {
          // Without this the shell's startup View Transition can stop frame production and
          // every screenshot times out.
          launchOptions.args.push(
            '--disable-features=ViewTransition,ViewTransitionOnNavigation'
          );
        }
        if (browser.name === 'electron') {
          // The default Electron window is smaller than the viewport and crops the shots.
          launchOptions.preferences.width = 1440;
          launchOptions.preferences.height = 900;
        }
        return launchOptions;
      });

      // Write the screenshots straight to docs/screenshots. Cypress does not move the file
      // when a path is returned: the hook moves it, then reports the new path.
      on('after:screenshot', (details) => {
        if (
          !details.specName?.endsWith('screenshots.cy.ts') ||
          details.testFailure
        ) {
          return; // failure screenshots stay in cypress/screenshots/ for debugging
        }
        const target = path.join(
          __dirname,
          '..',
          'docs',
          'screenshots',
          `${details.name}.png`
        );
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.renameSync(details.path, target);
        return { path: target };
      });

      return {
        ...cypressConfig,
        env: {
          ...cypressConfig.env,
          LOGIN_USER: process.env.CYPRESS_LOGIN_USER,
          LOGIN_PASSWORD: process.env.CYPRESS_LOGIN_PASSWORD,
          PROJECT_KEY: process.env.INITIAL_PROJECT_KEY,
          PACKAGE_NAME: process.env.CYPRESS_PACKAGE_NAME,
          SEARCH_TERM: process.env.CYPRESS_SEARCH_TERM,
        },
      };
    },
    // The dev server of the locator being captured; the scripts set it per run.
    baseUrl: 'http://localhost:3100',
  },
});
