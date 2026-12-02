import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POST } from '@/app/api/email/send-email/route';

test('the retired demo endpoint rejects arbitrary email requests', async () => {
  const request = new Request('http://localhost/api/email/send-email', {
    method: 'POST',
    body: JSON.stringify({ emails: ['example@example.test'], subject: 'Demo' }),
  });

  const response = await POST(request);

  assert.equal(response.status, 410);
  assert.deepEqual(await response.json(), { error: 'EMAIL_DEMO_RETIRED' });
});
