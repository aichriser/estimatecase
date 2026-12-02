import { copyFile, mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import chineseModel from '@tesseract.js-data/chi_sim';
import englishModel from '@tesseract.js-data/eng';
import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import { getDocumentProxy, getResolvedPDFJS, renderPageAsImage } from 'unpdf';

export const maxOcrPages = 4;
const canvasImport = () => import('@napi-rs/canvas');
const models = { eng: englishModel.langPath, chi_sim: chineseModel.langPath };
const languages = Object.keys(models);

type Pdf = Awaited<ReturnType<typeof getDocumentProxy>>;
let active = false;

export async function findScanPages(pdf: Pdf, pages: string[]) {
  const { OPS } = await getResolvedPDFJS();
  const imageOperators = new Set<number>([
    OPS.paintImageXObject,
    OPS.paintInlineImageXObject,
    OPS.paintImageXObjectRepeat,
    OPS.paintInlineImageXObjectGroup,
  ]);
  const scans: number[] = [];
  for (const [index, text] of pages.entries()) {
    const letters = text.match(/\p{L}/gu)?.length ?? 0;
    if (letters >= 96) continue;
    const page = await pdf.getPage(index + 1);
    const { fnArray, argsArray } = await page.getOperatorList();
    const containsScan = fnArray.some((operation, command) => {
      if (!imageOperators.has(operation)) return false;
      if (letters < 24) return true;
      const args = argsArray[command];
      if (operation === OPS.paintImageXObject) {
        return Number(args?.[1]) * Number(args?.[2]) >= 250_000;
      }
      if (operation === OPS.paintInlineImageXObject) {
        return Number(args?.[0]?.width) * Number(args?.[0]?.height) >= 250_000;
      }
      return false;
    });
    if (containsScan) {
      scans.push(index + 1);
      if (scans.length > maxOcrPages) break;
    }
  }
  return scans;
}

export async function recognizeScanPages(pdf: Pdf, pageNumbers: number[]) {
  if (active) return null;
  active = true;
  let worker: Worker | undefined;
  let modelDirectory: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expired = false;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        expired = true;
        reject(new Error('OCR timed out'));
      }, 25_000);
    });
    // Tesseract reports thread failures via errorHandler as well as job rejection.
    let workerFailure: (reason: unknown) => void;
    const failed = new Promise<never>((_, reject) => {
      workerFailure = reject;
    });
    const work = async () => {
      const directory = await mkdtemp(join(tmpdir(), 'estimatecase-ocr-'));
      modelDirectory = directory;
      await Promise.all(
        Object.entries(models).map(([code, path]) => {
          const source = dirname(path);
          const filename = `${code}.traineddata.gz`;
          return copyFile(
            join(source, '4.0.0_best_int', filename),
            join(directory, filename)
          );
        })
      );
      if (expired) throw new Error('OCR timed out');
      const created = await createWorker(languages, OEM.LSTM_ONLY, {
        langPath: directory,
        cacheMethod: 'none',
        errorHandler: (error) => workerFailure(error),
      });
      if (expired) {
        await created.terminate();
        throw new Error('OCR timed out');
      }
      worker = created;
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        user_defined_dpi: '240',
      });
      const results = new Map<number, string>();
      for (const number of pageNumbers) {
        const page = await pdf.getPage(number);
        const { width, height } = page.getViewport({ scale: 1 });
        const scale = Math.min(4, 2400 / Math.max(width, height));
        const image = await renderPageAsImage(pdf, number, {
          canvasImport,
          scale,
        });
        if (expired) throw new Error('OCR timed out');
        const { data } = await worker.recognize(Buffer.from(image), {
          rotateAuto: true,
        });
        const text = data.text
          .replace(
            /(\p{Script=Han})[\t ]+(?=\p{Script=Han}|[。！？、；，：])/gu,
            '$1'
          )
          .trim();
        if (/\p{L}/u.test(text)) results.set(number, text);
      }
      return results;
    };
    return await Promise.race([work(), deadline, failed]);
  } finally {
    expired = true;
    clearTimeout(timer);
    try {
      await worker?.terminate();
    } finally {
      const directory = modelDirectory;
      if (directory) {
        await Promise.allSettled(
          languages.map((code) =>
            unlink(join(directory, `${code}.traineddata.gz`))
          )
        );
        await rmdir(directory).catch(() => {});
      }
      active = false;
    }
  }
}
