import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST } from '@/app/api/bid-comparison/route';

import { getComparisonSample } from '@/shared/lib/bid-comparison';

async function compare(interview?: File, sample = getComparisonSample('zh')) {
  const form = new FormData();
  form.set('file', new File([sample.tender], 'tender.txt'));
  form.set('catalog', new File([sample.catalog], 'catalog.csv'));
  if (interview) form.set('interview', interview);
  return POST(
    new Request('http://localhost/api/bid-comparison', {
      method: 'POST',
      body: form,
    })
  );
}

test('bank credit application fraud sample uses four outcomes and separates sourced interview issues', async () => {
  const sample = getComparisonSample('zh');
  assert.match(sample.tender, /授信申请身份欺诈核验/);
  assert.match(sample.catalog, /授信反欺诈决策日志导出/);
  assert.match(sample.interview, /脱敏授信申请样本/);
  const response = await compare(new File([sample.interview], 'interview.txt'));
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.deepEqual(
    report.requirements.map((item: { status: string }) => item.status),
    ['match', 'gap', 'missing', 'review']
  );
  assert.deepEqual(
    report.interview.alerts.map((item: { type: string }) => item.type),
    ['conflict', 'missingMaterial', 'unconfirmedInterface', 'schedule']
  );
  assert.equal(report.interview.alerts[0].tender.file, 'tender.txt');
  assert.equal(report.interview.alerts[0].interview.file, 'interview.txt');
  assert.equal(report.interview.alerts[0].interview.line, 1);
  assert.ok(
    report.interview.requirements.some(
      (item: { status: string }) => item.status === 'gap'
    )
  );
});

test('optional interview rejects wrong formats and a retry preserves tender results', async () => {
  const invalid = await compare(new File(['待确认：接口'], 'interview.docx'));
  assert.equal(invalid.status, 415);
  assert.deepEqual(await invalid.json(), { error: 'unsupportedInterview' });
  const blank = await compare(new File(['   '], 'interview.txt'));
  assert.equal(blank.status, 422);
  assert.deepEqual(await blank.json(), { error: 'invalidInterview' });
  const normal = await compare();
  assert.equal(normal.status, 200);
  assert.equal((await normal.json()).interview, undefined);
});

test('opposed support on a named capability is distinct from general evidence gaps', async () => {
  const response = await compare(
    new File(
      ['暂不支持实时交易拦截。\n交易报文接口待确认。\n风险渠道交付预计延期。'],
      'notes.txt'
    ),
    {
      tender: '系统应支持实时交易拦截。',
      catalog: '功能名称,功能描述\n实时交易拦截,支持实时交易拦截。',
    } as ReturnType<typeof getComparisonSample>
  );
  assert.equal(response.status, 200);
  const { interview, effort } = await response.json();
  assert.deepEqual(
    interview.alerts.map((item: { type: string }) => item.type),
    ['conflict', 'unconfirmedInterface', 'schedule']
  );
  assert.equal(interview.alerts[0].tender.line, 1);
  assert.equal(interview.alerts[1].tender, undefined);
  assert.equal(effort.unestimated, 0);
});

test('English credit application fraud demo yields the same interview alerts', async () => {
  const sample = getComparisonSample('en');
  assert.match(sample.tender, /credit application identity fraud screening/);
  assert.match(sample.catalog, /Credit fraud decision log export/);
  assert.match(sample.interview, /anonymized credit application samples/);
  const response = await compare(
    new File([sample.interview], 'interview.txt'),
    sample
  );
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.deepEqual(
    report.requirements.map((item: { status: string }) => item.status),
    ['match', 'gap', 'missing', 'review']
  );
  assert.deepEqual(
    report.interview.alerts.map((item: { type: string }) => item.type),
    ['conflict', 'missingMaterial', 'unconfirmedInterface', 'schedule']
  );
});

test('recognizes a denial with a subject and ignores explicitly cleared schedule impact', async () => {
  const response = await compare(
    new File(
      [
        'The system does not support credit application identity fraud screening.\nThe change does not affect the schedule.',
      ],
      'interview.txt'
    ),
    getComparisonSample('en')
  );
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.deepEqual(
    report.interview.alerts.map((item: { type: string }) => item.type),
    ['conflict']
  );
});

test('returns a specific error for oversized and non-UTF-8 interview uploads', async () => {
  const oversized = await compare(
    new File(['x'.repeat(65_537)], 'interview.txt')
  );
  assert.equal(oversized.status, 413);
  assert.deepEqual(await oversized.json(), { error: 'interviewSize' });
  const unreadable = await compare(
    new File([new Uint8Array([0xff, 0x80])], 'interview.txt')
  );
  assert.equal(unreadable.status, 422);
  assert.deepEqual(await unreadable.json(), { error: 'invalidInterview' });
});
