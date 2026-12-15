import { computeCustomViewPermissionsKeys } from '@commercetools-frontend/application-config/ssr';
import { useIsAuthorized } from '@commercetools-frontend/permissions';

/**
 * Whether the signed-in user may change what the view shows (Manage). View is implied by the view
 * rendering at all. Controls that write are disabled without it, never hidden.
 *
 * A Custom View's permissions belong to the Custom View host, not to the product resource: the shell
 * itself checks `computeCustomViewPermissionsKeys().View` before it renders the view. Demanding the
 * product permission (`ManageProducts`) here would be false for everyone, and nothing could be changed.
 */
export function useCanManage(): boolean {
  return useIsAuthorized({
    demandedPermissions: [computeCustomViewPermissionsKeys().Manage],
  });
}
