import type { NextRequest } from 'next/server';

import { addDays, isIsoMonth, monthOf, utcTodayIso } from '@/lib/dates';
import { getApodMonth } from '@/lib/server/apod';
import { jsonError, jsonOk } from '@/lib/server/http';

// APOD 피드 응답이 느릴 때(월 단위 수백 KB)를 대비한 실행 시간 여유
export const maxDuration = 60;

/**
 * GET /api/nasa/apod/gallery              → 최신 사진이 있는 달의 APOD 목록
 * GET /api/nasa/apod/gallery?month=YYYY-MM → 해당 달의 APOD 목록
 */
export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get('month');
  if (month !== null && !isIsoMonth(month)) {
    return jsonError(400, 'BAD_REQUEST', 'month 는 YYYY-MM 형식이어야 합니다.');
  }

  const result = await getApodMonth(month);
  if (!result.ok) return jsonError(result.status, result.code, result.message);

  // 최근 두 달은 새 사진이 추가될 수 있으므로 짧게, 그 이전 달은 길게 캐시
  const recentMonth = monthOf(addDays(utcTodayIso(Date.now()), -40));
  const isRecent = month === null || result.data.month >= recentMonth;
  return jsonOk(
    result.data,
    isRecent ? { sMaxAge: 900, staleWhileRevalidate: 3_600 } : { sMaxAge: 86_400, staleWhileRevalidate: 604_800 },
  );
}
