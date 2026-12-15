import { setupServer } from 'msw/node';
import { createHandlers, type FakeShop } from './fake-shop';

export * from './fake-shop';
export * from './render-ui';

/** Starts an `msw` server answering for `shop`; call once at the top of a spec file. */
export function setupFakeShop(shop: () => FakeShop) {
  const server = setupServer();
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  // The handlers read the current shop on every request, so a spec can replace it in its own `beforeEach`.
  const current = new Proxy({} as FakeShop, {
    get: (_, key) =>
      (shop() as unknown as Record<string | symbol, unknown>)[key],
    set: (_, key, value) => {
      (shop() as Record<string | symbol, unknown>)[key] = value;
      return true;
    },
  });
  beforeEach(() => server.use(...createHandlers(current)));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  return server;
}

/**
 * Nimbus' ComboBox popover updates its position asynchronously, after `act` has returned, and React
 * logs "not wrapped in act" for it. Silences exactly that message for the current test; every other
 * console error still fails the test.
 */
export function ignoreActWarnings() {
  const original = console.error;
  const spy = jest.spyOn(console, 'error').mockImplementation((...args) => {
    if (/not wrapped in act/.test(String(args[0]))) return;
    original(...args);
  });
  return () => spy.mockRestore();
}
