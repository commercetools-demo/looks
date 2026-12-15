import { useIsAuthorized } from '@commercetools-frontend/permissions';

/**
 * Whether the signed-in user may change products (Manage). View is implied by the view rendering at all.
 * Controls that write are disabled without it, never hidden.
 */
export function useCanManage(): boolean {
  return useIsAuthorized({ demandedPermissions: ['ManageProducts'] });
}
