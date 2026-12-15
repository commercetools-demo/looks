import { useCustomViewContext } from '@commercetools-frontend/application-shell-connectors';
import BundleView from './components/bundle-view/bundle-view';
import PriceView from './components/price-view/price-view';

/** One Custom View, two locators: the prices page of a variant shows prices, any other the components. */
export const isPricesPage = (hostUrl: string) =>
  /\/variants\/\d+\/prices/.test(hostUrl);

const ApplicationRoutes = () => {
  const hostUrl = useCustomViewContext((c) => c.hostUrl);
  return isPricesPage(hostUrl) ? <PriceView /> : <BundleView />;
};
ApplicationRoutes.displayName = 'ApplicationRoutes';

export default ApplicationRoutes;
