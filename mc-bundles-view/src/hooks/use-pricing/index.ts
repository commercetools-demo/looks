/**
 * Loads the bundle's prices, its components' prices and the Product Discounts, derives one
 * row per country, and saves new list prices (changePrice) and bundle discounts.
 */
import { useCallback, useMemo } from 'react';
import { useIntl } from 'react-intl';
import {
  useMcMutation,
  useMcQuery,
} from '@commercetools-frontend/application-shell';
import { GRAPHQL_TARGETS } from '@commercetools-frontend/constants';
import commonMessages from '../../components/common/messages';
import { useBundleConfig } from '../../config';
import { useNotify } from '../use-notify';
import {
  changePriceAction,
  componentSum,
  conflictingDiscounts,
  discountKey,
  discountPredicate,
  isPlainPrice,
  nextSortOrder,
  parseHostUrl,
  targetPrice,
  type ComponentPrices,
  type DiscountRaw,
  type PriceMode,
  type PriceRaw,
} from '../../domain/pricing';
import FetchBundle from './fetch-bundle.ctp.graphql';
import FetchComponents from './fetch-components.ctp.graphql';
import FetchDiscounts from './fetch-discounts.ctp.graphql';
import CreateDiscount from './create-discount.ctp.graphql';
import UpdateDiscount from './update-discount.ctp.graphql';
import UpdateProduct from './update-product.ctp.graphql';

const context = { target: GRAPHQL_TARGETS.COMMERCETOOLS_PLATFORM };

type BundleData = {
  product: {
    id: string;
    version: number;
    productType?: { key?: string | null } | null;
    masterData: {
      staged: {
        masterVariant: {
          sku?: string | null;
          attributesRaw: { name: string; value: unknown }[];
          prices: PriceRaw[];
        };
      };
    };
  } | null;
};
type ComponentsData = {
  products: {
    results: {
      id: string;
      masterData: {
        staged: { allVariants: { sku?: string | null; prices: PriceRaw[] }[] };
      };
    }[];
  };
};
type DiscountsData = {
  productDiscounts: {
    results: (Omit<DiscountRaw, 'permyriad'> & {
      value?: { permyriad?: number } | null;
    })[];
  };
};

export type PriceRow = {
  country: string;
  currency: string;
  /** The bundle's current plain list price. */
  price: PriceRaw;
  sum?: number;
  /** Our own bundle discount for this SKU and country, if any. */
  ownDiscount?: DiscountRaw;
  /** Other active discounts that already name this SKU. */
  conflicts: DiscountRaw[];
};

export type RowEdit = { country: string; currency: string; value: number };

