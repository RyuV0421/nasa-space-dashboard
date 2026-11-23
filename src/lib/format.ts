/** 숫자·시각 표시 형식 (클라이언트 컴포넌트에서 사용) */

const integerFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });

export function formatInt(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? '—' : integerFormat.format(value);
}

export function formatFixed(value: number | null | undefined, digits: number): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** 31,460,548 → "3,146만" / 1.2e9 → "12.0억" (한국어 큰 수 단위) */
export function formatKoreanUnit(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e8) return `${formatFixed(value / 1e8, 1)}억`;
  if (abs >= 1e4) return `${formatInt(value / 1e4)}만`;
  return formatInt(value);
}

/** 거리(km)를 "3,146만 km" 처럼 짧게 */
export function formatDistanceShort(km: number): string {
  return `${formatKoreanUnit(km)} km`;
}

/** 지름 범위 "12 ~ 26 m" */
export function formatDiameterRange(minM: number | null, maxM: number | null): string {
  if (minM == null || maxM == null) return '—';
  if (maxM >= 1000) return `${formatFixed(minM / 1000, 2)} ~ ${formatFixed(maxM / 1000, 2)} km`;
  return `${formatInt(minM)} ~ ${formatInt(maxM)} m`;
}

const localDateTime = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const localTime = new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const localZone = new Intl.DateTimeFormat('ko-KR', { timeZoneName: 'short' });

/** 브라우저 시간대 기준 "11월 24일 (화) 08:08" */
export function formatLocalDateTime(ms: number): string {
  return localDateTime.format(ms);
}

/** 브라우저 시간대 기준 "08:08" */
export function formatLocalTime(ms: number): string {
  return localTime.format(ms);
}

/** 브라우저 시간대 이름 (예: "GMT+9") */
export function localTimeZoneLabel(ms: number): string {
  return localZone.formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value ?? '';
}

/** "2026-11-23 23:08 UTC" */
export function formatUtc(ms: number): string {
  return `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** 문자열을 HTML 에 안전하게 넣기 위한 이스케이프 (3D 지구 툴팁용) */
export function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

/** 소행성 이름의 바깥 괄호 제거: "(2019 SB6)" → "2019 SB6" */
export function cleanAsteroidName(name: string): string {
  const trimmed = name.trim();
  return /^\([^()]+\)$/.test(trimmed) ? trimmed.slice(1, -1) : trimmed;
}
