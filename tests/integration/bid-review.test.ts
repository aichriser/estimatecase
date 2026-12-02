import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { POST } from '@/app/api/bid-comparison/route';

async function compare(tender: File, catalog: string) {
  const form = new FormData();
  form.set('file', tender);
  form.set('catalog', new File([catalog], 'features.csv'));
  return POST(
    new Request('http://localhost/api/bid-comparison', {
      method: 'POST',
      body: form,
    })
  );
}

test('rejects duplicate feature IDs and identifies the row', async () => {
  const response = await compare(
    new File(['系统应支持单点登录。'], 'tender.txt'),
    '功能编号,功能名称,功能描述\nID-1,单点登录,支持单点登录。\nid-1,离线验证,支持离线验证。'
  );
  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), {
    error: 'invalidCatalog',
    row: 3,
    issue: 'duplicateId',
  });
});

test('uses aliases, numeric retention thresholds and traceable incremental effort', async () => {
  const response = await compare(
    new File(
      [
        [
          '系统应支持单点登录。',
          '系统应支持审计日志导出，且保留至少30天。',
          '★ 系统必须支持审计日志导出，且保留至少365天。',
          '系统应支持审计日志导出，且保留至少730天。',
          '系统应支持离线盘点。',
          '系统应按需对接第三方系统。',
        ].join('\n'),
      ],
      'tender.txt'
    ),
    [
      '功能编号,功能名称,功能描述,别名,人力最少,人力最多,开发最少,开发最多,测试最少,测试最多,估算依据',
      'SSO,统一认证,支持统一认证。,单点登录,,,,,,,',
      'LOG,审计日志导出,支持审计日志导出，保留90天。,,2,4,8,16,3,6,日志留存扩容历史任务',
    ].join('\n')
  );
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.deepEqual(
    report.requirements.map((item: { status: string }) => item.status),
    ['match', 'match', 'gap', 'gap', 'missing', 'review']
  );
  assert.equal(report.requirements[2].mandatory, true);
  assert.equal(report.requirements[2].reason, 'thresholdGap');
  assert.equal(report.effort.items.length, 1);
  assert.deepEqual(report.effort.items[0].requirementLines, [3, 4]);
  assert.equal(report.effort.items[0].basis, '日志留存扩容历史任务');
  assert.deepEqual(report.effort.total, { min: 13, max: 26 });
  assert.equal(report.effort.unestimated, 1);
  assert.equal(report.recommendation, 'resolveMandatory');
});

test('does not accept incomplete or reversed effort ranges', async () => {
  const response = await compare(
    new File(['系统应支持单点登录。'], 'tender.txt'),
    '功能名称,功能描述,人力最少,人力最多,开发最少,开发最多,测试最少,测试最多,估算依据\n单点登录,支持单点登录。,10,2,1,2,1,2,任务记录'
  );
  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), {
    error: 'invalidCatalog',
    row: 2,
    issue: 'invalidEffort',
  });
});

test('extracts requirements from a DOCX paragraph and a table cell', async () => {
  const document = await readFile(
    new URL('../fixtures/tender-table.docx', import.meta.url)
  );
  const response = await compare(
    new File([new Uint8Array(document)], 'tender.docx'),
    '功能名称,功能描述\n条码入库,支持条码入库。\n离线盘点,不支持离线盘点。'
  );
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.deepEqual(
    report.requirements.map((item: { status: string }) => item.status),
    ['match', 'missing']
  );
  assert.equal(report.requirements[1].source.kind, 'word');
  assert.equal(report.requirements[1].source.excerpt, '系统应支持离线盘点。');
});

test('an English retention threshold uses the same capability and does not ignore restrictions', async () => {
  const tender = new File(
    [
      'The system must support audit log export and retain logs for at least 30 days.',
    ],
    'tender.txt'
  );
  const safe = await compare(
    tender,
    'name,description\nAudit log export,Supports audit log export with 90-day retention.'
  );
  assert.equal((await safe.json()).requirements[0].reason, 'thresholdMet');
  const limited = await compare(
    tender,
    'name,description\nAudit log export,Supports audit log export with 90-day retention for admins only.'
  );
  assert.equal((await limited.json()).requirements[0].status, 'gap');
});

test('rejects an unreadable Word upload and can process a corrected upload', async () => {
  const catalog = 'name,description\nSealing,Supports sealing.';
  const damaged = await compare(
    new File(['not a document'], 'tender.docx'),
    catalog
  );
  assert.equal(damaged.status, 422);
  assert.deepEqual(await damaged.json(), { error: 'unreadable' });
  const corrected = await compare(
    new File(['The system must support sealing.'], 'tender.txt'),
    catalog
  );
  assert.equal(corrected.status, 200);
  assert.equal((await corrected.json()).recommendation, 'confirmScope');
});

test('reconstructs a PDF split inside a feature name while retaining both extracted lines', async () => {
  const stream =
    'BT /F1 12 Tf 20 75 Td (The system must support audit log) Tj 0 -14 Td (export and retain logs for at least 365 days.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 100] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n`;
  for (const offset of offsets)
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const response = await compare(
    new File([pdf], 'tender.pdf'),
    'name,description\nAudit log export,Supports audit log export with 90-day retention.'
  );
  assert.equal(response.status, 200);
  const [item] = (await response.json()).requirements;
  assert.equal(item.reason, 'thresholdGap');
  assert.deepEqual(item.source, {
    file: 'tender.pdf',
    page: 1,
    line: 1,
    endLine: 2,
    excerpt:
      'The system must support audit log\nexport and retain logs for at least 365 days.',
  });
});
