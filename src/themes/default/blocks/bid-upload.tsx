'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  FileText,
  LoaderCircle,
  MessagesSquare,
  Table2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { maxBidBytes } from '@/shared/lib/bid-analysis';
import {
  catalogIssues,
  comparisonErrors,
  comparisonStatuses,
  effortRoles,
  getCatalogTemplate,
  getComparisonSample,
  maxCatalogBytes,
  maxInterviewBytes,
  type CatalogIssue,
  type ComparisonError,
  type ComparisonItem,
  type ComparisonReport,
  type TenderSource,
  type WorkPlanSection,
} from '@/shared/lib/bid-comparison';

const statusColors: Record<ComparisonItem['status'], string> = {
  match:
    'bg-neutral-200 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100',
  gap: 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-200',
  missing: 'bg-red-100 text-red-950 dark:bg-red-950 dark:text-red-200',
  review: 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-200',
};

type FileSlot = 'tender' | 'catalog' | 'interview';
type SelectedFiles = Partial<Record<FileSlot, File>>;
const uploadFields = {
  tender: {
    Icon: FileText,
    accept: '.pdf,.docx,.txt',
    format: /\.(pdf|docx|txt)$/i,
    limit: maxBidBytes,
    errors: ['unsupported', 'missing', 'size'],
  },
  catalog: {
    Icon: Table2,
    accept: '.csv',
    format: /\.csv$/i,
    limit: maxCatalogBytes,
    errors: ['unsupportedCatalog', 'missingCatalog', 'catalogSize'],
  },
  interview: {
    Icon: MessagesSquare,
    accept: '.txt',
    format: /\.txt$/i,
    limit: maxInterviewBytes,
    errors: ['unsupportedInterview', 'invalidInterview', 'interviewSize'],
  },
} as const;

