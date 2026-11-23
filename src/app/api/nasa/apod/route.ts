import type { NextRequest } from 'next/server';

import { APOD_FIRST_DATE, addDays, isIsoDate, utcTodayIso } from '@/lib/dates';
import { getApodByDate } from '@/lib/server/apod';
import { jsonError, jsonOk } from '@/lib/server/http';

/**
 * GET /api/nasa/apod            → 가장 최근 천문 사진
 * GET /api/nasa/apod?date=YYYY-MM-DD → 해당 날짜의 천문 사진
 */
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get('date');

  if (date !== null) {
    const latestPossible = addDays(utcTodayIso(Date.now()), 1); // 시간대 차이를 고려해 하루 여유
    if (!isIsoDate(date)) {
      return jsonError(400, 'BAD_REQUEST', '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)');
    }
    if (date < APOD_FIRST_DATE) {
      return jsonError(400, 'BAD_REQUEST', `APOD는 ${APOD_FIRST_DATE}부터 게시되었습니다.`);
    }
    if (date > latestPossible) {
      return jsonError(400, 'BAD_REQUEST', `${date}은(는) 아직 오지 않은 날짜입니다.`);
    }
  }

  const result = await getApodByDate(date);
  if (!result.ok) return jsonError(result.status, result.code, result.message);

  return jsonOk(
    result.data,
    date ? { sMaxAge: 86_400, staleWhileRevalidate: 604_800 } : { sMaxAge: 900, staleWhileRevalidate: 3_600 },
  );
}
