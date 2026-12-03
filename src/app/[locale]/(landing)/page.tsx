import {
  ArrowRight,
  ClipboardList,
  GitCompareArrows,
  ListChecks,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import './home.css';

import {
  comparisonStatuses,
  getComparisonSample,
  sampleRetention,
} from '@/shared/lib/bid-comparison';
import { compareTender, readCatalog } from '@/shared/lib/bid-comparison-server';
import { BidUpload } from '@/themes/default/blocks/bid-upload';
import {
  EvidenceMark,
  ReviewField,
  ReviewFlow,
} from '@/themes/default/blocks/review-illustrations';

export const revalidate = 3600;

const steps = [
  { id: 'extract', Icon: ClipboardList },
  { id: 'compare', Icon: GitCompareArrows },
  { id: 'estimate', Icon: ListChecks },
] as const;

const statusDots = {
  match: 'bg-[#3b765f]',
  gap: 'bg-[#a56a28]',
  missing: 'bg-[#a45a52]',
  review: 'bg-[#68736c]',
};

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages.index');
  const title = t('hero.title');
  const sample = getComparisonSample(locale);
  const sampleReport = compareTender(
    { file: t('upload.sampleTender'), pages: [sample.tender], isPdf: false },
    await readCatalog(new File([sample.catalog], t('upload.sampleCatalog')))
  );
  const gap = sampleReport.requirements.find((item) => item.status === 'gap');
  const gapFeature = gap?.candidates[0];

  return (
    <main className="estimate-home">
      <section aria-labelledby="home-title" className="estimate-hero">
        <div className="relative isolate overflow-hidden">
          <ReviewField />
          <div className="estimate-major-gap relative container grid justify-items-center pt-28 pb-20 lg:pt-32 lg:pb-28">
            <div
              data-enter
              className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 flex min-w-0 flex-col items-center text-center duration-500"
            >
              <h1
                id="home-title"
                aria-label={title}
                className="site-display-title max-w-[22ch] text-balance"
              >
                {locale === 'zh'
                  ? title.split(/(?<=，)/u).map((line, index) => (
                      <span
                        key={line}
                        className={
                          index === 0 ? 'block' : 'text-muted-foreground block'
                        }
                      >
                        {line}
                      </span>
                    ))
                  : title}
              </h1>
              <p className="text-muted-foreground mt-6 max-w-[62ch] text-base leading-relaxed sm:text-lg">
                {t('hero.description')}
              </p>
              <a
                href="#analyze"
                className="p-button p-button-primary estimate-control mt-8 min-h-13 max-sm:w-full"
              >
                {t('hero.action')}
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </div>

            <nav
              data-product-jump
              aria-label={t('productNav.label')}
              className="product-jump"
            >
              <a href="#sample-proof">{t('productNav.preview')}</a>
              <a href="#analyze">{t('productNav.analyze')}</a>
              <a href="#workflow">{t('productNav.workflow')}</a>
            </nav>

            {gap && gapFeature && (
              <section
                id="sample-proof"
                aria-labelledby="sample-proof-title"
                className="p-card estimate-panel estimate-proof w-full max-w-4xl min-w-0 scroll-mt-24 overflow-hidden"
              >
                <div className="border-border flex items-center gap-3 border-b px-5 py-4 sm:px-7 sm:py-5">
                  <EvidenceMark />
                  <h2
                    id="sample-proof-title"
                    className="text-base font-semibold sm:text-lg"
                  >
                    {t('proof.title')}
                  </h2>
                </div>
                <dl className="bg-border grid grid-cols-2 gap-px pb-px sm:grid-cols-4">
                  {comparisonStatuses.map((status) => (
                    <div
                      key={status}
                      className="estimate-stat flex flex-col-reverse gap-1.5 px-4 py-3 sm:px-5"
                    >
                      <dt className="text-muted-foreground flex items-center gap-1.5 text-xs leading-snug">
                        <span
                          aria-hidden="true"
                          className={`estimate-control size-1.5 shrink-0 ${statusDots[status]}`}
                        />
                        {t(`upload.statuses.${status}`)}
                      </dt>
                      <dd className="text-xl font-semibold tabular-nums">
                        {
                          sampleReport.requirements.filter(
                            (item) => item.status === status
                          ).length
                        }
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="px-5 py-5 sm:px-7 sm:py-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-semibold tracking-tight">
                      {gapFeature.name}
                    </h3>
                    <span className="estimate-control bg-[#f1e5c9] px-2 py-1 text-xs font-semibold text-[#674419]">
                      {t('upload.statuses.gap')}
                    </span>
                  </div>
                  <figure
                    id="retention-comparison"
                    data-required-days={sampleRetention.required}
                    data-standard-days={sampleRetention.standard}
                    className="mt-5 space-y-2.5"
                  >
                    <figcaption className="sr-only">
                      {t('proof.retention')}
                    </figcaption>
                    {(['required', 'standard'] as const).map((side) => (
                      <div
                        key={side}
                        className="grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-3 text-xs sm:gap-4"
                      >
                        <span className="text-muted-foreground">
                          {t(`proof.${side}`)}
                        </span>
                        <span
                          aria-hidden="true"
                          className="estimate-control bg-muted h-2 overflow-hidden"
                        >
                          <span
                            className={`motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 estimate-control block h-full origin-left duration-700 ${side === 'required' ? 'bg-primary' : 'bg-[#a56a28]'}`}
                            style={{
                              width: `${(sampleRetention[side] / sampleRetention.required) * 100}%`,
                            }}
                          />
                        </span>
                        <span className="font-semibold tabular-nums">
                          {t('proof.days', { count: sampleRetention[side] })}
                        </span>
                      </div>
                    ))}
                  </figure>
                  <div className="border-border mt-5 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs font-semibold">
                        {t('upload.tenderEvidence')}
                      </p>
                      <p className="mt-1 leading-relaxed">
                        {gap.source.excerpt}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs wrap-anywhere">
                        {t('upload.line', {
                          file: gap.source.file,
                          line: gap.source.line,
                        })}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground text-xs font-semibold">
                        {t('upload.catalogEvidence')}
                      </p>
                      <p className="mt-1 leading-relaxed">
                        {gapFeature.description}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs wrap-anywhere">
                        {t('upload.catalogRow', {
                          file: sampleReport.catalogFile,
                          row: gapFeature.row,
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>

        <section
          id="analyze"
          aria-labelledby="analyze-title"
          className="estimate-inset border-border scroll-mt-20 border-b py-16 lg:py-24"
        >
          <div className="estimate-major-gap container grid items-center lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <h2
                id="analyze-title"
                className="max-w-[20ch] text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-5xl"
              >
                {t('trial.title')}
              </h2>
              <p className="mt-4 max-w-md leading-relaxed text-slate-700 dark:text-slate-200">
                {t('trial.description')}
              </p>
              <ReviewFlow
                labels={[
                  t('flow.tender'),
                  t('flow.catalog'),
                  t('flow.interview'),
                  t('flow.report'),
                ]}
              />
            </div>
            <BidUpload />
          </div>
        </section>
      </section>

      <section
        id="workflow"
        aria-labelledby="workflow-title"
        className="container scroll-mt-20 py-20 lg:py-28"
      >
        <div className="estimate-major-gap grid lg:grid-cols-[0.9fr_1.1fr]">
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
          </div>
          <ol className="border-border divide-y divide-[#dedfd3] border-y dark:divide-[#32453a]">
            {steps.map(({ id, Icon }) => (
              <li key={id} className="flex gap-4 py-6">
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
        aria-labelledby="teams-title"
        className="estimate-inset scroll-mt-20 py-16 lg:py-24"
      >
        <div className="estimate-major-gap container grid lg:grid-cols-[0.9fr_1.1fr]">
          <h2
            id="teams-title"
            className="text-3xl font-semibold tracking-tight text-balance lg:text-4xl"
          >
            {t('teams.title')}
          </h2>
          <div>
            <p className="leading-relaxed text-slate-700 dark:text-slate-200">
              {t('teams.description')}
            </p>
            <a
              href="#analyze"
              className="p-button p-button-secondary estimate-control mt-4 min-h-11"
            >
              {t('hero.action')}
              <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
