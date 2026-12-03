import assert from 'node:assert/strict';
import { test } from 'node:test';

test('a local account can sign in after registering in a separate request', async () => {
  process.env.DATABASE_URL = '';
  process.env.DATABASE_AUTH_TOKEN = '';
  process.env.AUTH_SECRET = 'estimatecase-synthetic-auth-test-only-32';
  process.env.AUTH_URL = 'http://localhost:4326';
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:4326';
  process.env.EMAIL_VERIFICATION_ENABLED = 'false';
  process.env.RESEND_API_KEY = '';
  const { POST } = await import('@/app/api/auth/[...all]/route');
  const email = 'auth-regression@example.test';
  const password = 'SyntheticPassword-42';
  const request = (path: string, body: object) =>
    POST(
      new Request('http://localhost:4326/api/auth/' + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:4326',
        },
        body: JSON.stringify(body),
      })
    );
  const registered = await request('sign-up/email', {
    name: 'Test Account',
    email,
    password,
  });
  assert.equal(registered.status, 200, await registered.clone().text());
  const invalid = await request('sign-in/email', {
    email,
    password: 'invalid-password',
  });
  assert.equal(invalid.status, 401);
  const signedIn = await request('sign-in/email', { email, password });
  assert.equal(signedIn.status, 200, await signedIn.clone().text());
  assert.match(signedIn.headers.get('set-cookie') ?? '', /session_token=/);
  assert.equal((await signedIn.json()).user.email, email);
});

test('the UI receives the effective verification setting and no mail credential', async () => {
  process.env.EMAIL_VERIFICATION_ENABLED = 'true';
  process.env.RESEND_API_KEY = '';
  const { getPublicConfigs } = await import('@/shared/models/config');
  assert.equal((await getPublicConfigs()).email_verification_enabled, 'false');
  process.env.RESEND_API_KEY = 'synthetic-test-key';
  try {
    const config = await getPublicConfigs();
    assert.equal(config.email_verification_enabled, 'true');
    assert.equal(config.resend_api_key, undefined);
  } finally {
    process.env.EMAIL_VERIFICATION_ENABLED = 'false';
    process.env.RESEND_API_KEY = '';
  }
});
