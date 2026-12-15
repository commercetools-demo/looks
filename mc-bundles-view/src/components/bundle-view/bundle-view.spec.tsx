import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BundleView from './bundle-view';
import {
  createShop,
  price,
  product,
  ignoreActWarnings,
  renderBundles,
  setupFakeShop,
  type FakeShop,
} from '../../test-utils';

const mockShow = jest.fn();
jest.mock('@commercetools-frontend/actions-global', () => ({
  useShowNotification: () => mockShow,
}));

const ref = (id: string) => ({ typeId: 'product', id });
const items = () => [
  product('p1', [price('DE', 1000)]),
  product('p2', [price('DE', 2000)]),
  product('p3', [price('DE', 3000)]),
];

let shop: FakeShop;
const reset = (options: Parameters<typeof createShop>[0] = {}) => {
  shop = createShop({ products: items(), ...options });
};
setupFakeShop(() => shop);
beforeEach(() => {
  mockShow.mockClear();
  reset();
});

const add = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name: `Add: ${name}` }));
const save = () => screen.getByRole('button', { name: 'Save' });
const savePublish = () =>
  screen.getByRole('button', { name: 'Save and publish' });
/** Lets the popover's async positioning finish inside `act`. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
const rows = () => screen.queryAllByTestId('bundle-component-row');

describe('BundleView', () => {
  describe('browsing and adding', () => {
    it('shows the hint and the first browse for an empty bundle', async () => {
      renderBundles(<BundleView />);
      expect(
        await screen.findByText('No components yet. Search a product below.')
      ).toBeTruthy();
      expect(await screen.findByText('Product p1')).toBeTruthy();
    });

    it('lists the saved components in their stored order', async () => {
      reset({
        bundleAttributes: { bundleProducts: [ref('p2'), ref('p1')] },
      });
      renderBundles(<BundleView />);
      await waitFor(() => expect(rows()).toHaveLength(2));
      expect(within(rows()[0]).getByText('Product p2')).toBeTruthy();
      expect(within(rows()[1]).getByText('Product p1')).toBeTruthy();
    });

    it('searches after a pause by the typed text', async () => {
      renderBundles(<BundleView />);
      await screen.findByText('Product p1');
      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search products to add' }),
        'abc'
      );
      await waitFor(() => {
        const last = shop.writes.searches.at(-1);
        expect(JSON.stringify(last.query)).toContain('*abc*');
      });
    });

    it('adds a product once and then shows it as in the bundle', async () => {
      renderBundles(<BundleView />);
      await add('Product p1');
      expect(rows()).toHaveLength(1);
      expect(screen.getByText('In bundle')).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: 'Add: Product p1' })
      ).toBeNull();
    });

    it('removes a component', async () => {
      reset({
        bundleAttributes: { bundleProducts: [ref('p1'), ref('p2')] },
      });
      renderBundles(<BundleView />);
      await waitFor(() => expect(rows()).toHaveLength(2));
      await userEvent.click(
        within(rows()[0]).getByRole('button', { name: 'Remove' })
      );
      expect(rows()).toHaveLength(1);
    });
  });

  describe('validation', () => {
    it('needs two components and disables saving until then', async () => {
      renderBundles(<BundleView />);
      await add('Product p1');
      expect(
        await screen.findByText('A bundle needs at least two products.')
      ).toBeTruthy();
      expect(save()).toBeDisabled();
      expect(savePublish()).toBeDisabled();
      await add('Product p2');
      await waitFor(() => expect(save()).toBeEnabled());
      expect(
        screen.queryByText('A bundle needs at least two products.')
      ).toBeNull();
    });

    it('refuses the bundle itself and another bundle', async () => {
      reset({
        products: [
          product('bundle-1', [], { typeKey: 'bundle' }),
          product('other', [], { typeKey: 'bundle' }),
          product('p1', []),
        ],
      });
      renderBundles(<BundleView />);
      await add('Product bundle-1');
      expect(
        await screen.findByText('A bundle cannot contain itself.')
      ).toBeTruthy();
      await add('Product other');
      expect(
        await screen.findByText('A bundle cannot contain another bundle.')
      ).toBeTruthy();
      expect(save()).toBeDisabled();
    });

    it('treats every configured bundle type as a bundle', async () => {
      reset({
        typeKey: 'gift-set',
        products: [product('g1', [], { typeKey: 'bundle' }), ...items()],
      });
      renderBundles(<BundleView />, {
        environment: { bundleProductTypes: 'bundle,gift-set' },
      });
      await add('Product g1');
      expect(
        await screen.findByText('A bundle cannot contain another bundle.')
      ).toBeTruthy();
    });
  });

  describe('states', () => {
    it('says so for a product of another type', async () => {
      reset({ typeKey: 'item' });
      renderBundles(<BundleView />);
      expect(
        await screen.findByText(
          'This product is not a bundle (product type bundle).'
        )
      ).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    });

    it('says so when the bundle cannot be loaded', async () => {
      shop.failNext = { operation: 'FetchBundle' };
      const error = jest.spyOn(console, 'error').mockImplementation();
      renderBundles(<BundleView />);
      expect(
        await screen.findByText('The bundle could not be loaded.')
      ).toBeTruthy();
      error.mockRestore();
    });
  });

  describe('saving', () => {
    it('saves one staged update with the current version, not published', async () => {
      renderBundles(<BundleView />);
      await add('Product p1');
      await add('Product p2');
      await waitFor(() => expect(save()).toBeEnabled());
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      const [write] = shop.writes.updateProduct;
      expect(write.version).toBe(7);
      expect(write.actions).toEqual([
        {
          setAttributeInAllVariants: {
            name: 'bundleProducts',
            value: JSON.stringify([ref('p1'), ref('p2')]),
            staged: true,
          },
        },
      ]);
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({ kind: 'success', text: 'Saved.' })
        )
      );
      // Reloaded: the saved state has no unsaved changes.
      await waitFor(() => expect(save()).toBeDisabled());
      expect(rows()).toHaveLength(2);
    });

    it('also publishes with "Save and publish"', async () => {
      renderBundles(<BundleView />);
      await add('Product p1');
      await add('Product p2');
      await waitFor(() => expect(savePublish()).toBeEnabled());
      await userEvent.click(savePublish());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      expect(shop.writes.updateProduct[0].actions).toContainEqual({
        publish: { scope: 'All' },
      });
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({ text: 'Saved and published.' })
        )
      );
    });

    it('writes only the attribute that changed', async () => {
      reset({
        bundleAttributes: {
          bundleProducts: [ref('p1'), ref('p2')],
          bundleSkus: [],
        },
      });
      renderBundles(<BundleView />);
      await waitFor(() => expect(rows()).toHaveLength(2));
      await add('Product p3');
      await waitFor(() => expect(save()).toBeEnabled());
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      expect(
        shop.writes.updateProduct[0].actions.map(
          (a) => a.setAttributeInAllVariants.name
        )
      ).toEqual(['bundleProducts']);
    });

    it('makes no call when the edit leaves nothing changed', async () => {
      reset({
        bundleAttributes: { bundleProducts: [ref('p1'), ref('p2')] },
      });
      renderBundles(<BundleView />);
      await waitFor(() => expect(rows()).toHaveLength(2));
      await add('Product p3');
      await userEvent.click(
        within(rows()[2]).getByRole('button', { name: 'Remove' })
      );
      await waitFor(() => expect(save()).toBeEnabled());
      await userEvent.click(save());
      await waitFor(() => expect(save()).toBeDisabled());
      expect(shop.writes.updateProduct).toHaveLength(0);
    });

    it('names the failed operation and keeps the changes on an error', async () => {
      renderBundles(<BundleView />);
      await add('Product p1');
      await add('Product p2');
      await waitFor(() => expect(save()).toBeEnabled());
      shop.failNext = { operation: 'UpdateBundle' };
      await userEvent.click(save());
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({
            kind: 'error',
            text: expect.stringContaining('Saving the components failed.'),
          })
        )
      );
      expect(shop.writes.updateProduct).toHaveLength(0);
      expect(rows()).toHaveLength(2);
      expect(save()).toBeEnabled();
    });

    it('tells the user to reload on a version conflict, without a retry', async () => {
      renderBundles(<BundleView />);
      await add('Product p1');
      await add('Product p2');
      await waitFor(() => expect(save()).toBeEnabled());
      shop.failNext = { operation: 'UpdateBundle', conflict: true };
      await userEvent.click(save());
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({
            text: expect.stringContaining('Reload the page and try again.'),
          })
        )
      );
      expect(shop.writes.updateProduct).toHaveLength(0);
    });
  });

  describe('without the Manage permission', () => {
    it('disables every control that changes something, and hides none', async () => {
      reset({
        bundleAttributes: { bundleProducts: [ref('p1'), ref('p2')] },
      });
      renderBundles(<BundleView />, { canManage: false });
      await waitFor(() => expect(rows()).toHaveLength(2));
      expect(
        screen.getByText('You need the Manage permission to change this.')
      ).toBeTruthy();
      expect(save()).toBeDisabled();
      expect(savePublish()).toBeDisabled();
      for (const row of rows())
        expect(
          within(row).getByRole('button', { name: 'Remove' })
        ).toBeDisabled();
      expect(
        await screen.findByRole('button', { name: 'Add: Product p3' })
      ).toBeDisabled();
    });
  });

  describe('variant restriction', () => {
    let restore: () => void;
    beforeEach(() => {
      restore = ignoreActWarnings();
    });
    afterEach(() => restore());
    const multi = () =>
      product('m1', [price('DE', 500)], {
        variants: [
          { sku: 'm1-30', attributes: { size: '30 ml' }, prices: [] },
          { sku: 'm1-50', attributes: { size: '50 ml' }, prices: [] },
          { sku: 'm1-100', attributes: { size: '100 ml' }, prices: [] },
        ],
      });
    const only = async () => {
      await userEvent.click(
        await screen.findByRole('button', {
          name: /Which variants are included/,
        })
      );
      await userEvent.click(
        await screen.findByRole('option', {
          name: 'Only the following variants:',
        })
      );
    };
    const pick = async (label: string) => {
      const box = await screen.findByRole('combobox', {
        name: 'Included variants (SKU)',
      });
      box.focus();
      await userEvent.keyboard('{ArrowDown}');
      await settle();
      await userEvent.click(await screen.findByRole('option', { name: label }));
      await settle();
    };

    it('asks for a variant while "only the following" has none', async () => {
      reset({ products: [multi(), ...items()] });
      renderBundles(<BundleView />);
      await add('Product m1');
      await add('Product p1');
      await only();
      expect(
        await screen.findByText(
          'Pick at least one variant, or choose all variants.'
        )
      ).toBeTruthy();
      expect(save()).toBeDisabled();
    });

    it('stores the picked SKUs, labelled by attribute and SKU', async () => {
      reset({ products: [multi(), ...items()] });
      renderBundles(<BundleView />);
      await add('Product m1');
      await add('Product p1');
      await only();
      await pick('50 ml · m1-50');
      expect(await screen.findByText('1 of 3 variants')).toBeTruthy();
      await waitFor(() => expect(save()).toBeEnabled());
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      const written = Object.fromEntries(
        shop.writes.updateProduct[0].actions.map((a) => [
          a.setAttributeInAllVariants.name,
          JSON.parse(a.setAttributeInAllVariants.value),
        ])
      );
      expect(written.bundleSkus).toEqual(['m1-50']);
    });

    it('stores a selection of every variant as no restriction', async () => {
      reset({ products: [multi(), ...items()] });
      renderBundles(<BundleView />);
      await add('Product m1');
      await add('Product p1');
      await only();
      await pick('30 ml · m1-30');
      await pick('50 ml · m1-50');
      await pick('100 ml · m1-100');
      await waitFor(() => expect(save()).toBeEnabled());
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      expect(
        shop.writes.updateProduct[0].actions.map(
          (a) => a.setAttributeInAllVariants.name
        )
      ).toEqual(['bundleProducts']);
    });

    it('clears the selection when switching back to all variants', async () => {
      reset({
        products: [multi(), ...items()],
        bundleAttributes: {
          bundleProducts: [ref('m1'), ref('p1')],
          bundleSkus: ['m1-50'],
        },
      });
      renderBundles(<BundleView />);
      expect(await screen.findByText('1 of 3 variants')).toBeTruthy();
      await userEvent.click(
        screen.getByRole('button', { name: /Which variants are included/ })
      );
      await userEvent.click(
        await screen.findByRole('option', { name: 'All variants' })
      );
      await waitFor(() => expect(save()).toBeEnabled());
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      const [action] = shop.writes.updateProduct[0].actions;
      expect(action.setAttributeInAllVariants.name).toBe('bundleSkus');
      expect(JSON.parse(action.setAttributeInAllVariants.value)).toEqual([]);
    });

    it('ignores saved SKUs that belong to another product', async () => {
      reset({
        bundleAttributes: {
          bundleProducts: [ref('p1'), ref('p2')],
          bundleSkus: ['p2-sku', 'not-a-sku'],
        },
      });
      renderBundles(<BundleView />);
      await waitFor(() => expect(rows()).toHaveLength(2));
      // p1 stays unrestricted: it has one variant, so no "x of y" summary appears for it.
      expect(screen.queryByText(/of 1 variants/)).toBeNull();
    });
  });
});