export function BidUpload() {
  const t = useTranslations('pages.index.upload');
  const locale = useLocale();
  const heading = useRef<HTMLHeadingElement>(null);
  const [files, setFiles] = useState<SelectedFiles>({});
  const [report, setReport] = useState<ComparisonReport>();
  const [error, setError] = useState<ComparisonError | 'network'>();
  const [catalogIssue, setCatalogIssue] = useState<{
    row: number;
    issue: CatalogIssue;
  }>();
  const [useModel, setUseModel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<ComparisonItem['status']>();

  useEffect(() => {
    if (report) heading.current?.focus();
  }, [report]);

  function sourceLocation({ file, page, line, endLine, kind }: TenderSource) {
    if (page)
      return t(endLine ? 'pageLines' : 'pageLine', {
        file,
        page,
        line,
        endLine: endLine ?? line,
      });
    return t(kind === 'word' ? 'wordParagraph' : 'line', { file, line });
  }

  function selectFile(slot: FileSlot, file: File) {
    setReport(undefined);
    const { format, limit, errors } = uploadFields[slot];
    let validation: ComparisonError | undefined;
    if (!format.test(file.name)) validation = errors[0];
    else if (!file.size) validation = errors[1];
    else if (file.size > limit) validation = errors[2];
    setError(validation);
    setCatalogIssue(undefined);
    setFiles((current) => ({
      ...current,
      [slot]: validation ? undefined : file,
    }));
  }

  function useSample() {
    const sample = getComparisonSample(locale);
    const selections = {
      tender: new File([sample.tender], t('sampleTender'), {
        type: 'text/plain',
      }),
      catalog: new File([sample.catalog], t('sampleCatalog'), {
        type: 'text/csv',
      }),
      interview: new File([sample.interview], t('sampleInterview'), {
        type: 'text/plain',
      }),
    };
    setFiles(selections);
    void compare(selections.tender, selections.catalog, selections.interview);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.tender || !files.catalog || loading) return;
    void compare(files.tender, files.catalog, files.interview, useModel);
  }

  async function compare(
    tender: File,
    catalog: File,
    interview?: File,
    withModel = false
  ) {
    setReport(undefined);
    setError(undefined);
    setCatalogIssue(undefined);
    setFilter(undefined);
    setLoading(true);
    const body = new FormData();
    body.set('file', tender);
    body.set('catalog', catalog);
    if (interview) body.set('interview', interview);
    if (withModel) {
      body.set('ai', 'true');
      body.set('locale', locale);
    }
    try {
      const response = await fetch('/api/bid-comparison', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(55_000),
      });
      const payload = await response.json();
      if (response.ok) setReport(payload);
      else {
        setError(
          comparisonErrors.includes(payload.error) ? payload.error : 'network'
        );
        if (
          catalogIssues.includes(payload.issue) &&
          Number.isInteger(payload.row)
        )
          setCatalogIssue({ issue: payload.issue, row: payload.row });
      }
    } catch {
      setError('network');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div
        data-review-upload
        className="p-card p-form-group estimate-panel min-w-0 p-5 sm:p-7"
      >
        <form aria-busy={loading} onSubmit={submit} className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold">{t('title')}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t('subtitle')}
            </p>
          </div>
          <div className="grid gap-3">
            {(['tender', 'catalog', 'interview'] as const).map((slot) => {
              const { Icon, accept } = uploadFields[slot];
              return (
                <div
                  key={slot}
                  data-selected={Boolean(files[slot])}
                  className="p-form-row estimate-file-row estimate-card min-w-0 p-4"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const file = event.dataTransfer.files[0];
                    if (file && !loading) selectFile(slot, file);
                  }}
                >
                  <label className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Icon
                        aria-hidden="true"
                        className="text-muted-foreground size-4 shrink-0"
                      />
                      {t(`fields.${slot}.label`)}
                    </span>
                    <input
                      id={`bid-${slot}`}
                      type="file"
                      accept={accept}
                      aria-describedby={`bid-${slot}-help`}
                      className="peer sr-only"
                      disabled={loading}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) selectFile(slot, file);
                        event.target.value = '';
                      }}
                    />
                    <span className="p-button p-button-secondary estimate-control min-h-11 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50">
                      {t('choose')}
                    </span>
                  </label>
                  <p
                    id={`bid-${slot}-help`}
                    className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                  >
                    {t(`fields.${slot}.help`)}
                  </p>
                  {slot === 'catalog' && (
                    <a
                      className="text-foreground mt-2 inline-flex min-h-8 items-center text-xs font-semibold underline"
                      href={`data:text/csv;charset=utf-8,${encodeURIComponent('\uFEFF' + getCatalogTemplate(locale) + '\r\n')}`}
                      download={t('templateFile')}
                    >
                      {t('template')}
                    </a>
                  )}
                  {files[slot] && (
                    <p
                      aria-live="polite"
                      className="mt-2 text-sm font-medium wrap-anywhere"
                    >
                      {files[slot].name}
                    </p>
                  )}
                  {slot === 'interview' && files.interview && (
                    <button
                      type="button"
                      disabled={loading}
                      className="mt-2 text-xs underline"
                      onClick={() => {
                        setFiles((current) => ({
                          ...current,
                          interview: undefined,
                        }));
                        setReport(undefined);
                        setError(undefined);
                      }}
                    >
                      {t('removeInterview')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {catalogIssue
                ? t(`catalogIssues.${catalogIssue.issue}`, {
                    row: catalogIssue.row,
                  })
                : t(`errors.${error}`)}
            </p>
          )}
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0 accent-current"
              checked={useModel}
              onChange={(event) => setUseModel(event.target.checked)}
              disabled={loading}
            />
            <span>
              <span className="block font-medium">{t('workPlanConsent')}</span>
              <span className="text-muted-foreground">
                {t('workPlanPrivacy')}
              </span>
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="submit"
              disabled={!files.tender || !files.catalog || loading}
              className="p-button p-button-primary estimate-control min-h-11"
            >
              {loading ? t('loading') : t('submit')}
              {loading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 motion-safe:animate-spin"
                />
              ) : (
                <ArrowRight aria-hidden="true" className="size-4" />
              )}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={useSample}
              className="p-button p-button-secondary estimate-control min-h-11"
            >
              {t('sample')}
            </button>
          </div>
        </form>
      </div>

      {report && (
        <section
          aria-labelledby="comparison-results"
          className="p-card estimate-panel min-w-0 scroll-mt-20 p-5 sm:p-7 lg:col-span-2"
        >
          <h2
            ref={heading}
            id="comparison-results"
            tabIndex={-1}
            className="text-2xl font-semibold"
          >
            {t('results')}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {t('reviewNote')}
          </p>
          {report.ocrPages?.length ? (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {t('ocrNote', { pages: report.ocrPages.join(', ') })}
            </p>
          ) : null}
          {report.ocrUnreadablePages?.length ? (
            <p
              role="status"
              className="mt-2 text-sm font-medium text-amber-900 dark:text-amber-200"
            >
              {t('ocrUnreadablePages', {
                pages: report.ocrUnreadablePages.join(', '),
              })}
            </p>
          ) : null}
          <section aria-labelledby="tender-differences" className="mt-12">
            <h3 id="tender-differences" className="text-xl font-semibold">
              {t('tenderDifferences')}
            </h3>
            {report.workPlan?.status === 'ready' ? (
              <WorkPlanDetails section={report.workPlan.tender} kind="tender" />
            ) : report.workPlan && report.workPlan.status !== 'disabled' ? (
              <p role="status" className="text-muted-foreground mt-3 text-sm">
                {t('workPlanStatus.' + report.workPlan.status)}
              </p>
            ) : null}
            <div className="mt-12 grid gap-12 lg:grid-cols-2">
              <div className="estimate-card border p-4">
                <h3 className="font-semibold">{t('recommendationTitle')}</h3>
                <p className="mt-2 text-sm">
                  {t(`recommendations.${report.recommendation}`)}
                </p>
              </div>
              <div className="estimate-card border p-4">
                <h3 className="font-semibold">{t('effortTitle')}</h3>
                <p className="mt-2 text-sm">
                  {report.effort.items.length
                    ? t('estimatedHours', report.effort.total)
                    : t('noEstimate')}
                </p>
                {report.effort.items.length > 0 && (
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    {effortRoles.map((role) => (
                      <div key={role}>
                        <dt>{t(`roles.${role}`)}</dt>
                        <dd className="font-semibold">
                          {t('hourRange', report.effort.roles[role])}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {report.effort.unestimated > 0 && (
                  <p className="mt-2 text-xs">
                    {t('unestimated', { count: report.effort.unestimated })}
                  </p>
                )}
                {report.effort.items.length > 0 && (
                  <details className="p-disclosure-group mt-2 text-xs">
                    <summary className="cursor-pointer">
                      {t('effortEvidence')}
                      <span aria-hidden="true" className="p-disclosure" />
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {report.effort.items.map(
                        ({ feature, basis, requirementNumbers }) => (
                          <li key={feature.row} className="wrap-anywhere">
                            {t('effortReference', {
                              feature: feature.name,
                              row: feature.row,
                              requirements: requirementNumbers
                                .map((number) => `#${number}`)
                                .join(', '),
                              basis,
                            })}
                          </li>
                        )
                      )}
                    </ul>
                  </details>
                )}
              </div>
            </div>
            <div
              className="p-segmented estimate-segments mt-12"
              role="radiogroup"
              aria-label={t('filter')}
            >
              {([undefined, ...comparisonStatuses] as const).map((status) => (
                <label key={status ?? 'all'} className="p-segment">
                  <input
                    type="radio"
                    name="review-filter"
                    checked={filter === status}
                    onChange={() => setFilter(status)}
                  />
                  <span>
                    {status
                      ? `${t(`statuses.${status}`)} · ${report.requirements.filter((item) => item.status === status).length}`
                      : t('all', { count: report.requirements.length })}
                  </span>
                </label>
              ))}
            </div>
            <ol className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
              {report.requirements.map(
                ({ source, status, reason, candidates, mandatory }, index) =>
                  (!filter || status === filter) && (
                    <li key={index} className="space-y-3 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs tabular-nums">
                          #{index + 1}
                        </span>
                        {mandatory && (
                          <span className="text-xs font-semibold">
                            {t('mandatory')}
                          </span>
                        )}
                        <span
                          className={`estimate-control px-2 py-1 text-xs font-semibold ${statusColors[status]}`}
                        >
                          {t(`statuses.${status}`)}
                        </span>
                        <span className="text-sm text-slate-600 dark:text-slate-300">
                          {t(`reasons.${reason}`)}
                        </span>
                      </div>
                      <div className="grid gap-4 text-sm md:grid-cols-2">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {t('tenderEvidence')}
                            {source.ocr && (
                              <span className="estimate-control ml-2 border px-1.5 py-0.5 text-xs font-medium">
                                {t('ocrSource')}
                              </span>
                            )}
                          </p>
                          <p className="mt-1 wrap-anywhere whitespace-pre-line">
                            {source.excerpt}
                          </p>
                          <p className="mt-1 text-xs wrap-anywhere text-slate-600 dark:text-slate-300">
                            {sourceLocation(source)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {t('catalogEvidence')}
                          </p>
                          {candidates.length ? (
                            <ul className="mt-1 space-y-2">
                              {candidates.map((candidate) => (
                                <li key={candidate.row}>
                                  <p className="font-medium wrap-anywhere">
                                    {candidate.id && `${candidate.id} · `}
                                    {candidate.name}
                                  </p>
                                  <p className="wrap-anywhere whitespace-pre-line">
                                    {candidate.description}
                                  </p>
                                  <p className="mt-1 text-xs wrap-anywhere text-slate-600 dark:text-slate-300">
                                    {t('catalogRow', {
                                      file: report.catalogFile,
                                      row: candidate.row,
                                    })}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 wrap-anywhere text-slate-600 dark:text-slate-300">
                              {t('noEvidence', { file: report.catalogFile })}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  )
              )}
            </ol>
            {filter &&
              !report.requirements.some((item) => item.status === filter) && (
                <p className="pt-3 text-sm text-slate-600 dark:text-slate-300">
                  {t('emptyFilter')}
                </p>
              )}
          </section>
          {report.interview ? (
            <section
              aria-labelledby="interview-review"
              className="estimate-card mt-12 border border-amber-300 bg-amber-50 p-4 sm:p-5 dark:border-amber-900 dark:bg-[#302317]"
            >
              <h3 id="interview-review" className="text-xl font-semibold">
                {t('interviewTitle')}
              </h3>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                {t('interviewNote')}
              </p>
              {report.interview.alerts.length ? (
                <ul className="mt-3 divide-y divide-amber-900/15 dark:divide-amber-100/15">
                  {report.interview.alerts.map(
                    ({ type, tender, interview }, index) => (
                      <li key={index} className="py-3 text-sm">
                        <p className="font-semibold">
                          #{index + 1} · {t(`interviewAlerts.${type}`)}
                        </p>
                        <p className="mt-1 wrap-anywhere">
                          {interview.excerpt}
                        </p>
                        <p className="text-xs wrap-anywhere text-slate-600 dark:text-slate-300">
                          {sourceLocation(interview)}
                        </p>
                        {tender && (
                          <p className="mt-1 wrap-anywhere text-slate-700 dark:text-slate-300">
                            {t('tenderEvidence')} · {sourceLocation(tender)} ·{' '}
                            {tender.excerpt}
                          </p>
                        )}
                      </li>
                    )
                  )}
                </ul>
              ) : (
                <p className="mt-3 text-sm">{t('noInterviewAlerts')}</p>
              )}
              {report.workPlan?.status === 'ready' && (
                <WorkPlanDetails
                  section={report.workPlan.interview}
                  kind="interview"
                />
              )}
            </section>
          ) : (
            <section aria-labelledby="interview-review" className="mt-12">
              <h3 id="interview-review" className="text-xl font-semibold">
                {t('interviewTitle')}
              </h3>
              <p className="text-muted-foreground mt-2 text-sm">
                {t('interviewAbsent')}
              </p>
            </section>
          )}
        </section>
      )}
    </>
  );
}

function WorkPlanDetails({
  section,
  kind,
}: {
  section: WorkPlanSection;
  kind: 'tender' | 'interview';
}) {
  const t = useTranslations('pages.index.upload');
  const hasHours = section.items.some(({ hours }) => hours !== null);
  const note =
    kind === 'tender' ? 'workPlanTenderNote' : 'workPlanInterviewNote';
  return (
    <div className="estimate-card mt-4 border p-4">
      <h4 className="font-semibold">{t('workPlanTitle')}</h4>
      <p className="text-muted-foreground mt-1 text-sm">{t(note)}</p>
      <p className="mt-2 text-sm font-medium">
        {hasHours
          ? t('estimatedHours', section.total)
          : section.unestimated
            ? t('noEstimate')
            : t('workPlanEmpty')}
      </p>
      {section.unestimated > 0 && (
        <p className="mt-1 text-sm">
          {t('unestimated', { count: section.unestimated })}
        </p>
      )}
      <ol className="mt-2 divide-y">
        {section.items.map(
          ({ title, acceptance, basis, hours, requirementNumbers }) => (
            <li key={title} className="space-y-1 py-3 text-sm wrap-anywhere">
              <h5 className="font-medium">{title}</h5>
              <p className="text-muted-foreground text-xs">
                {t('workPlanSource', {
                  items: requirementNumbers
                    .map((number) => '#' + number)
                    .join(', '),
                })}
              </p>
              <p>
                {t('workPlanAcceptance')} · {acceptance}
              </p>
              <p>
                {t('workPlanBasis')} · {basis}
              </p>
              {hours ? (
                <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  {effortRoles.map((role) => (
                    <div key={role}>
                      <dt>{t('roles.' + role)}</dt>
                      <dd className="font-medium">
                        {t('hourRange', hours[role])}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>{t('noEstimate')}</p>
              )}
            </li>
          )
        )}
      </ol>
    </div>
  );
}
