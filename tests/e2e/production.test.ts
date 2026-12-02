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
  for (const [path, heading, action, footer, sample] of [
    [
      '/',
      'See the feature gaps before you bid',
      'Analyze tender',
      'All rights reserved',
      'Credit application fraud prevention',
    ],
    [
      '/zh',
      '标书值不值得投，先看功能差距',
      '分析标书',
      '保留所有权利',
      '银行授信反欺诈',
    ],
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
    assert.ok(html.includes('id="sample-proof"'));
    assert.match(html, /id="retention-comparison"/);
    assert.match(html, /data-required-days="365"/);
    assert.match(html, /data-standard-days="90"/);
    assert.match(html, /href="#analyze"/);
    assert.ok(html.includes('365'));
    assert.ok(html.includes('90'));
    assert.equal(html.match(/<input[^>]+type="file"/g)?.length, 3);
    assert.match(html, /<input[^>]+id="bid-interview"[^>]+accept="\.txt"/);
    assert.ok(html.includes(sample));
    assert.match(html, /<svg[^>]+viewBox="0 0 480 228"/);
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
  body.set(
    'catalog',
    new File(
      ['name,description\nelectronic sealing,Require electronic sealing.'],
      'catalog.csv'
    )
  );
  const comparison = await fetch(baseUrl + '/api/bid-comparison', {
    method: 'POST',
    body,
  });
  assert.equal(comparison.status, 200);
  const result = await comparison.json();
  assert.equal(result.requirements[0].status, 'match');
  assert.equal(result.requirements[0].source.page, 1);
  assert.equal(result.requirements[0].candidates[0].row, 2);
});

