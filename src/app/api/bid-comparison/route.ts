import { maxBidBytes } from '@/shared/lib/bid-analysis';
import { maxCatalogBytes } from '@/shared/lib/bid-comparison';
import { compareTender, readCatalog } from '@/shared/lib/bid-comparison-server';
import {
  bidUploadErrorResponse,
  readBidForm,
  readTender,
} from '@/shared/lib/bid-upload-server';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const form = await readBidForm(request, maxBidBytes + maxCatalogBytes);
    const catalog = await readCatalog(form.get('catalog'));
    const tender = await readTender(form.get('file'), true);
    const report = compareTender(tender, catalog);
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return bidUploadErrorResponse(error);
  }
}
