/** A titled default page around a single message: loading, error and "not a bundle" states. */
import type { ReactNode } from 'react';
import { DefaultPage } from '@commercetools/nimbus';

const StatePage = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <DefaultPage.Root>
    <DefaultPage.Header>
      <DefaultPage.Title>{title}</DefaultPage.Title>
    </DefaultPage.Header>
    <DefaultPage.Content>{children}</DefaultPage.Content>
  </DefaultPage.Root>
);

export default StatePage;
