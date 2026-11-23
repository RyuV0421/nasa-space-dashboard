import type { NextRequest } from 'next/server';

import { jsonError, jsonOk } from '@/lib/server/http';
import { getNeoOrbits } from '@/lib/server/neo';
import { parseNeoRange } from '@/lib/server/params';

// 캐시가 비어 있을 때 소행성 수십 개의 궤도를 NASA 에서 가져오므로 실행 시간 여유를 둔다
export const maxDuration = 60;

/**
 * GET /api/nasa/neo/orbits?start=YYYY-MM-DD&days=1~7
 * 같은 기간 소행성들의 궤도 요소 (NeoWs Lookup API). 3D 위치 계산에 사용한다.
 * 임의의 id 목록을 받지 않고 기간만 받는다 → 외부에서 이 경로로 API 한도를 소모시키기 어렵다.
 */
export async function GET(request: NextRequest) {
  const range = parseNeoRange(request.nextUrl.searchParams);
  if (!range.ok) return jsonError(range.status, range.code, range.message);

  const result = await getNeoOrbits(range.data.start, range.data.days);
  if (!result.ok) return jsonError(result.status, result.code, result.message);

  return jsonOk(result.data, { sMaxAge: 21_600, staleWhileRevalidate: 86_400 });
}
