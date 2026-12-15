/**
 * One component of the bundle, laid out like the Merchant Center's product selection rows:
 * the product (linked) with a badge, a "all variants / only the following variants" choice
 * with the SKUs as tags, and a delete button.
 */
import { useIntl } from 'react-intl';
import { useCustomViewContext } from '@commercetools-frontend/application-shell-connectors';
import {
  Badge,
  Box,
  ComboBox,
  IconButton,
  Image,
  Link,
  Select,
  Stack,
  Text,
} from '@commercetools/nimbus';
import { Delete, OpenInNew } from '@commercetools/nimbus-icons';
import { variantLabel, type BundleComponent } from '../../domain/bundle';
import messages from './messages';

type Props = {
  component: BundleComponent;
  /** True while "only the following variants" is chosen, even with no SKU picked yet. */
  onlySelected: boolean;
  onModeChange: (only: boolean) => void;
  onSkusChange: (skus: string[]) => void;
  onRemove: () => void;
  /** Without the Manage permission. */
  isDisabled?: boolean;
};

const ComponentRow = ({
  component: c,
  onlySelected,
  onModeChange,
  onSkusChange,
  onRemove,
  isDisabled = false,
}: Props) => {
  const intl = useIntl();
  const projectKey = useCustomViewContext((ctx) => ctx.project?.key ?? '');
  const items = c.variants.map((v) => ({ id: v.sku, name: variantLabel(v) }));
  const canRestrict = c.variants.length > 1;

  return (
    <Stack
      direction="row"
      gap="400"
      alignItems="flex-start"
      justifyContent="space-between"
      paddingY="300"
      borderBottomWidth="1px"
      data-testid="bundle-component-row"
    >
      <Stack direction="row" gap="300" alignItems="center" flex="1">
        <Box
          position="relative"
          overflow="hidden"
          bg="neutral.3"
          borderRadius="200"
          flexShrink={0}
          style={{ width: 48, height: 60 }}
          data-testid="bundle-component-thumbnail"
        >
          {c.imageUrl && (
            <Image
              src={c.imageUrl}
              alt=""
              position="absolute"
              inset="0"
              width="100%"
              height="100%"
              objectFit="cover"
            />
          )}
        </Box>
        <Stack direction="row" gap="200" alignItems="center" wrap="wrap">
          <Link href={`/${projectKey}/products/${c.productId}`} target="_blank">
            {c.name}
            <OpenInNew />
          </Link>
          <Badge size={'2xs'}>{c.key}</Badge>
        </Stack>
      </Stack>

      <Stack direction="column" gap="200" flex="1" minWidth="0">
        {canRestrict ? (
          <Stack direction="column" gap="200">
            <Select.Root
              aria-label={intl.formatMessage(messages.variantMode)}
              isDisabled={isDisabled}
              selectedKey={onlySelected ? 'only' : 'all'}
              onSelectionChange={(key) => onModeChange(key === 'only')}
            >
              <Select.Options>
                <Select.Option id="all">
                  {intl.formatMessage(messages.allVariants)}
                </Select.Option>
                <Select.Option id="only">
                  {intl.formatMessage(messages.onlyVariants)}
                </Select.Option>
              </Select.Options>
            </Select.Root>
            {onlySelected && (
              <ComboBox.Root
                aria-label={intl.formatMessage(messages.variantSkus)}
                isDisabled={isDisabled}
                items={items}
                selectionMode="multiple"
                selectedKeys={c.skus}
                onSelectionChange={(keys) => onSkusChange(keys.map(String))}
              >
                <ComboBox.Trigger />
                <ComboBox.Popover>
                  <ComboBox.ListBox>
                    {(item: { id: string; name: string }) => (
                      <ComboBox.Option>{item.name}</ComboBox.Option>
                    )}
                  </ComboBox.ListBox>
                </ComboBox.Popover>
              </ComboBox.Root>
            )}
            {onlySelected && (
              <Text color="fg.subtle">
                {intl.formatMessage(messages.onlySelected, {
                  count: c.skus.length,
                  total: c.variants.length,
                })}
              </Text>
            )}
          </Stack>
        ) : (
          <Text color="fg.subtle">
            {intl.formatMessage(messages.allVariants)}
          </Text>
        )}
      </Stack>

      <IconButton
        variant="ghost"
        size="sm"
        isDisabled={isDisabled}
        aria-label={intl.formatMessage(messages.remove)}
        onPress={onRemove}
      >
        <Delete />
      </IconButton>
    </Stack>
  );
};

export default ComponentRow;
