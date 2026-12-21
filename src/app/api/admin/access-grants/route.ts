import { NextRequest } from 'next/server';
import { forwardToHono } from '@/lib/apiProxy';

export const fetchCache = 'force-no-store';

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const path = qs ? `/api/admin/access-grants?${qs}` : '/api/admin/access-grants';
  return forwardToHono(request, path);
}
