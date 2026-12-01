import { extractText, getDocumentProxy } from 'unpdf';

import { maxBidBytes, maxBidPages } from './bid-analysis';

export class BidUploadError extends Error {
  constructor(
    public code: string,
    public status: number
  ) {
    super(code);
  }
}

export async function readBidForm(request: Request, maxBytes: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new BidUploadError('missing', 400);

  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes + 64 * 1024) {
        void reader.cancel().catch(() => {});
        throw new BidUploadError('size', 413);
      }
      chunks.push(value);
    }
    return await new Response(Uint8Array.from(Buffer.concat(chunks)), {
      headers: request.headers,
    }).formData();
  } finally {
    reader.releaseLock();
  }
}

export async function readTender(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size)
    throw new BidUploadError('missing', 400);
  if (file.size > maxBidBytes) throw new BidUploadError('size', 413);
  if (!/\.(pdf|txt)$/i.test(file.name))
    throw new BidUploadError('unsupported', 415);

  const isPdf = /\.pdf$/i.test(file.name);
  const data = await file.arrayBuffer();
  let pages: string[];
  if (isPdf) {
    const pdf = await getDocumentProxy(data, { maxImageSize: 16_777_216 });
    try {
      if (pdf.numPages > maxBidPages) throw new BidUploadError('limit', 422);
      pages = (await extractText(pdf, { mergePages: false })).text;
    } finally {
      await pdf.destroy();
    }
  } else {
    pages = [new TextDecoder('utf-8', { fatal: true }).decode(data)];
  }
  if (!pages.some((page) => page.trim()))
    throw new BidUploadError('unreadable', 422);
  if (pages.reduce((total, page) => total + page.length, 0) > 40_000) {
    throw new BidUploadError('limit', 422);
  }
  return { pages, isPdf, file: file.name };
}

export function bidUploadErrorResponse(error: unknown) {
  if (error instanceof BidUploadError) {
    return Response.json({ error: error.code }, { status: error.status });
  }
  return Response.json({ error: 'unreadable' }, { status: 422 });
}