test('comparison uses the uploaded catalog and records evidence for all four outcomes', async () => {
  const body = new FormData();
  body.set(
    'file',
    new File(
      [
        [
          '投标截止时间：12月1日。',
          '系统应支持单点登录。',
          '系统应支持审计日志导出，且保留至少365天。',
          '系统应支持离线签章。',
          '系统应按需对接第三方系统。',
        ].join('\n'),
      ],
      '招标技术要求.txt'
    )
  );
  body.set(
    'catalog',
    new File(
      [
        [
          '\uFEFF功能编号,功能名称,功能描述',
          'A1,单点登录,支持单点登录。',
          'A2,审计日志导出,"支持审计日志导出，保留90天。\n可按用户筛选。"',
        ].join('\r\n'),
      ],
      '自有产品功能.csv'
    )
  );
  const response = await fetch(baseUrl + '/api/bid-comparison', {
    method: 'POST',
    body,
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const report = await response.json();
  assert.equal(report.catalogFile, '自有产品功能.csv');
  assert.deepEqual(
    report.requirements.map(({ status }: { status: string }) => status),
    ['match', 'gap', 'missing', 'review']
  );
  assert.deepEqual(report.requirements[0].source, {
    file: '招标技术要求.txt',
    page: null,
    line: 2,
    excerpt: '系统应支持单点登录。',
  });
  assert.deepEqual(report.requirements[1].candidates[0], {
    id: 'A2',
    row: 3,
    name: '审计日志导出',
    description: '支持审计日志导出，保留90天。\n可按用户筛选。',
  });
  assert.deepEqual(report.requirements[2].candidates, []);
  assert.deepEqual(report.requirements[3].candidates, []);
});

test('comparison rejects a missing catalog and a catalog without required columns', async () => {
  const body = new FormData();
  body.set('file', new File(['系统应支持单点登录。'], 'tender.txt'));
  const endpoint = baseUrl + '/api/bid-comparison';
  const missing = await fetch(endpoint, { method: 'POST', body });
  assert.equal(missing.status, 400);
  assert.deepEqual(await missing.json(), { error: 'missingCatalog' });
  body.set('catalog', new File(['name,price\nSSO,100'], 'features.csv'));
  const invalid = await fetch(endpoint, { method: 'POST', body });
  assert.equal(invalid.status, 422);
  assert.deepEqual(await invalid.json(), { error: 'invalidCatalog' });
});

test('comparison retains competing evidence and never treats negative support as a match', async () => {
  const body = new FormData();
  body.set(
    'file',
    new File(['必须支持批量导出。\n系统应支持 SAML 登录。'], 'tender.txt')
  );
  body.set(
    'catalog',
    new File(
      [
        [
          'name,description',
          '批量导出,支持批量导出。',
          '批量导出,仅支持单条导出。',
          'SAML 登录,不支持 SAML 登录。',
        ].join('\n'),
      ],
      'features.csv'
    )
  );
  const result = await fetch(baseUrl + '/api/bid-comparison', {
    method: 'POST',
    body,
  });
  assert.equal(result.status, 200);
  const report = await result.json();
  assert.equal(report.requirements[0].status, 'review');
  assert.equal(report.requirements[0].candidates.length, 2);
  assert.equal(report.requirements[1].status, 'missing');
  assert.equal(
    report.requirements[1].candidates[0].description,
    '不支持 SAML 登录。'
  );
});

test('the production upload route recognizes a scanned PDF with the packaged models', async () => {
  const { readFile } = await import('node:fs/promises');
  const { scannedPdf } = await import('../fixtures/scanned-pdf');
  const image = await readFile(
    new URL('../fixtures/tender-scan.jpg', import.meta.url)
  );
  const body = new FormData();
  body.set('file', new File([scannedPdf(image, true)], 'scan.pdf'));
  body.set(
    'catalog',
    new File(['name,description\n离线盘点,支持离线盘点。'], 'catalog.csv')
  );
  const response = await fetch(baseUrl + '/api/bid-comparison', {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(35_000),
  });
  assert.equal(response.status, 200, await response.clone().text());
  const report = await response.json();
  assert.deepEqual(report.ocrPages, [2]);
  assert.ok(
    report.requirements.some(
      (item: { source: { page: number; ocr?: boolean }; status: string }) =>
        item.source.page === 2 && item.source.ocr && item.status === 'match'
    )
  );
});

test('the home uses the review surface spacing contract and static SVG geometry', async () => {
  for (const path of ['/', '/zh']) {
    const response = await fetch(baseUrl + path);
    const html = (await response.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      ''
    );
    assert.match(html, /<main[^>]+estimate-home/);
    assert.equal(html.match(/class="[^"]*estimate-major-gap/g)?.length, 4);
    assert.doesNotMatch(
      html,
      /<radialGradient|review-glow|shadow-\[0_38px_100px/
    );
    assert.match(html, /id="sample-proof"[^>]+estimate-panel/);
    assert.match(html, /data-review-upload[^>]+estimate-panel/);
  }
});

test('home renders Puppertino actions, disclosure and segmented filters', async () => {
  for (const path of ['/', '/zh']) {
    const response = await fetch(baseUrl + path);
    assert.equal(response.status, 200);
    const html = (await response.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      ''
    );
    assert.match(html, /<a[^>]+p-button-primary/);
    assert.match(html, /<button[^>]+p-button-secondary/);
    assert.match(html, /data-review-upload[^>]+p-form/);
  }
});

test('all page families inherit the system surface and use shared Puppertino actions', async () => {
  for (const route of [
    '/zh',
    '/zh/sign-in',
    '/zh/sign-up',
    '/zh/docs',
    '/zh/pricing',
    '/zh/showcases',
    '/zh/updates',
    '/zh/chat',
    '/zh/ai-image-generator',
    '/zh/ai-music-generator',
    '/zh/ai-video-generator',
  ]) {
    const response = await fetch(baseUrl + route, { redirect: 'manual' });
    assert.equal(response.status, 200, route);
    const html = (await response.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      ''
    );
    assert.ok(
      /<body[^>]+data-design-system="puppertino"/.test(html),
      route + ' lacks the shared design'
    );
    assert.ok(
      !/noto_sans_mono|jetbrains_mono|merriweather/.test(html),
      route + ' still loads external typography'
    );
    assert.ok(
      !/from-purple-400|review-glow/.test(html),
      route + ' contains decorative effects'
    );
    if (route.endsWith('sign-in') || route.endsWith('sign-up')) {
      assert.ok(
        /data-slot="button"[^>]+p-button/.test(html),
        route + ' lacks a Puppertino action'
      );
    }
  }
});

test('the home links readers to its product preview and workflow', async () => {
  for (const path of ['/', '/zh']) {
    const response = await fetch(baseUrl + path);
    assert.equal(response.status, 200);
    const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    assert.match(html, /<nav[^>]+data-product-jump/);
    for (const id of ['sample-proof', 'analyze', 'workflow']) {
      assert.match(html, new RegExp('href="#' + id + '"'));
      assert.match(html, new RegExp('id="' + id + '"'));
    }
  }
});
