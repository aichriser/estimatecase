export async function POST(_request: Request) {
  return Response.json({ error: 'EMAIL_DEMO_RETIRED' }, { status: 410 });
}
