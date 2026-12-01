import { type MetadataRoute } from 'next';

import { envConfigs } from '@/config';
import { defaultLocale, locales } from '@/config/locale';

export default function sitemap(): MetadataRoute.Sitemap {
  return locales.map((locale) => ({
    url: new URL(
      locale === defaultLocale ? '/' : `/${locale}`,
      envConfigs.app_url
    ).href,
  }));
}
