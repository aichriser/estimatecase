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
    <main className="estimate-home bg-[#f7f6f0] text-[#172820] dark:bg-[#101a16] dark:text-[#f0f3ea]">
      <section
        aria-labelledby="home-title"
        className="bg-[#0b1b15] text-[#f5f5eb]"
      >
        <div className="relative isolate overflow-hidden">
          <ReviewField />
          <div className="estimate-major-gap relative container grid min-h-[min(48rem,94svh)] items-center pt-28 pb-16 lg:min-h-svh lg:grid-cols-[0.9fr_1.1fr] lg:pt-28">
            <div
              data-enter
              className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-500"
            >
              <h1
                id="home-title"
                aria-label={title}
                className={
                  locale === 'zh'
                    ? 'text-[clamp(2rem,4.6vw,4rem)] leading-[1.12] font-semibold tracking-[-0.035em]'
                    : 'max-w-[16ch] text-[clamp(2.7rem,5.3vw,5rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance'
                }
              >
                {locale === 'zh'
                  ? title.split(/(?<=，)/u).map((line, index) => (
                      <span
                        key={line}
                        className={
                          index === 0 ? 'block' : 'block text-[#b5d9a9]'
                        }
                      >
                        {line}
                      </span>
                    ))
                  : title}
              </h1>
              <p className="mt-6 max-w-[44ch] text-base leading-relaxed text-[#c4d2c7] sm:text-lg">
                {t('hero.description')}
              </p>
              <a
                href="#analyze"
                className="estimate-control mt-8 inline-flex min-h-13 items-center justify-center gap-4 bg-[#d8f5aa] px-6 text-sm font-semibold text-[#14251b] transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ddedce] active:translate-y-px max-sm:w-full"
              >
                {t('hero.action')}
                <ArrowRight aria-hidden="true" className="size-4" />
              </a>
            </div>

            {gap && gapFeature && (
              <section
                id="sample-proof"
                aria-labelledby="sample-proof-title"
                className="estimate-panel min-w-0 overflow-hidden border border-white/50 bg-[#fcfbf5] text-[#182920] selection:bg-[#dbe9c9]"
              >
                <div className="flex items-center gap-3 border-b border-[#dfe3d5] px-5 py-4 sm:px-7 sm:py-5">
                  <EvidenceMark />
                  <h2
                    id="sample-proof-title"
                    className="text-base font-semibold sm:text-lg"
                  >
                    {t('proof.title')}
                  </h2>
                </div>
                <dl className="grid grid-cols-2 gap-px bg-[#dfe3d5] pb-px sm:grid-cols-4">
                  {comparisonStatuses.map((status) => (
                    <div
                      key={status}
                      className="flex flex-col-reverse gap-1.5 bg-[#eff2e7] px-4 py-3 sm:px-5"
                    >
                      <dt className="flex items-center gap-1.5 text-xs leading-snug text-[#46544a]">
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
                        <span className="text-[#46544a]">
                          {t(`proof.${side}`)}
                        </span>
                        <span
                          aria-hidden="true"
                          className="estimate-control h-2 overflow-hidden bg-[#e6e9df]"
                        >
                          <span
                            className={`motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 estimate-control block h-full origin-left duration-700 ${side === 'required' ? 'bg-[#35634b]' : 'bg-[#a56a28]'}`}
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
                  <div className="mt-5 grid gap-4 border-t border-[#dfe3d5] pt-4 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#46544a]">
                        {t('upload.tenderEvidence')}
                      </p>
                      <p className="mt-1 leading-relaxed">
                        {gap.source.excerpt}
                      </p>
                      <p className="mt-1 text-xs wrap-anywhere text-[#526354]">
                        {t('upload.line', {
                          file: gap.source.file,
                          line: gap.source.line,
                        })}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#46544a]">
                        {t('upload.catalogEvidence')}
                      </p>
                      <p className="mt-1 leading-relaxed">
                        {gapFeature.description}
                      </p>
                      <p className="mt-1 text-xs wrap-anywhere text-[#526354]">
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
          className="scroll-mt-20 border-b border-[#dedfd3] bg-[#ecefe3] py-16 text-[#172820] lg:py-24 dark:border-[#32453a] dark:bg-[#1a2a20] dark:text-[#f0f3ea]"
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
          <ol className="divide-y divide-[#dedfd3] border-y border-[#dedfd3] dark:divide-[#32453a] dark:border-[#32453a]">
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
        className="scroll-mt-20 bg-[#162b21] py-16 text-[#f3f7ee] lg:py-24"
      >
        <div className="estimate-major-gap container grid lg:grid-cols-[0.9fr_1.1fr]">
          <h2
            id="teams-title"
            className="text-3xl font-semibold tracking-tight text-balance lg:text-4xl"
          >
            {t('teams.title')}
          </h2>
          <div>
            <p className="leading-relaxed text-[#c4d2c7]">
              {t('teams.description')}
            </p>
            <a
              href="#analyze"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#ddedce] underline-offset-4 hover:underline"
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
