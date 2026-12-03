'use client';

import { useEffect, useState } from 'react';
import { Moon, SunDim } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';

import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/components/ui/toggle-group';

export function ThemeToggler() {
  const t = useTranslations('common.appearance');
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <ToggleGroup
      type="single"
      aria-label={t('label')}
      className="shrink-0"
      value={mounted ? resolvedTheme ?? '' : ''}
      onValueChange={(value) => {
        if (value === 'light' || value === 'dark') setTheme(value);
      }}
      variant="outline"
      size="sm"
    >
      <ToggleGroupItem value="light" aria-label={t('light')} title={t('light')}>
        <SunDim aria-hidden="true" />
      </ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label={t('dark')} title={t('dark')}>
        <Moon aria-hidden="true" />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
