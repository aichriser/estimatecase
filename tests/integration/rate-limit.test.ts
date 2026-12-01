import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enforceMinIntervalRateLimit } from '@/shared/lib/rate-limit';

test('a repeated request receives a retry delay until the interval expires', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const request = new Request('http://localhost/test', {
    headers: { cookie: 'session=test' },
  });
  const options = { intervalMs: 1500, keyPrefix: 'retry-delay-test' };

  assert.equal(enforceMinIntervalRateLimit(request, options), null);

  const blocked = enforceMinIntervalRateLimit(request, options);
  assert.ok(blocked);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '2');
  assert.equal(blocked.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await blocked.json(), {
    error: 'too_many_requests',
    message: 'Please retry after 2s.',
  });

  t.mock.timers.tick(1500);
  assert.equal(enforceMinIntervalRateLimit(request, options), null);
});
