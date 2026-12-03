import { maxBidBytes } from '@/shared/lib/bid-analysis';
import {
  maxCatalogBytes,
  maxInterviewBytes,
} from '@/shared/lib/bid-comparison';
import {
  compareTender,
  readCatalog,
  reviewInterview,
} from '@/shared/lib/bid-comparison-server';
import {
  bidUploadErrorResponse,
  readBidForm,
  readInterview,
  readTender,
} from '@/shared/lib/bid-upload-server';
import { buildWorkPlan } from '@/shared/lib/bid-work-plan-server';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const form = await readBidForm(
      request,
      maxBidBytes + maxCatalogBytes + maxInterviewBytes
    );
    const interview = await readInterview(form.get('interview'));
    const catalog = await readCatalog(form.get('catalog'));
    const tender = await readTender(form.get('file'), true);
    const report = compareTender(tender, catalog);
    if (interview)
      report.interview = reviewInterview(
        interview,
        catalog,
        report.requirements
      );
    report.workPlan = await buildWorkPlan(report, {
      enabled: form.get('ai') === 'true',
      locale: form.get('locale') === 'en' ? 'en' : 'zh',
      signal: request.signal,
    });
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return bidUploadErrorResponse(error);
  }
}
