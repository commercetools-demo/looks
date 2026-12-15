import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PriceView from './price-view';
import type { DiscountRaw } from '../../domain/pricing';
import {
  createShop,
  price,
  product,
  renderBundles,
  setupFakeShop,
  type FakeShop,
} from '../../test-utils';

const mockShow = jest.fn();
jest.mock('@commercetools-frontend/actions-global', () => ({
  useShowNotification: () => mockShow,
}));

const ref = (id: string) => ({ typeId: 'product', id });
const ownKey = 'bundle-bundle-sku-DE';
const ownDiscount = (extra: Partial<DiscountRaw> = {}): DiscountRaw => ({
  id: 'own-1',
  version: 4,
  key: ownKey,
  predicate: 'country = "DE" and sku in ("bundle-sku")',
  sortOrder: '0.0001',
  isActive: true,
  permyriad: 1000,
  ...extra,
});
const foreignDiscount = (extra: Partial<DiscountRaw> = {}): DiscountRaw => ({
  id: 'foreign-1',
  version: 1,
  key: 'summer-sale',
  predicate: 'sku in ("bundle-sku")',
  sortOrder: '0.1',
  isActive: true,
  permyriad: 500,
  ...extra,
});

let shop: FakeShop;
const reset = (options: Parameters<typeof createShop>[0] = {}) => {
  shop = createShop({
    bundleAttributes: { bundleProducts: [ref('p1'), ref('p2')] },
    products: [
      // DE sum 30.00; the second component has no AT price.
      product('p1', [price('DE', 1000), price('AT', 900)]),
      product('p2', [price('DE', 2000)]),
    ],
    bundlePrices: [
      price('DE', 2500, { id: 'price-de', key: 'de-eur' }),
      price('AT', 2400, { id: 'price-at' }),
      // None of these is a plain price with a country: they are not rows.
      price('FR', 2000, { customerGroupRef: { id: 'cg' } }),
      price('IT', 2000, { channelRef: { id: 'ch' } }),
      price('ES', 2000, { validFrom: '2999-01-01T00:00:00.000Z' }),
      price('PT', 2000, { validUntil: '2000-01-01T00:00:00.000Z' }),
      { ...price('NL', 2000), country: null },
    ],
    ...options,
  });
};
setupFakeShop(() => shop);
beforeEach(() => {
  mockShow.mockClear();
  reset();
});

const view = (canManage = true) =>
  renderBundles(<PriceView />, { prices: true, canManage });
const input = (country: string) =>
  screen.findByRole('textbox', { name: `${country} New value` });
const type = async (country: string, text: string) =>
  userEvent.type(await input(country), text);
const mode = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }));
const save = () => screen.getByRole('button', { name: 'Save' });
const savePublish = () =>
  screen.getByRole('button', { name: 'Save and publish' });
const changePrices = () =>
  shop.writes.updateProduct.flatMap((w) =>
    w.actions.filter((a) => a.changePrice)
  );

