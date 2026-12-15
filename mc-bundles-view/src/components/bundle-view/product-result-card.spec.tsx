import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { NimbusProvider } from '@commercetools/nimbus';
import ProductResultCard from './product-result-card';

const product = {
  productId: 'p1',
  key: 'g1',
  name: 'Birke Öl',
  imageUrl: 'https://assets.example.com/a.jpg',
  variants: [{ sku: 'g1', attributes: ['100 ml'] }],
  skus: [],
};

describe('ProductResultCard', () => {
  it('shows the product image', () => {
    render(
      <IntlProvider locale="en">
        <NimbusProvider>
          <ProductResultCard
            product={product}
            inBundle={false}
            onAdd={() => undefined}
          />
        </NimbusProvider>
      </IntlProvider>
    );
    // The image is decorative (empty alt), so its role is "presentation".
    const img = screen.getByRole('presentation');
    expect(img.getAttribute('src')).toBe('https://assets.example.com/a.jpg');
    expect(screen.queryByText('No image')).toBeNull();
    expect(screen.getByText('100 ml · g1')).toBeTruthy();
  });
});
