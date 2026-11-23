import type { NextRequest } from 'next/server';

import { jsonError, jsonOk } from '@/lib/server/http';
import { getNeoFeed } from '@/lib/server/neo';
import { parseNeoRange } from '@/lib/server/params';

/**
 * GET /api/nasa/neo/feed?start=YYYY-MM-DD&days=1~7
 * 해당 기간 지구에 접근하는 근지구 소행성 목록 (NeoWs Feed API)
 */
export async function GET(request: NextRequest) {
  const range = parseNeoRange(request.nextUrl.searchParams);
  if (!range.ok) return jsonError(range.status, range.code, range.message);

  const result = await getNeoFeed(range.data.start, range.data.days);
  if (!result.ok) return jsonError(result.status, result.code, result.message);

  return jsonOk(result.data, { sMaxAge: 1_800, staleWhileRevalidate: 7_200 });
}