export function useBundlePricing(hostUrl: string) {
  const productId = parseHostUrl(hostUrl);
  const { productTypes, attributes: names } = useBundleConfig();
  const {
    data: rawBundle,
    loading,
    error,
    refetch,
  } = useMcQuery<BundleData>(FetchBundle, {
    variables: {
      id: productId ?? '',
      attributes: [names.bundleProducts, names.bundleSkus],
    },
    skip: !productId,
    context,
    fetchPolicy: 'no-cache',
  });
  const bundle = rawBundle as BundleData | undefined;
  const variant = bundle?.product?.masterData.staged.masterVariant;
  const sku = variant?.sku ?? '';

  const refIds = useMemo(() => {
    const raw = variant?.attributesRaw.find(
      (a) => a.name === names.bundleProducts
    )?.value;
    return Array.isArray(raw)
      ? (raw as { id?: string }[])
          .map((r) => r.id)
          .filter((i): i is string => !!i)
      : [];
  }, [variant, names.bundleProducts]);
  const restricted = useMemo(() => {
    const raw = variant?.attributesRaw.find(
      (a) => a.name === names.bundleSkus
    )?.value;
    return Array.isArray(raw) ? (raw as string[]) : [];
  }, [variant, names.bundleSkus]);

  const { data: rawComp, loading: compLoading } = useMcQuery<ComponentsData>(
    FetchComponents,
    {
      variables: { where: `id in (${refIds.map((i) => `"${i}"`).join(',')})` },
      skip: refIds.length === 0,
      context,
      fetchPolicy: 'no-cache',
    }
  );
  const { data: rawDisc, refetch: refetchDiscounts } =
    useMcQuery<DiscountsData>(FetchDiscounts, {
      context,
      fetchPolicy: 'no-cache',
    });

  const discounts: DiscountRaw[] = useMemo(
    () =>
      (
        (rawDisc as DiscountsData | undefined)?.productDiscounts.results ?? []
      ).map((d) => ({
        id: d.id,
        version: d.version,
        key: d.key,
        predicate: d.predicate,
        sortOrder: d.sortOrder,
        isActive: d.isActive,
        permyriad: d.value?.permyriad ?? null,
      })),
    [rawDisc]
  );

  const components: ComponentPrices[] = useMemo(() => {
    const byId = new Map(
      ((rawComp as ComponentsData | undefined)?.products.results ?? []).map(
        (p) => [p.id, p]
      )
    );
    return refIds.flatMap((id) => {
      const p = byId.get(id);
      if (!p) return [];
      const variants = p.masterData.staged.allVariants;
      // The price of the first selected variant counts; without a selection the master's.
      const chosen =
        variants.find((v) => v.sku && restricted.includes(v.sku)) ??
        variants[0];
      return chosen ? [{ prices: chosen.prices }] : [];
    });
  }, [rawComp, refIds, restricted]);

  const rows: PriceRow[] = useMemo(
    () =>
      (variant?.prices ?? [])
        .filter((p) => isPlainPrice(p) && p.country)
        .map((p) => {
          const country = p.country as string;
          const sum = componentSum(components, country, p.value.currencyCode);
          return {
            country,
            currency: p.value.currencyCode,
            price: p,
            ...('sum' in sum ? { sum: sum.sum } : {}),
            ownDiscount: discounts.find(
              (d) => d.key === discountKey(sku, country) && d.isActive
            ),
            conflicts: conflictingDiscounts(discounts, sku, country),
          };
        })
        .sort((a, b) => a.country.localeCompare(b.country)),
    [variant, components, discounts, sku]
  );

  const [updateProduct, { loading: savingProduct }] = useMcMutation(
    UpdateProduct,
    { context }
  );
  const [createDiscount] = useMcMutation(CreateDiscount, { context });
  const [updateDiscount] = useMcMutation(UpdateDiscount, { context });

  const intl = useIntl();
  const notify = useNotify();

  /**
   * Writes the product first (prices, optional publish), then the rebates one after another.
   * Resolves `true` when the prices were written (or nothing needed writing), `false` when the
   * product update failed, so the caller keeps the inputs.
   */
  const save = useCallback(
    async (mode: PriceMode, edits: RowEdit[], publish: boolean) => {
      const product = bundle?.product;
      if (!product) return false;
      const byCell = new Map(
        rows.map((r) => [`${r.country}/${r.currency}`, r])
      );
      const actions: unknown[] = [];
      const discountOps: {
        operation: 'createRebate' | 'updateRebate';
        run: () => Promise<unknown>;
      }[] = [];
      let sortOrder = nextSortOrder(discounts);
      for (const e of edits) {
        const row = byCell.get(`${e.country}/${e.currency}`);
        if (!row || row.sum === undefined) continue;
        const t = targetPrice(mode, e.value, row.sum);
        if (t.listPrice !== row.price.value.centAmount) {
          actions.push(changePriceAction(row.price, t.listPrice));
        }
        const permyriad = Math.round(e.value * 100);
        const key = discountKey(sku, row.country);
        // Our own discount for this SKU and country, active or switched off earlier.
        const own = discounts.find((d) => d.key === key);
        if (mode === 'discount') {
          if (own) {
            const discountActions: unknown[] = [];
            if (own.permyriad !== permyriad)
              discountActions.push({
                changeValue: { value: { relative: { permyriad } } },
              });
            if (!own.isActive)
              discountActions.push({ changeIsActive: { isActive: true } });
            if (discountActions.length)
              discountOps.push({
                operation: 'updateRebate',
                run: () =>
                  updateDiscount({
                    variables: {
                      id: own.id,
                      version: own.version,
                      actions: discountActions,
                    },
                  }),
              });
          } else {
            const order = sortOrder;
            sortOrder = nextSortOrder([
              ...discounts,
              { sortOrder: order } as DiscountRaw,
            ]);
            const name = `Bundle ${sku} ${row.country}`;
            discountOps.push({
              operation: 'createRebate',
              run: () =>
                createDiscount({
                  variables: {
                    draft: {
                      key,
                      name: [{ locale: 'en', value: name }],
                      description: [{ locale: 'en', value: name }],
                      predicate: discountPredicate(sku, row.country),
                      sortOrder: order,
                      isActive: true,
                      value: { relative: { permyriad } },
                    },
                  },
                }),
            });
          }
        } else if (own?.isActive) {
          discountOps.push({
            operation: 'updateRebate',
            run: () =>
              updateDiscount({
                variables: {
                  id: own.id,
                  version: own.version,
                  actions: [{ changeIsActive: { isActive: false } }],
                },
              }),
          });
        }
      }
      // Nothing changed and nothing to publish: no call (constitution V).
      if (actions.length === 0 && discountOps.length === 0 && !publish)
        return true;
      if (publish) actions.push({ publish: { scope: 'All' } });
      if (actions.length) {
        try {
          await updateProduct({
            variables: { id: product.id, version: product.version, actions },
          });
        } catch (error) {
          notify.error('savePrices', error);
          return false;
        }
      }
      let rebateFailed = false;
      for (const op of discountOps) {
        try {
          await op.run();
        } catch (error) {
          notify.error(op.operation, error);
          rebateFailed = true;
          break;
        }
      }
      await Promise.all([refetch(), refetchDiscounts()]);
      if (rebateFailed) {
        if (actions.length)
          notify.failure(
            intl.formatMessage(commonMessages.pricesSavedRebateFailed)
          );
      } else {
        notify.success(publish);
      }
      return true;
    },
    [
      bundle,
      rows,
      discounts,
      sku,
      updateProduct,
      createDiscount,
      updateDiscount,
      refetch,
      refetchDiscounts,
      notify,
      intl,
    ]
  );

  return {
    loading: loading || compLoading,
    error,
    missingProduct: !productId || (!loading && !bundle?.product),
    isBundle: productTypes.includes(bundle?.product?.productType?.key ?? ''),
    productTypes,
    sku,
    hasComponents: components.length > 0,
    rows,
    saving: savingProduct,
    save,
  };
}
