import { useCallback, useMemo } from 'react';
import { useIntl } from 'react-intl';
import { useShowNotification } from '@commercetools-frontend/actions-global';
import {
  NOTIFICATION_DOMAINS,
  NOTIFICATION_KINDS_SIDE,
} from '@commercetools-frontend/constants';
import messages from '../components/common/messages';
import { classifyError, type Operation } from '../domain/errors';

/** Success and error outcomes through the Merchant Center notification channel (constitution VII). */
export function useNotify() {
  const intl = useIntl();
  const show = useShowNotification();

  const success = useCallback(
    (published: boolean) =>
      show({
        domain: NOTIFICATION_DOMAINS.SIDE,
        kind: NOTIFICATION_KINDS_SIDE.success,
        text: intl.formatMessage(
          published ? messages.savedPublished : messages.saved
        ),
      }),
    [intl, show]
  );

  const error = useCallback(
    (operation: Operation, cause: unknown) =>
      show({
        domain: NOTIFICATION_DOMAINS.SIDE,
        kind: NOTIFICATION_KINDS_SIDE.error,
        text: intl.formatMessage(messages.failed, {
          operation: intl.formatMessage(messages[`operation.${operation}`]),
          reason: intl.formatMessage(
            messages[`reason.${classifyError(cause)}`]
          ),
        }),
      }),
    [intl, show]
  );

  /** An error with a ready text (already translated). */
  const failure = useCallback(
    (text: string) =>
      show({
        domain: NOTIFICATION_DOMAINS.SIDE,
        kind: NOTIFICATION_KINDS_SIDE.error,
        text,
      }),
    [show]
  );

  return useMemo(
    () => ({ success, error, failure }),
    [success, error, failure]
  );
}
