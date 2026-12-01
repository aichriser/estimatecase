import { analyzeBid, maxBidBytes } from '@/shared/lib/bid-analysis';
import {
  BidUploadError,
  bidUploadErrorResponse,
  readBidForm,
  readTender,
} from '@/shared/lib/bid-upload-server';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const form = await readBidForm(request, maxBidBytes);
    const { pages, isPdf } = await readTender(form.get('file'));
    const report = analyzeBid(pages, isPdf);
    if (report.requirements.length > 150)
      throw new BidUploadError('limit', 422);
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return bidUploadErrorResponse(error);
  }
}
