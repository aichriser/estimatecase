import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST } from '@/app/api/bid-comparison/route';

import { getComparisonSample } from '@/shared/lib/bid-comparison';

const sample = getComparisonSample('zh');
const hours = {
  coordination: { min: 1, max: 2 },
  development: { min: 3, max: 5 },
  testing: { min: 2, max: 3 },
};

async function review(ai: boolean, interview = true) {
  const form = new FormData();
  form.set(
    'file',
    new File([sample.tender + '\n' + sample.tender], 'tender.txt')
  );
  form.set('catalog', new File([sample.catalog], 'catalog.csv'));
  if (interview)
    form.set('interview', new File([sample.interview], 'interview.txt'));
  if (ai) form.set('ai', 'true');
  const response = await POST(
    new Request('http://localhost/api/bid-comparison', {
      method: 'POST',
      body: form,
    })
  );
  assert.equal(response.status, 200);
  return response.json();
}

test('decomposes sourced differences, counts duplicates once and keeps interview hours separate', async (t) => {
  const prior = process.env.DASHSCOPE_API_KEY;
  process.env.DASHSCOPE_API_KEY = 'synthetic-work-plan-key';
  t.after(() => {
    if (prior === undefined) delete process.env.DASHSCOPE_API_KEY;
    else process.env.DASHSCOPE_API_KEY = prior;
  });

  let invalid = false;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) => {
      const input = JSON.parse(
        JSON.parse(String(init.body)).messages[1].content
      );
      assert.equal(input.tender.length, 2);
      assert.ok(input.interview.length >= 1);
      const task = {
        title: '增量实现',
        acceptance: '验证差异范围',
        basis: '假设复用既有平台',
        hours,
      };
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                tender: [
                  {
                    id: invalid ? 999 : input.tender[0].id,
                    tasks: [task, task],
                  },
                ],
                interview: [{ id: input.interview[0].id, tasks: [task] }],
              }),
            },
          },
        ],
      });
    }
  );

  const local = await review(false, false);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(local.workPlan.status, 'disabled');
  const report = await review(true);
  assert.equal(report.workPlan.status, 'ready');
  assert.equal(report.requirements.length, 8);
  assert.equal(report.workPlan.tender.items.length, 1);
  assert.equal(report.workPlan.tender.items[0].requirementNumbers.length, 2);
  assert.deepEqual(report.workPlan.tender.total, { min: 6, max: 10 });
  assert.equal(report.workPlan.tender.unestimated, 1);
  assert.deepEqual(report.workPlan.interview.total, { min: 6, max: 10 });
  assert.deepEqual(report.effort, local.effort);
  invalid = true;
  assert.equal((await review(true)).workPlan.status, 'unavailable');
});