describe('PriceView', () => {
  describe('rows and sums', () => {
    it('shows one row per plain list price with a country, by country', async () => {
      view();
      await input('DE');
      const countries = screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent?.slice(0, 8));
      expect(countries).toEqual(['AT · EUR', 'DE · EUR']);
    });

    it('shows the sum of the components and the current price', async () => {
      view();
      await input('DE');
      const row = screen.getByRole('row', { name: /DE · EUR/ });
      expect(row.textContent).toContain('€30.00');
      expect(row.textContent).toContain('€25.00');
    });

    it('disables the row of a country where a component has no price', async () => {
      view();
      const at = await input('AT');
      expect(at).toBeDisabled();
      expect(screen.getByText('A component has no price here')).toBeTruthy();
      expect(await input('DE')).toBeEnabled();
    });
  });

  describe('modes and validation', () => {
    it('previews a new price with the saving against the sum', async () => {
      view();
      await type('DE', '19,9');
      expect(await screen.findByText('€19.90 (−33.7 %)')).toBeTruthy();
      expect(save()).toBeEnabled();
    });

    it('previews a percentage below the sum', async () => {
      view();
      await mode('New price, % below sum');
      await type('DE', '10');
      expect(await screen.findByText('€27.00 (−10 %)')).toBeTruthy();
    });

    it.each([
      ['amount', 'abc', 'Enter a number'],
      ['amount', '0', 'Price must be above 0'],
      ['amount', '30', 'Must be below the sum'],
      ['amount', '45,5', 'Must be below the sum'],
      ['New price, % below sum', '0', 'Percentage between 0 and 100'],
      ['New price, % below sum', '100', 'Percentage between 0 and 100'],
    ])('refuses %s "%s" with "%s"', async (modeName, text, message) => {
      view();
      if (modeName !== 'amount') await mode(modeName);
      await type('DE', text);
      expect(await screen.findByText(message)).toBeTruthy();
      expect(save()).toBeDisabled();
      expect(savePublish()).toBeDisabled();
    });

    it('clears the inputs when the mode changes', async () => {
      view();
      await type('DE', '19');
      await mode('New price, % below sum');
      expect(await input('DE')).toHaveValue('');
      expect(save()).toBeDisabled();
    });
  });

  describe('saving prices', () => {
    it('changes only the amount of the edited price and keeps the rest', async () => {
      view();
      await type('DE', '19,9');
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      const [write] = shop.writes.updateProduct;
      expect(write.version).toBe(7);
      expect(write.actions).toEqual([
        {
          changePrice: {
            priceId: 'price-de',
            staged: true,
            price: {
              value: {
                centPrecision: {
                  currencyCode: 'EUR',
                  centAmount: 1990,
                  fractionDigits: 2,
                },
              },
              key: 'de-eur',
              country: 'DE',
            },
          },
        },
      ]);
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({ kind: 'success', text: 'Saved.' })
        )
      );
      // Reloaded: the new price is the current one, the input is empty.
      await waitFor(async () =>
        expect(
          screen.getByRole('row', { name: /DE · EUR/ }).textContent
        ).toContain('€19.90')
      );
      expect(await input('DE')).toHaveValue('');
    });

    it('also publishes with "Save and publish"', async () => {
      view();
      await type('DE', '20');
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

    it('does not send a price that already has the target amount', async () => {
      view();
      await type('DE', '25');
      await userEvent.click(save());
      await waitFor(() => expect(save()).toBeDisabled());
      expect(shop.writes.updateProduct).toHaveLength(0);
      expect(changePrices()).toHaveLength(0);
    });

    it('keeps the inputs and names the operation when the update fails', async () => {
      view();
      await type('DE', '20');
      shop.failNext = { operation: 'UpdateBundlePrices' };
      await userEvent.click(save());
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({
            kind: 'error',
            text: expect.stringContaining('Saving the prices failed.'),
          })
        )
      );
      expect(await input('DE')).toHaveValue('20');
      expect(shop.writes.createDiscount).toHaveLength(0);
    });
  });

  describe('rebate', () => {
    it('creates one discount per SKU and country and sets the list price to the sum', async () => {
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.createDiscount).toHaveLength(1));
      expect(shop.writes.createDiscount[0]).toEqual({
        key: ownKey,
        name: [{ locale: 'en', value: 'Bundle bundle-sku DE' }],
        description: [{ locale: 'en', value: 'Bundle bundle-sku DE' }],
        predicate: 'country = "DE" and sku in ("bundle-sku")',
        sortOrder: '0.0001',
        isActive: true,
        value: { relative: { permyriad: 1000 } },
      });
      // The list price becomes the sum; the discount carries the rest.
      expect(
        changePrices()[0].changePrice.price.value.centPrecision.centAmount
      ).toBe(3000);
      // The product is written before the discount.
      expect(shop.writes.updateProduct).toHaveLength(1);
    });

    it('shows its own rebate and a foreign one in the rebate column', async () => {
      reset({
        discounts: [
          ownDiscount(),
          foreignDiscount({
            predicate: 'country = "AT" and sku in ("bundle-sku")',
          }),
        ],
      });
      view();
      await input('DE');
      expect(
        screen.getByRole('row', { name: /DE · EUR/ }).textContent
      ).toContain('10 % (this view)');
      expect(
        screen.getByRole('row', { name: /AT · EUR/ }).textContent
      ).toContain('5 % (summer-sale)');
    });

    it('refuses a rebate while another active discount names the SKU', async () => {
      reset({ discounts: [foreignDiscount()] });
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      expect(
        await screen.findByText(
          /Another discount already applies \(summer-sale\)/
        )
      ).toBeTruthy();
      expect(save()).toBeDisabled();
    });

    it('does not treat an inactive discount as a conflict', async () => {
      reset({ discounts: [foreignDiscount({ isActive: false })] });
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      expect(await screen.findByText('€27.00 (−10 %)')).toBeTruthy();
      expect(save()).toBeEnabled();
    });

    it('updates its own discount instead of creating a second one', async () => {
      reset({ discounts: [ownDiscount()] });
      view();
      await mode('Rebate on the sum');
      await type('DE', '12');
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateDiscount).toHaveLength(1));
      expect(shop.writes.createDiscount).toHaveLength(0);
      expect(shop.writes.updateDiscount[0]).toEqual({
        id: 'own-1',
        version: 4,
        actions: [
          { changeValue: { value: { relative: { permyriad: 1200 } } } },
        ],
      });
    });

    it('writes nothing for an unchanged rebate', async () => {
      reset({
        discounts: [ownDiscount()],
        bundlePrices: [price('DE', 3000, { id: 'price-de' })],
      });
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      await userEvent.click(save());
      await waitFor(() => expect(save()).toBeDisabled());
      expect(shop.writes.updateDiscount).toHaveLength(0);
      expect(shop.writes.createDiscount).toHaveLength(0);
      expect(shop.writes.updateProduct).toHaveLength(0);
    });

    it('switches its rebate on again instead of creating a duplicate key', async () => {
      reset({ discounts: [ownDiscount({ isActive: false })] });
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateDiscount).toHaveLength(1));
      expect(shop.writes.createDiscount).toHaveLength(0);
      expect(shop.writes.updateDiscount[0].actions).toEqual([
        { changeIsActive: { isActive: true } },
      ]);
    });

    it.each(['amount', 'New price, % below sum'])(
      'switches its rebate off when saving a price in mode %s',
      async (modeName) => {
        reset({
          discounts: [
            ownDiscount(),
            foreignDiscount({
              id: 'f2',
              predicate: 'country = "AT" and sku in ("bundle-sku")',
            }),
          ],
        });
        view();
        if (modeName !== 'amount') await mode(modeName);
        await type('DE', modeName === 'amount' ? '20' : '20');
        await userEvent.click(save());
        await waitFor(() => expect(shop.writes.updateDiscount).toHaveLength(1));
        expect(shop.writes.updateDiscount[0].actions).toEqual([
          { changeIsActive: { isActive: false } },
        ]);
        expect(shop.discounts.find((d) => d.id === 'f2')?.isActive).toBe(true);
      }
    );

    it('never changes a foreign discount', async () => {
      reset({
        discounts: [
          foreignDiscount({
            predicate: 'country = "AT" and sku in ("bundle-sku")',
          }),
        ],
      });
      view();
      await type('DE', '20');
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      expect(shop.writes.updateDiscount).toHaveLength(0);
      expect(shop.writes.createDiscount).toHaveLength(0);
    });

    it('writes no rebate when the product update fails', async () => {
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      shop.failNext = { operation: 'UpdateBundlePrices' };
      await userEvent.click(save());
      await waitFor(() => expect(mockShow).toHaveBeenCalled());
      expect(shop.writes.createDiscount).toHaveLength(0);
    });

    it('says the prices were saved when the rebate write fails afterwards', async () => {
      view();
      await mode('Rebate on the sum');
      await type('DE', '10');
      shop.failNext = { operation: 'CreateBundleDiscount' };
      await userEvent.click(save());
      await waitFor(() => expect(shop.writes.updateProduct).toHaveLength(1));
      await waitFor(() =>
        expect(mockShow).toHaveBeenCalledWith(
          expect.objectContaining({
            text: expect.stringContaining('Creating the rebate failed.'),
          })
        )
      );
      expect(mockShow).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining('The prices were saved'),
        })
      );
    });
  });

  describe('states', () => {
    it('says so for a product of another type', async () => {
      reset({ typeKey: 'item' });
      view();
      expect(
        await screen.findByText(
          'This product is not a bundle (product type bundle).'
        )
      ).toBeTruthy();
    });

    it('asks to assign the components first', async () => {
      reset({ bundleAttributes: {} });
      view();
      expect(
        await screen.findByText(
          'Assign the components first (Bundle components on the product page).'
        )
      ).toBeTruthy();
    });

    it('says when the bundle has no list price with a country', async () => {
      reset({ bundlePrices: [] });
      view();
      expect(
        await screen.findByText(
          'This bundle has no list prices with a country.'
        )
      ).toBeTruthy();
    });

    it('says so when the prices cannot be loaded', async () => {
      shop.failNext = { operation: 'FetchBundlePricing' };
      const error = jest.spyOn(console, 'error').mockImplementation();
      view();
      expect(
        await screen.findByText('The prices could not be loaded.')
      ).toBeTruthy();
      error.mockRestore();
    });
  });

  describe('without the Manage permission', () => {
    it('disables the modes, the inputs and both save buttons', async () => {
      view(false);
      expect(await input('DE')).toBeDisabled();
      expect(
        screen.getByText('You need the Manage permission to change this.')
      ).toBeTruthy();
      for (const name of [
        'New price',
        'New price, % below sum',
        'Rebate on the sum',
      ])
        expect(screen.getByRole('button', { name })).toBeDisabled();
      expect(save()).toBeDisabled();
      expect(savePublish()).toBeDisabled();
    });
  });
});
