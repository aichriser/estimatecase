import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';

const port = process.env.TEST_PORT || '4317';
const baseUrl = `http://localhost:${port}`;
let server: ChildProcess | undefined;

before(async () => {
  server = spawn(
    process.execPath,
    [
      resolve('node_modules/next/dist/bin/next'),
      'start',
      '--hostname',
      'localhost',
      '--port',
      port,
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        DATABASE_URL: '',
        DATABASE_AUTH_TOKEN: '',
        NEXT_TELEMETRY_DISABLED: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  const child = server;
  await new Promise<void>((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => {
      reject(new Error(`Next.js did not start on port ${port}.\n${output}`));
    }, 30_000);

    child.stdout?.on('data', (chunk: Buffer) => {
      output += chunk.toString();
      if (output.includes('Ready in')) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Next.js exited with code ${code}.\n${output}`));
    });
  });
});

after(async () => {
  if (!server?.pid || server.exitCode !== null || server.signalCode !== null) {
    return;
  }

  const closed = once(server, 'close');
  server.kill();
  await closed;
});

test('the built app serves the English home page', async () => {
  const response = await fetch(baseUrl, {
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
  });

  assert.equal(response.status, 200, response.headers.get('location') ?? '');
  assert.match(response.headers.get('content-type') ?? '', /^text\/html/);
  const html = await response.text();
  assert.match(html, /<html[^>]*\blang="en"/);
  assert.match(html, /<h1\b/);
});

test('the built app redirects signed-out users to localized sign-in', async () => {
  const response = await fetch(`${baseUrl}/zh/settings?tab=profile`, {
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
  });

  assert.equal(response.status, 307);
  const location = response.headers.get('location');
  assert.ok(location);
  const redirect = new URL(location, baseUrl);
  assert.equal(redirect.origin, baseUrl);
  assert.equal(redirect.pathname, '/zh/sign-in');
  assert.equal(
    redirect.searchParams.get('callbackUrl'),
    '/settings?tab=profile'
  );
});

test('the public configuration endpoint is available without a database', async () => {
  const response = await fetch(`${baseUrl}/api/config/get-configs`, {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.code, 0);
  assert.equal(body.message, 'ok');
  assert.equal(typeof body.data, 'object');
  assert.ok(body.data && !Array.isArray(body.data));
});

test('both homepages show the localized upload entry and product metadata', async () => {
  for (const [path, heading, action, footer] of [
    [
      '/',
      'Tender analysis for software bidders',
      'Analyze tender',
      'All rights reserved',
    ],
    ['/zh', '软件投标需求分析', '分析标书', '保留所有权利'],
  ]) {
    const response = await fetch(baseUrl + path);
    assert.equal(response.status, 200);
    const html = (await response.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      ''
    );
    assert.ok(html.includes(heading));
    assert.ok(html.includes(action));
    assert.ok(html.includes(footer));
    assert.match(html, /<input[^>]+type="file"/);
    assert.match(html, /<meta property="og:site_name" content="EstimateCase"/);
    assert.doesNotMatch(
      html,
      /href="[^"]*\/(?:chat|ai-image-generator|ai-video-generator|ai-music-generator|showcases|pricing|blog|updates)(?:[/"#?])/
    );
    assert.doesNotMatch(
      html,
      /ShipAny Template Two|shipany-template-two-demo|your-domain\.com/
    );
  }
});

test('uploaded text yields source references and leaves unsupported scope unpriced', async () => {
  const body = new FormData();
  body.set(
    'file',
    new File(
      ['对校内 PDF 提供电子签章。\n需要批量盖章。\n支持国产密码设备联调。'],
      'bid.txt'
    )
  );
  const response = await fetch(baseUrl + '/api/bid-analysis', {
    method: 'POST',
    body,
  });
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.equal(report.requirements[0].source.line, 1);
  assert.equal(report.requirements[0].catalog.id, 'SIGN-01');
  assert.equal(report.requirements[2].catalog, null);
  assert.deepEqual(report.cost, { minHours: 24, maxHours: 40 });
});

test('unsupported uploads receive a structured validation error', async () => {
  const body = new FormData();
  body.set('file', new File(['unsupported'], 'bid.docx'));
  const response = await fetch(baseUrl + '/api/bid-analysis', {
    method: 'POST',
    body,
  });
  assert.equal(response.status, 415);
  assert.deepEqual(await response.json(), { error: 'unsupported' });
});

test('a text-based PDF preserves the source page', async () => {
  const stream = 'BT /F1 12 Tf 20 50 Td (Require electronic sealing.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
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
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const body = new FormData();
  body.set('file', new File([pdf], 'tender.pdf', { type: 'application/pdf' }));
  const response = await fetch(baseUrl + '/api/bid-analysis', {
    method: 'POST',
    body,
  });
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.equal(report.requirements[0].source.page, 1);
  assert.equal(report.requirements[0].catalog.id, 'SIGN-01');
});
