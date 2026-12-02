import { envConfigs } from '@/config';
import {
  BrandLogo,
  LocaleSelector,
  ThemeToggler,
} from '@/shared/blocks/common';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr] gap-12 px-4 pt-4 pb-12 [--p-field-text:var(--foreground)] dark:[--p-field-text:#fff]">
      <header className="site-utility-header container pb-4">
        <BrandLogo
          brand={{
            title: envConfigs.app_name,
            logo: {
              src: envConfigs.app_logo,
              alt: envConfigs.app_name,
            },
            url: '/',
            target: '_self',
            className: '',
          }}
        />
        <div className="flex items-center gap-4">
          <ThemeToggler />
          <LocaleSelector type="button" />
        </div>
      </header>
      <main className="grid w-full place-items-center">{children}</main>
    </div>
  );
}
