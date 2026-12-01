'use client';

import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ArrowRight, FileText, LoaderCircle, Upload } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';

import {
  maxBidBytes,
  sampleBid,
  sampleHourlyRate,
  type BidError,
  type BidReport,
} from '@/shared/lib/bid-analysis';

export function BidUpload() {
  const t = useTranslations('pages.index.upload');
  const format = useFormatter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [report, setReport] = useState<BidReport>();
  const [error, setError] = useState<BidError | 'network'>();
  const [loading, setLoading] = useState(false);
  const [isSample, setIsSample] = useState(false);
  const [dragging, setDragging] = useState(false);

  function selectFile(next?: File, sample = false) {
    setReport(undefined);
    setError(undefined);
    setIsSample(sample);
    if (next && !/\.(pdf|txt)$/i.test(next.name)) {
      setFile(undefined);
      setError('unsupported');
    } else if (next && (next.size > maxBidBytes || !next.size)) {
      setFile(undefined);
      setError(next.size ? 'size' : 'missing');
    } else {
      setFile(next);
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!loading) selectFile(event.dataTransfer.files[0]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || loading) return;

    setReport(undefined);
    setError(undefined);
    setLoading(true);
    const body = new FormData();
    body.set('file', file);
    try {
      const response = await fetch('/api/bid-analysis', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(25_000),
      });
      const payload = await response.json();
      if (!response.ok) {
        const known = ['missing', 'unsupported', 'size', 'unreadable', 'limit'];
        setError(known.includes(payload.error) ? payload.error : 'network');
      } else {
        setReport(payload);
      }
    } catch {
      setError('network');
    } finally {
      setLoading(false);
    }
  }

  const currency = (hours: number) =>
    format.number(hours * sampleHourlyRate, {
      style: 'currency',
      currency: 'CNY',
      maximumFractionDigits: 0,
    });

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 text-slate-950 sm:p-7 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
      <form aria-busy={loading} onSubmit={submit} className="space-y-5">
        <div className="flex items-start gap-3">
          <FileText
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-teal-700 dark:text-teal-300"
          />
          <div>
            <h2 className="text-xl font-semibold">{t('title')}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t('subtitle')}
            </p>
          </div>
        </div>
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!loading) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          data-dragging={dragging}
          className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 transition-colors data-[dragging=true]:border-teal-700 data-[dragging=true]:bg-teal-50 dark:border-slate-600 dark:bg-slate-800/50 dark:data-[dragging=true]:bg-teal-950"
        >
          <label
            htmlFor="bid-file"
            className="mb-2 flex items-center gap-2 text-sm font-medium"
          >
            <Upload aria-hidden="true" className="size-4" />
            {t('file')}
          </label>
          <input
            ref={input}
            id="bid-file"
            type="file"
            accept=".pdf,.txt"
            aria-describedby="bid-file-help"
            disabled={loading}
            onChange={(event) => {
              selectFile(event.target.files?.[0]);
              event.target.value = '';
            }}
            className="sr-only"
            tabIndex={-1}
          />
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={loading}
            className="min-h-11 cursor-pointer rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:border-teal-700 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900"
          >
            {t('choose')}
          </button>
          <p
            id="bid-file-help"
            className="mt-2 text-sm text-slate-600 dark:text-slate-300"
          >
            {t('formats')}
          </p>
          {file && (
            <p
              className="mt-2 text-sm font-medium break-all"
              aria-live="polite"
            >
              {isSample ? t('sampleName') : file.name}
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {t(`errors.${error}`)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <button
            type="submit"
            disabled={!file || loading}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200"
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
            onClick={() =>
              selectFile(
                new File([sampleBid], 'sample-bid.txt', { type: 'text/plain' }),
                true
              )
            }
            className="min-h-11 cursor-pointer text-sm font-medium text-teal-800 hover:underline disabled:opacity-50 dark:text-teal-300"
          >
            {t('sample')}
          </button>
        </div>
      </form>

      {report && (
        <section
          aria-label={t('results')}
          className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700"
        >
          <h3 className="font-semibold" aria-live="polite">
            {t('results')}
          </h3>
          {report.cost && (
            <p className="mt-2 text-sm font-semibold text-teal-800 dark:text-teal-300">
              {t('estimate', {
                min: currency(report.cost.minHours),
                max: currency(report.cost.maxHours),
              })}
            </p>
          )}
          {report.cost && (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {t('estimateBasis', {
                min: report.cost.minHours,
                max: report.cost.maxHours,
                rate: currency(1),
              })}
            </p>
          )}
          <ol className="mt-3 max-h-72 divide-y divide-slate-200 overflow-auto dark:divide-slate-700">
            {report.requirements.map(({ source, catalog }, index) => (
              <li key={index} className="space-y-1 py-3 text-sm">
                <p className="font-medium break-words">{source.excerpt}</p>
                <p className="text-slate-600 dark:text-slate-300">
                  {source.page
                    ? t('pageLine', { page: source.page, line: source.line })
                    : t('line', { line: source.line })}
                </p>
                <p className="text-slate-700 dark:text-slate-200">
                  {catalog
                    ? t('candidate', {
                        id: catalog.id,
                        name: t.has(`catalog.${catalog.id}`)
                          ? t(`catalog.${catalog.id}`)
                          : catalog.name,
                      })
                    : t('pending')}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
