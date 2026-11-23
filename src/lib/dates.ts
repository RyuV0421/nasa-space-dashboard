/** 날짜 유틸 (YYYY-MM-DD 문자열 기반, 서버·클라이언트 공용) */

/** APOD 첫 게시일 */
export const APOD_FIRST_DATE = '1995-06-16';
export const APOD_FIRST_MONTH = '1995-06';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DAY_MS = 86_400_000;
const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m, d];
}

/** 실제로 존재하는 YYYY-MM-DD 날짜인지 검사 */
export function isIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isIsoMonth(value: string | null | undefined): value is string {
  return !!value && ISO_MONTH.test(value);
}

/** YYYY-MM-DD 의 UTC 자정(ms) */
export function isoToUtcMs(iso: string): number {
  const [y, m, d] = parts(iso);
  return Date.UTC(y, m - 1, d);
}

export function utcMsToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return utcMsToIso(isoToUtcMs(iso) + days * DAY_MS);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((isoToUtcMs(toIso) - isoToUtcMs(fromIso)) / DAY_MS);
}

export function minIso(a: string, b: string): string {
  return a < b ? a : b;
}

export function maxIso(a: string, b: string): string {
  return a > b ? a : b;
}

/** 서버(UTC) 기준 오늘 */
export function utcTodayIso(nowMs: number): string {
  return utcMsToIso(nowMs);
}

/** 브라우저 현지 시간 기준 오늘. 렌더 중이 아니라 이벤트/스냅샷 함수에서만 호출할 것. */
export function localTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

export function previousMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function monthBounds(ym: string): { first: string; last: string } {
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${ym}-01`, last: `${ym}-${String(lastDay).padStart(2, '0')}` };
}

/** "2026년 11월 22일 (일)" */
export function formatDateKo(iso: string): string {
  const [y, m, d] = parts(iso);
  const weekday = WEEKDAYS_KO[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}년 ${m}월 ${d}일 (${weekday})`;
}

/** "11월 22일 (일)" */
export function formatShortDateKo(iso: string): string {
  const [y, m, d] = parts(iso);
  const weekday = WEEKDAYS_KO[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 (${weekday})`;
}

/** "2026년 11월" */
export function formatMonthKo(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${y}년 ${m}월`;
}

/** APOD 날짜 범위 안의 임의 날짜 */
export function randomApodDate(latestIso: string, random: number): string {
  const span = daysBetween(APOD_FIRST_DATE, latestIso);
  return addDays(APOD_FIRST_DATE, Math.floor(random * (span + 1)));
}
