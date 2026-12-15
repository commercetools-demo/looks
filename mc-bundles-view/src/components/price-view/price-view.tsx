/** Price a bundle per country: new price, percentage below the component sum, or a rebate. */
import { useMemo, useState, type ReactNode } from 'react';
import { useIntl } from 'react-intl';
import { useCustomViewContext } from '@commercetools-frontend/application-shell-connectors';
import {
  Button,
  DefaultPage,
  LoadingSpinner,
  Stack,
  Table,
  Text,
  TextInput,
} from '@commercetools/nimbus';
import {
  savingPercent,
  targetPrice,
  validateTarget,
  type PriceMode,
} from '../../domain/pricing';
import { useBundlePricing, type PriceRow } from '../../hooks/use-pricing';
import { useCanManage } from '../../hooks/use-can-manage';
import commonMessages from '../common/messages';
import StatePage from '../common-page';
import messages from './messages';

const money = (cent: number, currency: string, fd: number, locale: string) =>
  new Intl.NumberFormat(locale || 'en', {
    style: 'currency',
    currency,
    minimumFractionDigits: fd,
  }).format(cent / 10 ** fd);

const cellKey = (r: PriceRow) => `${r.country}/${r.currency}`;

/** Parsed input: minor units for an amount, the percentage otherwise. */
const parse = (mode: PriceMode, text: string, fd: number): number => {
  const n = Number(text.trim().replace(',', '.'));
  if (text.trim() === '' || !Number.isFinite(n)) return NaN;
  return mode === 'amount' ? Math.round(n * 10 ** fd) : n;
};

