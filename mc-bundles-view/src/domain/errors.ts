/** What a failed API call is, mapped from the Apollo/GraphQL error, so the UI can say it in plain words. */
export type ErrorKind = 'conflict' | 'forbidden' | 'network' | 'unknown';

/** The writes of the view; the failure message names the one that failed. */
export type Operation =
  | 'saveComponents'
  | 'savePrices'
  | 'createRebate'
  | 'updateRebate';

type ErrorLike = {
  message?: string;
  networkError?: unknown;
  graphQLErrors?: readonly {
    message?: string;
    extensions?: Record<string, unknown>;
  }[];
};

const text = (e: { message?: string; extensions?: Record<string, unknown> }) =>
  `${String(e.extensions?.code ?? '')} ${e.message ?? ''}`.toLowerCase();

/**
 * A version mismatch (`ConcurrentModification`) is a conflict, a missing scope or permission is
 * forbidden, a transport failure is network; everything else is unknown. Never returns the raw error.
 */
export function classifyError(error: unknown): ErrorKind {
  const e = (error ?? {}) as ErrorLike;
  const parts = [
    ...(e.graphQLErrors ?? []).map(text),
    (e.message ?? '').toLowerCase(),
  ];
  if (
    parts.some((p) => /concurrentmodification|concurrent modification/.test(p))
  )
    return 'conflict';
  if (parts.some((p) => /insufficient_scope|forbidden|not authorized/.test(p)))
    return 'forbidden';
  if (e.networkError && !(e.graphQLErrors ?? []).length) return 'network';
  return 'unknown';
}
