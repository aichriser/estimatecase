import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { POST } from '@/app/api/bid-comparison/route';

import type { ComparisonReport } from '@/shared/lib/bid-comparison';

import { scannedPdf } from '../fixtures/scanned-pdf';

async function compare(
  includeTextPage: boolean,
  options?: Parameters<typeof scannedPdf>[2]
) {
  const image = await readFile(
    new URL('../fixtures/tender-scan.jpg', import.meta.url)
  );
  const form = new FormData();
  form.set(
    'file',
    new File([scannedPdf(image, includeTextPage, options)], 'tender-scan.pdf')
  );
  form.set(
    'catalog',
    new File(
      [
        'name,description\n离线盘点,支持离线盘点。\nBarcode lookup,Supports barcode lookup.\nSingle sign-on,Supports single sign-on.',
      ],
      'features.csv'
    )
  );
  return POST(
    new Request('http://localhost/api/bid-comparison', {
      method: 'POST',
      body: form,
    })
  );
}

test('recognizes both Chinese and English in an image-only tender PDF', async () => {
  const response = await compare(false);
  assert.equal(response.status, 200);
  const report = (await response.json()) as ComparisonReport;
  assert.deepEqual(report.ocrPages, [1]);
  assert.equal(report.requirements.length, 2);
  assert.ok(
    report.requirements.some((item) => item.source.excerpt.includes('离线盘点'))
  );
  assert.ok(
    report.requirements.every(
      (item) =>
        item.source.page === 1 && item.source.ocr && item.status === 'match'
    )
  );
});

test('retains original page numbers in a mixed text/scan tender', async () => {
  const response = await compare(true);
  assert.equal(response.status, 200);
  const report = (await response.json()) as ComparisonReport;
  assert.deepEqual(report.ocrPages, [2]);
  assert.deepEqual(
    report.requirements.map((item) => [
      item.source.page,
      item.source.ocr ?? false,
    ]),
    [
      [1, false],
      [2, true],
      [2, true],
    ]
  );
});

test('a selectable header does not hide a scanned page body', async () => {
  const response = await compare(false, { header: true });
  assert.equal(response.status, 200);
  const report = (await response.json()) as ComparisonReport;
  assert.deepEqual(report.ocrPages, [1]);
  assert.equal(report.requirements.length, 2);
});

test('asks for a smaller upload if it contains more than four scan pages', async () => {
  const response = await compare(false, { scannedPages: 5 });
  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), { error: 'ocrLimit' });
});
