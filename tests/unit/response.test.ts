import assert from 'node:assert/strict';
import { test } from 'node:test';

import { respData, respErr, respOk } from '@/shared/lib/resp';

test('success responses preserve the payload and business status', async () => {
  const response = respData({ id: 'estimate-1' });

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get('content-type') ?? '',
    /^application\/json/
  );
  assert.deepEqual(await response.json(), {
    code: 0,
    message: 'ok',
    data: { id: 'estimate-1' },
  });
});

test('null data is represented by an empty collection', async () => {
  assert.deepEqual(await respData(null).json(), {
    code: 0,
    message: 'ok',
    data: [],
  });
});

test('empty success and business errors omit data', async () => {
  assert.deepEqual(await respOk().json(), { code: 0, message: 'ok' });
  assert.deepEqual(await respErr('Invalid input').json(), {
    code: -1,
    message: 'Invalid input',
  });
});
