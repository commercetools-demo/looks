import type { ReactElement } from 'react';
import { IntlProvider } from 'react-intl';
import { computeCustomViewPermissionsKeys } from '@commercetools-frontend/application-config/ssr';
import { createApolloClient } from '@commercetools-frontend/application-shell';
import { CustomViewContextProvider } from '@commercetools-frontend/application-shell-connectors';
import {
  mapResourceAccessToAppliedPermissions,
  renderApp,
} from '@commercetools-frontend/application-shell/test-utils';
import { NimbusProvider } from '@commercetools/nimbus';
import de from '../i18n/data/de.json';
import en from '../i18n/data/en.json';

export const PROJECT_KEY = 'my-project';

type Options = {
  /** Product id the view is mounted on. */
  productId?: string;
  /** Show the prices page instead of the product details page. */
  prices?: boolean;
  canManage?: boolean;
  locale?: 'en' | 'de';
  environment?: Record<string, unknown>;
};

/** Renders a screen the way the Merchant Center mounts the Custom View: host URL, permissions, intl, Nimbus. */
export function renderBundles(ui: ReactElement, options: Options = {}) {
  const locale = options.locale ?? 'en';
  const productId = options.productId ?? 'bundle-1';
  const path = options.prices
    ? `products/${productId}/variants/1/prices`
    : `products/${productId}`;
  // A Custom View's permissions are those of the Custom View host (what the shell checks), not of products.
  const access = computeCustomViewPermissionsKeys();
  const permissions = [
    access.View,
    ...(options.canManage === false ? [] : [access.Manage]),
  ];
  // `renderCustomView` of the shell checks the route permissions of the host entry point and shows
  // "module not found"; the view has no routes of its own, so the check is switched off here.
  return renderApp(
    <CustomViewContextProvider
      hostUrl={`https://mc.example.com/${PROJECT_KEY}/${path}`}
      customViewConfig={{
        id: 'custom-view-id',
        defaultLabel: 'Bundles',
        labelAllLocales: [],
        url: 'https://bundles.example.com',
        type: 'CustomPanel' as never,
        locators: options.prices
          ? ['products.product_variant_details.prices']
          : ['products.product_details.general'],
        permissions: [{ name: 'view', oAuthScopes: ['view_products'] }],
      }}
    >
      <IntlProvider locale={locale} messages={locale === 'de' ? de : en}>
        <NimbusProvider locale={locale} loadFonts={false}>
          {ui}
        </NimbusProvider>
      </IntlProvider>
    </CustomViewContextProvider>,
    {
      locale,
      dataLocale: locale,
      disableRoutePermissionCheck: true,
      apolloClient: createApolloClient(),
      environment: {
        variantAttributes: 'size',
        ...options.environment,
      } as never,
      project: {
        key: PROJECT_KEY,
        allAppliedPermissions:
          mapResourceAccessToAppliedPermissions(permissions),
      },
      user: { language: locale },
    }
  );
}
