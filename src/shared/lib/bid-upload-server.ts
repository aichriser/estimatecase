import {
  createIsomorphicCanvasFactory,
  extractText,
  getDocumentProxy,
} from 'unpdf';

import { maxBidBytes, maxBidPages } from './bid-analysis';
import { maxInterviewBytes, type CatalogIssue } from './bid-comparison';
import {
  findScanPages,
  maxOcrPages,
  recognizeScanPages,
} from './bid-ocr-server';
import { readWordParagraphs } from './bid-word-server';

type TenderDocument = {
  pages: string[];
  isPdf: boolean;
  file: string;
  kind?: 'word';
  ocrPages?: number[];
  ocrUnreadablePages?: number[];
};

export class BidUploadError extends Error {
  constructor(
    public code: string,
    public status: number,
    public detail?: { row: number; issue: CatalogIssue }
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

export async function readTender(
  file: FormDataEntryValue | null,
  allowWord = false
): Promise<TenderDocument> {
  if (!(file instanceof File) || !file.size)
    throw new BidUploadError('missing', 400);
  if (file.size > maxBidBytes) throw new BidUploadError('size', 413);
  const isWord = allowWord && /\.docx$/i.test(file.name);
  if (!isWord && !/\.(pdf|txt)$/i.test(file.name))
    throw new BidUploadError('unsupported', 415);

  const isPdf = /\.pdf$/i.test(file.name);
  const data = await file.arrayBuffer();
  let pages: string[];
  const ocrPages: number[] = [];
  const ocrUnreadablePages: number[] = [];
  if (isPdf) {
    const CanvasFactory = allowWord
      ? await createIsomorphicCanvasFactory(() => import('@napi-rs/canvas'))
      : undefined;
    const pdf = await getDocumentProxy(data, {
      maxImageSize: 16_777_216,
      ...(CanvasFactory ? { CanvasFactory } : {}),
    });
    try {
      if (pdf.numPages > maxBidPages) throw new BidUploadError('limit', 422);
      pages = (await extractText(pdf, { mergePages: false })).text;
      if (allowWord) {
        const scanPages = await findScanPages(pdf, pages);
        if (scanPages.length > maxOcrPages)
          throw new BidUploadError('ocrLimit', 422);
        if (scanPages.length) {
          const recognized = await recognizeScanPages(pdf, scanPages).catch(
            () => {
              throw new BidUploadError('ocrFailed', 503);
            }
          );
          if (!recognized) throw new BidUploadError('ocrBusy', 503);
          for (const number of scanPages) {
            const text = recognized.get(number);
            if (text) {
              pages[number - 1] = text;
              ocrPages.push(number);
            } else {
              ocrUnreadablePages.push(number);
            }
          }
          if (!ocrPages.length && !pages.some((page) => /\p{L}/u.test(page)))
            throw new BidUploadError('ocrUnreadable', 422);
        }
      }
    } finally {
      await pdf.destroy();
    }
  } else if (isWord) {
    pages = [(await readWordParagraphs(data)).join('\n')];
  } else {
    pages = [new TextDecoder('utf-8', { fatal: true }).decode(data)];
  }
  if (!pages.some((page) => page.trim()))
    throw new BidUploadError('unreadable', 422);
  if (pages.reduce((total, page) => total + page.length, 0) > 40_000) {
    throw new BidUploadError('limit', 422);
  }
  return {
    pages,
    isPdf,
    file: file.name,
    kind: isWord ? ('word' as const) : undefined,
    ...(ocrPages.length ? { ocrPages } : {}),
    ...(ocrUnreadablePages.length ? { ocrUnreadablePages } : {}),
  };
}

export function bidUploadErrorResponse(error: unknown) {
  if (error instanceof BidUploadError) {
    return Response.json(
      { error: error.code, ...error.detail },
      { status: error.status }
    );
  }
  return Response.json({ error: 'unreadable' }, { status: 422 });
}

export async function readInterview(value: FormDataEntryValue | null) {
  if (value === null) return undefined;
  if (!(value instanceof File) || !/\.txt$/i.test(value.name))
    throw new BidUploadError('unsupportedInterview', 415);
  if (value.size > maxInterviewBytes)
    throw new BidUploadError('interviewSize', 413);
  const text = await value.arrayBuffer().then((buffer) => {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      throw new BidUploadError('invalidInterview', 422);
    }
  });
  if (!text.trim() || text.includes('\0'))
    throw new BidUploadError('invalidInterview', 422);
  return { file: value.name, pages: [text], isPdf: false };
}