const PriceView = () => {
  const intl = useIntl();
  const hostUrl = useCustomViewContext((c) => c.hostUrl);
  const locale = useCustomViewContext((c) => c.dataLocale ?? 'en');
  const p = useBundlePricing(hostUrl);
  const canManage = useCanManage();
  const [mode, setMode] = useState<PriceMode>('amount');
  const [inputs, setInputs] = useState<Record<string, string>>({});

  const evaluated = useMemo(
    () =>
      p.rows.map((row) => {
        const text = inputs[cellKey(row)] ?? '';
        const fd = row.price.value.fractionDigits;
        const value = parse(mode, text, fd);
        const touched = text.trim() !== '';
        let error: string | undefined;
        if (touched && row.sum !== undefined) {
          error = validateTarget(mode, value, row.sum);
          if (!error && mode === 'discount' && row.conflicts.length)
            error = 'conflict';
        }
        return { row, text, value, touched, error, fd };
      }),
    [p.rows, inputs, mode]
  );
  const edits = evaluated.filter(
    (e) => e.touched && !e.error && e.row.sum !== undefined
  );
  const canSave =
    canManage &&
    edits.length > 0 &&
    evaluated.every((e) => !e.error) &&
    !p.saving;

  const submit = (publish: boolean) =>
    p
      .save(
        mode,
        edits.map((e) => ({
          country: e.row.country,
          currency: e.row.currency,
          value: e.value,
        })),
        publish
      )
      .then((saved) => {
        // A failed product update keeps the inputs so the user can try again.
        if (saved) setInputs({});
      });

  const title = intl.formatMessage(messages.title);
  const state = (node: ReactNode) => (
    <StatePage title={title}>{node}</StatePage>
  );
  if (p.loading) return state(<LoadingSpinner aria-label={title} />);
  if (p.error || p.missingProduct)
    return state(<Text>{intl.formatMessage(messages.loadFailed)}</Text>);
  if (!p.isBundle)
    return state(
      <Text>
        {intl.formatMessage(messages.notBundle, {
          types: p.productTypes.join(', '),
        })}
      </Text>
    );
  if (!p.hasComponents)
    return state(<Text>{intl.formatMessage(messages.noComponents)}</Text>);

  const modes: [PriceMode, keyof typeof messages][] = [
    ['amount', 'modeAmount'],
    ['percent', 'modePercent'],
    ['discount', 'modeDiscount'],
  ];

  return (
    <DefaultPage.Root>
      <DefaultPage.Header>
        <DefaultPage.Title>{title}</DefaultPage.Title>
        <DefaultPage.Subtitle>
          {intl.formatMessage(messages.subtitle)}
        </DefaultPage.Subtitle>
        <DefaultPage.Actions>
          <Button
            isDisabled={!canSave}
            onPress={() => submit(false)}
            variant="solid"
            colorPalette="primary"
          >
            {intl.formatMessage(messages.save)}
          </Button>
          <Button
            variant="outline"
            isDisabled={!canSave}
            onPress={() => submit(true)}
          >
            {intl.formatMessage(messages.savePublish)}
          </Button>
        </DefaultPage.Actions>
      </DefaultPage.Header>
      <DefaultPage.Content>
        {!canManage && (
          <Text color="fg.subtle" paddingX="400">
            {intl.formatMessage(commonMessages.noPermission)}
          </Text>
        )}
        <Stack direction="column" gap="400" padding="400">
          <Stack direction="row" gap="200">
            {modes.map(([m, label]) => (
              <Button
                key={m}
                size="sm"
                isDisabled={!canManage}
                variant={mode === m ? 'solid' : 'outline'}
                onPress={() => {
                  setMode(m);
                  setInputs({});
                }}
              >
                {intl.formatMessage(messages[label])}
              </Button>
            ))}
          </Stack>

          {p.rows.length === 0 ? (
            <Text color="fg.subtle">{intl.formatMessage(messages.empty)}</Text>
          ) : (
            <Table.Root
              aria-label={intl.formatMessage(messages.title)}
              size="sm"
            >
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader>
                    {intl.formatMessage(messages.columnCountry)}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="end">
                    {intl.formatMessage(messages.columnSum)}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="end">
                    {intl.formatMessage(messages.columnPrice)}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader>
                    {intl.formatMessage(messages.columnRebate)}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader>
                    {intl.formatMessage(messages.columnInput)}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader>
                    {intl.formatMessage(messages.columnPreview)}
                  </Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {evaluated.map(({ row, text, value, touched, error, fd }) => {
                  const hasSum = row.sum !== undefined;
                  const own = row.ownDiscount?.permyriad;
                  const other = row.conflicts[0];
                  const result =
                    touched && hasSum && !error
                      ? targetPrice(mode, value, row.sum as number)
                      : undefined;
                  return (
                    <Table.Row key={cellKey(row)}>
                      <Table.Cell>
                        {row.country} · {row.currency}
                      </Table.Cell>
                      <Table.Cell textAlign="end">
                        {hasSum
                          ? money(row.sum as number, row.currency, fd, locale)
                          : intl.formatMessage(messages.noSum)}
                      </Table.Cell>
                      <Table.Cell textAlign="end">
                        {money(
                          row.price.value.centAmount,
                          row.currency,
                          fd,
                          locale
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        {own
                          ? intl.formatMessage(messages.ownRebate, {
                              percent: own / 100,
                            })
                          : other
                          ? intl.formatMessage(messages.otherRebate, {
                              percent: (other.permyriad ?? 0) / 100,
                              key: other.key ?? other.id,
                            })
                          : intl.formatMessage(messages.noRebate)}
                      </Table.Cell>
                      <Table.Cell>
                        <TextInput
                          aria-label={`${row.country} ${intl.formatMessage(
                            messages.columnInput
                          )}`}
                          isDisabled={!hasSum || !canManage}
                          value={text}
                          onChange={(v: string) =>
                            setInputs((prev) => ({
                              ...prev,
                              [cellKey(row)]: v,
                            }))
                          }
                        />
                      </Table.Cell>
                      <Table.Cell>
                        {error ? (
                          <Text color="critical.11">
                            {intl.formatMessage(
                              messages[
                                `error.${error}` as keyof typeof messages
                              ]
                            )}
                            {error === 'conflict' && other
                              ? ` (${other.key ?? other.id})`
                              : ''}
                          </Text>
                        ) : result ? (
                          intl.formatMessage(messages.preview, {
                            price: money(
                              result.finalPrice,
                              row.currency,
                              fd,
                              locale
                            ),
                            percent: savingPercent(
                              row.sum as number,
                              result.finalPrice
                            ),
                          })
                        ) : null}
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Root>
          )}
        </Stack>
      </DefaultPage.Content>
    </DefaultPage.Root>
  );
};
PriceView.displayName = 'PriceView';

export default PriceView;
