import { ReactNode } from 'react';

import { getThemeBlock } from '@/core/theme';
import {
  Footer as FooterType,
  Header as HeaderType,
} from '@/shared/types/blocks/landing';

export default async function LandingLayout({
  children,
  header,
  footer,
}: {
  children: ReactNode;
  header: HeaderType;
  footer: FooterType;
}) {
  const Header = await getThemeBlock('header');
  const Footer = await getThemeBlock('footer');

  return (
    <div className="estimate-landing min-h-screen w-full font-[system-ui,sans-serif] [--primary:#115e59] [--ring:#0f766e] dark:[--primary:#99f6e4] dark:[--ring:#5eead4]">
      <Header header={header} />
      {children}
      <Footer footer={footer} />
    </div>
  );
}
