import { extractText, getDocumentProxy } from 'unpdf';

import {
  analyzeBid,
  maxBidBytes,
  maxBidPages,
  type BidError,
} from '@/shared/lib/bid-analysis';

export const runtime = 'nodejs';

function reject(error: BidError, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return reject('missing', 400);

  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBidBytes + 64 * 1024) {
        void reader.cancel().catch(() => {});
        return reject('size', 413);
      }
      chunks.push(value);
    }
    const incoming = new Response(Uint8Array.from(Buffer.concat(chunks)), {
      headers: request.headers,
    });
    const file = (await incoming.formData()).get('file');
    if (!(file instanceof File) || !file.size) return reject('missing', 400);
    if (file.size > maxBidBytes) return reject('size', 413);

    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'txt' && extension !== 'pdf')
      return reject('unsupported', 415);
    const data = await file.arrayBuffer();
    let pages: string[];
    if (extension === 'pdf') {
      const pdf = await getDocumentProxy(data, { maxImageSize: 16_777_216 });
      try {
        if (pdf.numPages > maxBidPages) return reject('limit', 422);
        pages = (await extractText(pdf, { mergePages: false })).text;
      } finally {
        await pdf.destroy();
      }
    } else {
      pages = [new TextDecoder('utf-8', { fatal: true }).decode(data)];
    }
    if (!pages.some((page) => page.trim())) return reject('unreadable', 422);
    if (pages.reduce((total, page) => total + page.length, 0) > 40_000) {
      return reject('limit', 422);
    }

    const report = analyzeBid(pages, extension === 'pdf');
    if (report.requirements.length > 150) return reject('limit', 422);
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return reject('unreadable', 422);
  }
}
