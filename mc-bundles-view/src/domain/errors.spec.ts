import { classifyError } from './errors';

describe('classifyError', () => {
  it('recognises a version conflict', () => {
    expect(
      classifyError({
        graphQLErrors: [
          { message: 'x', extensions: { code: 'ConcurrentModification' } },
        ],
      })
    ).toBe('conflict');
    expect(classifyError(new Error('ConcurrentModification: version'))).toBe(
      'conflict'
    );
  });
  it('recognises a missing permission', () => {
    expect(
      classifyError({
        graphQLErrors: [{ message: 'Forbidden', extensions: {} }],
      })
    ).toBe('forbidden');
    expect(
      classifyError({
        graphQLErrors: [{ extensions: { code: 'insufficient_scope' } }],
      })
    ).toBe('forbidden');
  });
  it('recognises a transport failure', () => {
    expect(classifyError({ networkError: new Error('offline') })).toBe(
      'network'
    );
  });
  it('falls back to unknown without leaking the error', () => {
    expect(classifyError(new Error('boom'))).toBe('unknown');
    expect(classifyError(undefined)).toBe('unknown');
  });
});
