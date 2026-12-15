/** Assign the component products (and optionally their variants) of a bundle product. */
import { useEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { useCustomViewContext } from '@commercetools-frontend/application-shell-connectors';
import {
  Button,
  DefaultPage,
  Flex,
  Grid,
  Heading,
  LoadingSpinner,
  SearchInput,
  Stack,
  Text,
} from '@commercetools/nimbus';
import { validate, type BundleComponent } from '../../domain/bundle';
import StatePage from '../common-page';
import ComponentRow from './component-row';
import ProductResultCard from './product-result-card';
import { useBundleConfig, useVariantAttributes } from '../../config';
import { useBundle } from '../../hooks/use-bundle';
import { useCanManage } from '../../hooks/use-can-manage';
import commonMessages from '../common/messages';
import messages from './messages';

const BundleView = () => {
  const intl = useIntl();
  const hostUrl = useCustomViewContext((c) => c.hostUrl);
  const dataLocale = useCustomViewContext((c) => c.dataLocale ?? '');
  const variantAttributes = useVariantAttributes();
  const { productTypes } = useBundleConfig();
  const canManage = useCanManage();
  const b = useBundle(hostUrl, dataLocale, variantAttributes);
  const [text, setText] = useState('');
  const searchRef = useRef(b.search);
  searchRef.current = b.search;
  // The first browse runs at once, typing waits for a pause.
  useEffect(() => {
    const timer = setTimeout(() => searchRef.current(text), text ? 300 : 0);
    return () => clearTimeout(timer);
  }, [text]);
  // Components in "only the following variants" mode, also while no SKU is picked yet.
  const [onlyIds, setOnlyIds] = useState<Set<string>>(new Set());
  const isOnly = (c: BundleComponent) =>
    onlyIds.has(c.productId) ||
    (c.skus.length > 0 && c.skus.length < c.variants.length);
  const skuMissing = b.components.some((c) => isOnly(c) && c.skus.length === 0);

  const problems = b.productId
    ? validate(b.components, b.productId, productTypes)
    : [];
  // "too few" is only an error once the shopper-facing result would be saved.
  const canSave =
    canManage && b.dirty && problems.length === 0 && !skuMissing && !b.saving;
  const inBundle = new Set(b.components.map((c) => c.productId));

  const title = intl.formatMessage(messages.title);
  if (b.loading)
    return (
      <StatePage title={title}>
        <LoadingSpinner aria-label={title} />
      </StatePage>
    );
  if (b.error || b.missingProduct)
    return (
      <StatePage title={title}>
        <Text>{intl.formatMessage(messages.loadFailed)}</Text>
      </StatePage>
    );
  if (!b.isBundle)
    return (
      <StatePage title={title}>
        <Text>
          {intl.formatMessage(messages.notBundle, {
            types: productTypes.join(', '),
          })}
        </Text>
      </StatePage>
    );

  return (
    <DefaultPage.Root>
      <DefaultPage.Header>
        <DefaultPage.Title>
          {intl.formatMessage(messages.title)}
        </DefaultPage.Title>
        <DefaultPage.Subtitle>
          {intl.formatMessage(messages.subtitle)}
        </DefaultPage.Subtitle>
        <DefaultPage.Actions>
          <Button
            isDisabled={!canSave}
            onPress={() => b.save(false)}
            variant="solid"
            colorPalette="primary"
          >
            {intl.formatMessage(messages.save)}
          </Button>
          <Button
            variant="outline"
            isDisabled={!canSave}
            onPress={() => b.save(true)}
          >
            {intl.formatMessage(messages.savePublish)}
          </Button>
        </DefaultPage.Actions>
      </DefaultPage.Header>
      <DefaultPage.Content>
        {!canManage && (
          <Text color="fg.subtle">
            {intl.formatMessage(commonMessages.noPermission)}
          </Text>
        )}
        {b.components.length === 0 ? (
          <Text color="fg.subtle">{intl.formatMessage(messages.empty)}</Text>
        ) : (
          <Stack direction="column" data-testid="bundle-components">
            {b.components.map((c) => (
              <ComponentRow
                key={c.productId}
                component={c}
                onlySelected={isOnly(c)}
                onModeChange={(only) => {
                  setOnlyIds((prev) => {
                    const next = new Set(prev);
                    if (only) next.add(c.productId);
                    else next.delete(c.productId);
                    return next;
                  });
                  if (!only) b.setSkus(c.productId, []);
                }}
                onSkusChange={(skus) => b.setSkus(c.productId, skus)}
                onRemove={() => b.remove(c.productId)}
                isDisabled={!canManage}
              />
            ))}
          </Stack>
        )}

        <Stack gap="300">
          <Heading as="h3" size="sm">
            {intl.formatMessage(messages.searchLabel)}
          </Heading>
          <SearchInput
            aria-label={intl.formatMessage(messages.searchLabel)}
            placeholder={intl.formatMessage(messages.searchPlaceholder)}
            value={text}
            onChange={setText}
          />
          {b.searching ? (
            <LoadingSpinner
              aria-label={intl.formatMessage(messages.searchLabel)}
            />
          ) : b.hits.length === 0 ? (
            <Text color="fg.subtle">{intl.formatMessage(messages.noHits)}</Text>
          ) : (
            <Grid
              role="list"
              aria-label={intl.formatMessage(messages.searchLabel)}
              templateColumns="repeat(auto-fill, minmax(150px, 1fr))"
              gap="400"
            >
              {b.hits.map((h) => (
                <Flex key={h.productId} role="listitem" minWidth={0}>
                  <ProductResultCard
                    product={h}
                    inBundle={inBundle.has(h.productId)}
                    onAdd={() => b.add(h)}
                    isDisabled={!canManage}
                  />
                </Flex>
              ))}
            </Grid>
          )}
        </Stack>

        {skuMissing && (
          <Text color="critical.11">
            {intl.formatMessage(messages.skuRequired)}
          </Text>
        )}
        {b.dirty &&
          problems.map((p) => (
            <Text key={p} color="critical.11">
              {intl.formatMessage(
                messages[`validation.${p}` as keyof typeof messages]
              )}
            </Text>
          ))}
      </DefaultPage.Content>
    </DefaultPage.Root>
  );
};
BundleView.displayName = 'BundleView';

export default BundleView;
