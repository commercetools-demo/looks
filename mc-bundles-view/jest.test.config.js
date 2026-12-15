process.env.ENABLE_NEW_JSX_TRANSFORM = 'true';

/**
 * @type {import('@jest/types').Config.ProjectConfig}
 */
module.exports = {
  preset: '@commercetools-frontend/jest-preset-mc-app/typescript',
  // Nimbus needs browser APIs JSDOM lacks (ResizeObserver, matchMedia, …).
  setupFiles: ['<rootDir>/jest.setup.nimbus.js'],
  // Fixes Nimbus' faulty CJS `.cjs.js` requires (see visualizer).
  resolver: '<rootDir>/jest.resolver.js',
  modulePathIgnorePatterns: ['<rootDir>/public/'],
};
