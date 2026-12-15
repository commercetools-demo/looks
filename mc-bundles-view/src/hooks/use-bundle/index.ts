/**
 * Loads the bundle's components (staged), searches products to add, and saves the
 * result as staged attribute updates (optionally publishing afterwards).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  useMcLazyQuery,
  useMcMutation,
  useMcQuery,
} from '@commercetools-frontend/application-shell';
import { GRAPHQL_TARGETS } from '@commercetools-frontend/constants';
import {
  attributeText,
  parseHostUrl,
  restrictedSkus,
  toAttributeValues,
  changedAttributeActions,
  type BundleComponent,
} from '../../domain/bundle';
import { useBundleConfig } from '../../config';
import { useNotify } from '../use-notify';
import { buildProductSearchQuery } from '../../domain/search-query';
import FetchBundle from './fetch-bundle.ctp.graphql';
import FetchProducts from './fetch-products.ctp.graphql';
import SearchProducts from './search-products.ctp.graphql';
import UpdateBundle from './update-product.ctp.graphql';

const context = { target: GRAPHQL_TARGETS.COMMERCETOOLS_PLATFORM };

type GqlVariant = {
  sku?: string | null;
  attributesRaw?: { name: string; value: unknown }[] | null;
};
type RawAttr = { name: string; value: unknown };
type GqlProduct = {
  id: string;
  key?: string | null;
  productType?: { key?: string | null } | null;
  masterData: {
    staged: {
      name?: string | null;
      masterVariant?: { images?: { url: string }[] | null } | null;
      allVariants: GqlVariant[];
    };
  };
};
type BundleData = {
  product: {
    id: string;
    version: number;
    productType?: { key?: string | null } | null;
    masterData: {
      staged: {
        name?: string | null;
        masterVariant: { attributesRaw: RawAttr[] };
      };
    };
  } | null;
};
type SearchHit = {
  product: {
    id: string;
    key?: string | null;
    productType?: { key?: string | null } | null;
    masterData: {
      current: {
        name?: string | null;
        masterVariant?: { images?: { url: string }[] | null } | null;
        allVariants: GqlVariant[];
      };
    };
  };
};

const toComponent = (
  p: {
    id: string;
    key?: string | null;
    name?: string | null;
    productTypeKey?: string | null;
    imageUrl?: string;
    variants: GqlVariant[];
  },
  restricted: string[],
  locale: string,
  variantAttributes: string[]
): BundleComponent => {
  const variants = p.variants
    .filter((v): v is GqlVariant & { sku: string } => !!v.sku)
    .map((v) => {
      // Configured attributes in their configured order, empty ones left out.
      const byName = new Map(
        (v.attributesRaw ?? []).map((a) => [
          a.name,
          attributeText(a.value, locale),
        ])
      );
      const attributes = variantAttributes
        .map((n) => byName.get(n))
        .filter((t): t is string => !!t);
      return { sku: v.sku, ...(attributes.length ? { attributes } : {}) };
    });
  return {
    productId: p.id,
    key: p.key ?? p.id,
    name: p.name ?? p.key ?? p.id,
    ...(p.productTypeKey ? { productTypeKey: p.productTypeKey } : {}),
    ...(p.imageUrl ? { imageUrl: p.imageUrl } : {}),
    variants,
    skus: restrictedSkus(variants, restricted),
  };
};

export function useBundle(
  hostUrl: string,
  locale: string,
  variantAttributes: string[]
) {
  const productId = parseHostUrl(hostUrl);
  const dataLocale = locale || 'en';
  const { productTypes, attributes: names } = useBundleConfig();
  const {
    data: rawData,
    loading,
    error,
    refetch,
  } = useMcQuery<BundleData>(FetchBundle, {
    variables: {
      id: productId ?? '',
      locale: dataLocale,
      attributes: [names.bundleProducts, names.bundleSkus],
    },
    skip: !productId,
    context,
    fetchPolicy: 'no-cache',
  });
  const data = rawData as BundleData | undefined;
  const [components, setComponents] = useState<BundleComponent[]>([]);
  const [dirty, setDirty] = useState(false);

  const attrs = data?.product?.masterData.staged.masterVariant.attributesRaw;
  const refIds = useMemo(() => {
    const raw = attrs?.find(
      (a: RawAttr) => a.name === names.bundleProducts
    )?.value;
    return Array.isArray(raw)
      ? (raw as { id?: string }[])
          .map((r) => r.id)
          .filter((i): i is string => !!i)
      : [];
  }, [attrs, names.bundleProducts]);
  const savedSkus = useMemo(() => {
    const raw = attrs?.find((a: RawAttr) => a.name === names.bundleSkus)?.value;
    return Array.isArray(raw) ? (raw as string[]) : [];
  }, [attrs, names.bundleSkus]);

  const where = `id in (${refIds.map((i) => `"${i}"`).join(',')})`;
  const { data: rawComp, loading: compLoading } = useMcQuery<{
    products: { results: GqlProduct[] };
  }>(FetchProducts, {
    variables: { where, locale: dataLocale, attributes: variantAttributes },
    skip: refIds.length === 0,
    context,
    fetchPolicy: 'no-cache',
  });

  const compData = rawComp as
    | { products: { results: GqlProduct[] } }
    | undefined;

  useEffect(() => {
    if (!data?.product || compLoading) return;
    const byId = new Map(
      (compData?.products.results ?? []).map((p: GqlProduct) => [p.id, p])
    );
    setComponents(
      refIds.flatMap((id) => {
        const p = byId.get(id);
        return p
          ? [
              toComponent(
                {
                  id: p.id,
                  key: p.key,
                  name: p.masterData.staged.name,
                  productTypeKey: p.productType?.key,
                  imageUrl: p.masterData.staged.masterVariant?.images?.[0]?.url,
                  variants: p.masterData.staged.allVariants,
                },
                savedSkus,
                dataLocale,
                variantAttributes
              ),
            ]
          : [];
      })
    );
    setDirty(false);
  }, [
    data,
    compData,
    compLoading,
    refIds,
    savedSkus,
    dataLocale,
    variantAttributes,
  ]);

  const [runSearch, { data: rawSearch, loading: searching }] = useMcLazyQuery<{
    productsSearch: { results: SearchHit[] };
  }>(SearchProducts, { fetchPolicy: 'no-cache' });
  const searchData = rawSearch as
    | { productsSearch: { results: SearchHit[] } }
    | undefined;
  const search = useCallback(
    (text: string) =>
      runSearch({
        // Apollo 3.14 wants the context on the call, not on the hook.
        context,
        variables: {
          query: buildProductSearchQuery(text, dataLocale),
          acceptLanguage: [...new Set([dataLocale, 'de', 'en'])],
          attributes: variantAttributes,
        },
      }),
    [runSearch, dataLocale, variantAttributes]
  );
  const hits: BundleComponent[] = (
    searchData?.productsSearch.results ?? []
  ).map(({ product: h }: SearchHit) =>
    toComponent(
      {
        id: h.id,
        key: h.key,
        name: h.masterData.current.name,
        productTypeKey: h.productType?.key,
        imageUrl: h.masterData.current.masterVariant?.images?.[0]?.url,
        variants: h.masterData.current.allVariants,
      },
      [],
      dataLocale,
      variantAttributes
    )
  );

  const [update, { loading: saving }] = useMcMutation(UpdateBundle, {
    context,
  });

  const notify = useNotify();
  // What the product stores now, in the shape `toAttributeValues` produces, to find what changed.
  const savedValues = useMemo(
    () => ({
      bundleProducts: refIds.map((id) => ({ typeId: 'product' as const, id })),
      bundleSkus: savedSkus,
    }),
    [refIds, savedSkus]
  );

  const save = useCallback(
    async (publish: boolean) => {
      const product = data?.product;
      if (!product) return;
      const actions: unknown[] = changedAttributeActions(
        savedValues,
        toAttributeValues(components),
        names
      );
      // Nothing changed and nothing to publish: no call (constitution V).
      if (actions.length === 0 && !publish) {
        setDirty(false);
        return;
      }
      if (publish) actions.push({ publish: { scope: 'All' } });
      try {
        await update({
          variables: { id: product.id, version: product.version, actions },
        });
      } catch (error) {
        notify.error('saveComponents', error);
        return;
      }
      notify.success(publish);
      await refetch();
    },
    [components, data, names, notify, refetch, savedValues, update]
  );

  return {
    productId,
    loading: loading || compLoading,
    error,
    missingProduct: !productId || (!loading && !data?.product),
    isBundle: productTypes.includes(data?.product?.productType?.key ?? ''),
    productTypes,
    productName: data?.product?.masterData.staged.name ?? '',
    components,
    dirty,
    saving,
    hits,
    searching,
    search,
    add: (c: BundleComponent) => {
      setComponents((prev) => [...prev, c]);
      setDirty(true);
    },
    remove: (productIdToRemove: string) => {
      setComponents((prev) =>
        prev.filter((c) => c.productId !== productIdToRemove)
      );
      setDirty(true);
    },
    setSkus: (productIdToChange: string, skus: string[]) => {
      setComponents((prev) =>
        prev.map((c) =>
          c.productId === productIdToChange ? { ...c, skus } : c
        )
      );
      setDirty(true);
    },
    save,
  };
}
