import 'server-only';

import { isIsoDate, utcTodayIso } from '@/lib/dates';

import { fail, ok, type Result } from './nasa';

/** NeoWs 조회 기간 파라미터 검증: ?start=YYYY-MM-DD&days=1~7 */
export function parseNeoRange(params: URLSearchParams): Result<{ start: string; days: number }> {
  const start = params.get('start') ?? utcTodayIso(Date.now());
  const daysRaw = params.get('days') ?? '1';
  const days = Number(daysRaw);

  if (!isIsoDate(start) || start < '1900-01-01' || start > '2199-12-31') {
    return fail(400, 'BAD_REQUEST', 'start 는 1900-01-01 ~ 2199-12-31 사이의 YYYY-MM-DD 날짜여야 합니다.');
  }
  if (!/^\d+$/.test(daysRaw) || days < 1 || days > 7) {
    return fail(400, 'BAD_REQUEST', 'days 는 1 ~ 7 사이의 정수여야 합니다. (NeoWs 는 한 번에 최대 7일 조회)');
  }
  return ok({ start, days });
}
