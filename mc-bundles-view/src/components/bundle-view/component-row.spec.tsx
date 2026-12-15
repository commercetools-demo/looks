import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BundleComponent } from '../../domain/bundle';
import { renderBundles } from '../../test-utils';
import ComponentRow from './component-row';

const component = (
  variants: BundleComponent['variants'],
  skus: string[] = []
): BundleComponent => ({
  productId: 'p1',
  key: 'k1',
  name: 'Birke Öl',
  variants,
  skus,
});

const three = [
  { sku: 'a-30', attributes: ['30 ml'] },
  { sku: 'a-50', attributes: ['50 ml'] },
  { sku: 'a-100' },
];

const renderRow = (
  c: BundleComponent,
  props: Partial<Parameters<typeof ComponentRow>[0]> = {}
) =>
  renderBundles(
    <ComponentRow
      component={c}
      onlySelected={c.skus.length > 0}
      onModeChange={jest.fn()}
      onSkusChange={jest.fn()}
      onRemove={jest.fn()}
      {...props}
    />
  );

describe('ComponentRow', () => {
  it('offers no choice for a component with a single variant', () => {
    renderRow(component([{ sku: 'only' }]));
    expect(screen.getByText('All variants')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Which variants are included/ })
    ).toBeNull();
  });

  it('links the product to its page in the project', () => {
    renderRow(component([{ sku: 'only' }]));
    const link = screen.getByRole('link', { name: /Birke Öl/ });
    expect(link.getAttribute('href')).toBe('/my-project/products/p1');
    expect(screen.getByText('k1')).toBeTruthy();
  });

  it('offers all or only some variants for a component with several', async () => {
    const onModeChange = jest.fn();
    renderRow(component(three), { onModeChange });
    await userEvent.click(
      screen.getByRole('button', { name: /Which variants are included/ })
    );
    await userEvent.click(
      await screen.findByRole('option', {
        name: 'Only the following variants:',
      })
    );
    expect(onModeChange).toHaveBeenCalledWith(true);
  });

  it('shows how many of the variants are selected', async () => {
    renderRow(component(three, ['a-30', 'a-50']), { onlySelected: true });
    expect(await screen.findByText('2 of 3 variants')).toBeTruthy();
    expect(
      await screen.findByRole('combobox', { name: 'Included variants (SKU)' })
    ).toBeTruthy();
  });

  it('removes the component', async () => {
    const onRemove = jest.fn();
    renderRow(component(three), { onRemove });
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalled();
  });

  it('disables every control without the Manage permission', async () => {
    renderRow(component(three, ['a-30']), {
      onlySelected: true,
      isDisabled: true,
    });
    expect(await screen.findByText('1 of 3 variants')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Which variants are included/ })
    ).toBeDisabled();
  });
});
