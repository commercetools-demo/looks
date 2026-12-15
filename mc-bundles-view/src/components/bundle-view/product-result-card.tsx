/**
 * One search result as a tile, as in the Looks app: image (4:5), name, variant chips and the
 * add action ("In bundle" once it is part of it).
 */
import { useIntl } from 'react-intl';
import {
  Badge,
  Box,
  Button,
  Card,
  Flex,
  Icon,
  Image,
  Stack,
  Text,
} from '@commercetools/nimbus';
import { Add, Check } from '@commercetools/nimbus-icons';
import { variantLabel, type BundleComponent } from '../../domain/bundle';
import messages from './messages';

const MAX_CHIPS = 6;

type Props = {
  product: BundleComponent;
  inBundle: boolean;
  onAdd: () => void;
  /** Without the Manage permission. */
  isDisabled?: boolean;
};

const ProductResultCard = ({
  product,
  inBundle,
  onAdd,
  isDisabled = false,
}: Props) => {
  const intl = useIntl();
  const chips = product.variants.slice(0, MAX_CHIPS);
  const more = product.variants.length - chips.length;
  return (
    <Card.Root
      minWidth={0}
      width="100%"
      height="100%"
      overflow="hidden"
      p="0"
      gap="0"
      display="flex"
      flexDirection="column"
    >
      <Box
        position="relative"
        overflow="hidden"
        bg="neutral.3"
        width="100%"
        flexShrink={0}
        style={{ aspectRatio: '4 / 5' }}
      >
        {product.imageUrl ? (
          // The tile is a flex item with overflow hidden: without width and flexShrink 0 it collapses to height 0.
          <div>
            <Image
              src={product.imageUrl}
              alt=""
              position="absolute"
              inset="0"
              width="100%"
              height="100%"
              objectFit="cover"
            />
          </div>
        ) : (
          <Flex
            position="absolute"
            inset="0"
            alignItems="center"
            justifyContent="center"
            p="100"
          >
            <Text fontSize="300" color="neutral.11" textAlign="center">
              {intl.formatMessage(messages.imageMissing)}
            </Text>
          </Flex>
        )}
      </Box>
      <Card.Body
        p="0"
        flex="1"
        minWidth={0}
        display="flex"
        flexDirection="column"
      >
        <Stack gap="200" p="250" flex="1" minWidth={0}>
          <Box minWidth={0}>
            <Text fontWeight="500" truncate title={product.name}>
              {product.name}
            </Text>
            <Text
              fontSize="300"
              color="neutral.11"
              truncate
              title={product.key}
            >
              {product.key}
            </Text>
          </Box>
          <Flex wrap="wrap" gap="100">
            {chips.map((v) => (
              <Badge key={v.sku} size={'2xs'}>
                {variantLabel(v)}
              </Badge>
            ))}
            {more > 0 && (
              <Text fontSize="300" color="neutral.11">
                +{more}
              </Text>
            )}
          </Flex>
          <Box flex="1" />
          {inBundle ? (
            <Flex
              alignItems="center"
              justifyContent="center"
              gap="100"
              height="32px"
              color="positive.11"
              fontWeight="500"
            >
              <Icon size="2xs">
                <Check />
              </Icon>
              {intl.formatMessage(messages.added)}
            </Flex>
          ) : (
            <Button
              size="xs"
              variant="outline"
              aria-label={`${intl.formatMessage(messages.add)}: ${
                product.name
              }`}
              isDisabled={isDisabled}
              onPress={onAdd}
            >
              <Icon size="2xs">
                <Add />
              </Icon>
              {intl.formatMessage(messages.add)}
            </Button>
          )}
        </Stack>
      </Card.Body>
    </Card.Root>
  );
};

export default ProductResultCard;
