import {
  ArrowUpRight,
  ClipboardList,
  GitCompareArrows,
  ListChecks,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { BidUpload } from '@/themes/default/blocks/bid-upload';

export const revalidate = 3600;

const steps = [
  { id: 'extract', Icon: ClipboardList },
  { id: 'compare', Icon: GitCompareArrows },
  { id: 'estimate', Icon: ListChecks },
] as const;
const statuses = ['match', 'gap', 'missing', 'review'] as const;

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('pages.index');

  return (
    <main className="font-[system-ui,sans-serif] text-slate-950 dark:text-white">
      <section
        id="analyze"
        aria-labelledby="home-title"
        className="scroll-mt-16 border-b border-teal-900/10 bg-[#edf5f1] pt-24 pb-14 lg:pt-32 dark:border-teal-100/10 dark:bg-[#102420]"
      >
        <div className="container grid min-h-[min(37rem,70vh)] items-center gap-9 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
          <div
            data-enter
            className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-500"
          >
            <h1
              id="home-title"
              className="max-w-[17ch] text-[clamp(2.65rem,5.1vw,5rem)] leading-[1.09] font-semibold tracking-[-0.04em] text-balance"
            >
              {t('hero.title')}
            </h1>
            <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-slate-700 sm:text-lg dark:text-slate-200">
              {t('hero.description')}
            </p>
            <a
              href="#workflow"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-teal-900 underline-offset-4 hover:underline dark:text-teal-200"
            >
              {t('hero.workflow')}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
          <BidUpload />
        </div>
      </section>

      <section
        id="workflow"
        aria-labelledby="workflow-title"
        className="container scroll-mt-20 py-16 lg:py-24"
      >
        <div className="grid gap-9 lg:grid-cols-[0.86fr_1fr] lg:gap-20">
          <div>
            <h2
              id="workflow-title"
              className="text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-5xl"
            >
              {t('workflow.title')}
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-slate-700 dark:text-slate-300">
              {t('workflow.description')}
            </p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {statuses.map((status) => (
                <li
                  key={status}
                  className="rounded-full bg-teal-50 px-3 py-1 text-sm text-teal-900 dark:bg-teal-950 dark:text-teal-100"
                >
                  {t(`workflow.statuses.${status}`)}
                </li>
              ))}
            </ul>
          </div>
          <ol className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-700 dark:border-slate-700">
            {steps.map(({ id, Icon }) => (
              <li key={id} className="flex gap-4 py-5">
                <Icon
                  aria-hidden="true"
                  className="mt-1 size-5 shrink-0 text-teal-700 dark:text-teal-300"
                />
                <div>
                  <h3 className="font-semibold">{t(`workflow.${id}.title`)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {t(`workflow.${id}.description`)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="roadmap"
        aria-labelledby="roadmap-title"
        className="scroll-mt-20 border-y border-teal-900/10 bg-[#edf5f1] py-14 lg:py-20 dark:border-teal-100/10 dark:bg-[#102420]"
      >
        <div className="container grid gap-5 lg:grid-cols-[0.86fr_1fr] lg:gap-20">
          <h2
            id="roadmap-title"
            className="text-3xl font-semibold tracking-tight lg:text-4xl"
          >
            {t('roadmap.title')}
          </h2>
          <div>
            <p className="leading-relaxed text-slate-700 dark:text-slate-200">
              {t('roadmap.description')}
            </p>
            <a
              href="#analyze"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-teal-900 underline-offset-4 hover:underline dark:text-teal-100"
            >
              {t('roadmap.action')}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
