import { lazy } from 'react';
import {
  CustomViewShell,
  setupGlobalErrorListener,
} from '@commercetools-frontend/application-shell';
import { useCustomViewContext } from '@commercetools-frontend/application-shell-connectors';
import { NimbusProvider } from '@commercetools/nimbus';
import loadMessages from '../../load-messages';

const AsyncApplicationRoutes = lazy(
  () => import('../../routes' /* webpackChunkName: "routes" */)
);

setupGlobalErrorListener();

const RoutesWithNimbus = () => {
  const dataLocale = useCustomViewContext((c) => c.dataLocale ?? '');
  return (
    <NimbusProvider locale={dataLocale || 'en'} loadFonts={false}>
      <AsyncApplicationRoutes />
    </NimbusProvider>
  );
};

const EntryPoint = () => (
  <CustomViewShell applicationMessages={loadMessages}>
    <RoutesWithNimbus />
  </CustomViewShell>
);
EntryPoint.displayName = 'EntryPoint';

export default EntryPoint;
