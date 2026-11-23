import 'server-only';

/**
 * NASA API 호출 공통 모듈 (서버 전용)
 *
 * - API 키는 process.env.NASA_API_KEY 에서만 읽고, 이 파일 밖으로 내보내지 않는다.
 * - 'server-only' import 덕분에 클라이언트 컴포넌트가 이 파일을 import 하면 빌드가 실패한다.
 * - NASA 응답 원문은 그대로 브라우저에 넘기지 않는다. (NeoWs 응답의 links 필드에는 api_key 가 들어 있다)
 */

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'NOT_FOUND'
  | 'NOT_PUBLISHED'
  | 'RATE_LIMITED'
  | 'CONFIG'
  | 'TIMEOUT'
  | 'UPSTREAM';

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: ErrorCode; message: string };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function fail(status: number, code: ErrorCode, message: string): Result<never> {
  return { ok: false, status, code, message };
}

const NASA_API_BASE = 'https://api.nasa.gov';
let warnedAboutDemoKey = false;

function getNasaApiKey(): string {
  const key = process.env.NASA_API_KEY?.trim();
  if (key) return key;
  if (!warnedAboutDemoKey) {
    warnedAboutDemoKey = true;
    console.warn(
      '[nasa] NASA_API_KEY 환경변수가 없어 DEMO_KEY 로 호출합니다. (IP당 시간당 30회 제한) .env.local 또는 Vercel 환경변수를 설정하세요.',
    );
  }
  return 'DEMO_KEY';
}

/** 문자열에서 API 키 흔적을 지운다 (응답·로그 안전장치) */
export function redactSecrets(text: string): string {
  const key = process.env.NASA_API_KEY?.trim();
  let out = key ? text.split(key).join('[REDACTED]') : text;
  out = out.replace(/api_key=[^&\s"'<>]+/gi, 'api_key=[REDACTED]');
  return out;
}

function isTimeoutError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
}

function networkFailure(err: unknown, serviceName: string): Result<never> {
  if (isTimeoutError(err)) {
    return fail(504, 'TIMEOUT', `${serviceName} 응답이 너무 늦습니다. 잠시 후 다시 시도해 주세요.`);
  }
  return fail(502, 'UPSTREAM', `${serviceName}에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.`);
}

function translateUpstreamMessage(message: string): string {
  const range = /Date must be between (.+?) and (.+?)\.?$/i.exec(message);
  if (range) return `날짜는 ${range[1]} ~ ${range[2]} 사이여야 합니다.`;
  if (/does not match format|Date Format Exception/i.test(message)) {
    return '날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)';
  }
  return message ? redactSecrets(message).slice(0, 200) : '요청 값이 올바르지 않습니다.';
}

function mapNasaError(status: number, body: unknown): Result<never> {
  const b = (body ?? {}) as {
    msg?: unknown;
    error_message?: unknown;
    error?: { code?: unknown };
  };
  const gatewayCode = typeof b.error?.code === 'string' ? b.error.code : '';
  const upstreamMessage =
    (typeof b.msg === 'string' && b.msg) || (typeof b.error_message === 'string' && b.error_message) || '';

  if (status === 429 || gatewayCode === 'OVER_RATE_LIMIT') {
    return fail(429, 'RATE_LIMITED', 'NASA API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (status === 401 || status === 403 || gatewayCode.startsWith('API_KEY')) {
    // 키 문제는 사용자 잘못이 아니므로 500 으로 돌려준다 (키 값은 절대 노출하지 않음)
    return fail(500, 'CONFIG', '서버에 설정된 NASA API 키가 올바르지 않거나 만료되었습니다.');
  }
  if (status === 400) return fail(400, 'BAD_REQUEST', translateUpstreamMessage(upstreamMessage));
  if (status === 404) return fail(404, 'NOT_FOUND', '요청한 데이터를 찾을 수 없습니다.');
  return fail(502, 'UPSTREAM', `NASA API 서버에서 오류가 발생했습니다. (HTTP ${status})`);
}

/** api.nasa.gov JSON 호출 (키는 여기서만 붙인다) */
export async function requestNasaJson(
  path: string,
  params: Record<string, string>,
  timeoutMs = 15_000,
): Promise<Result<unknown>> {
  const url = new URL(path, NASA_API_BASE);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set('api_key', getNasaApiKey());

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    return networkFailure(err, 'NASA API');
  }

  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return mapNasaError(res.status, body);
  if (body === null) return fail(502, 'UPSTREAM', 'NASA API 응답을 해석하지 못했습니다.');
  return ok(body);
}

/** 키가 필요 없는 공개 URL 의 텍스트 호출 (NASA Science 피드 등) */
export async function requestText(url: string, serviceName: string, timeoutMs = 20_000): Promise<Result<string>> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    return networkFailure(err, serviceName);
  }
  if (!res.ok) return fail(502, 'UPSTREAM', `${serviceName}에서 오류가 발생했습니다. (HTTP ${res.status})`);
  try {
    return ok(await res.text());
  } catch (err) {
    return networkFailure(err, serviceName);
  }
}

/** 동시 실행 개수를 제한하며 비동기 작업을 실행 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function toText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/** http:// 를 https:// 로, // 로 시작하는 주소를 https: 로 보정 (혼합 콘텐츠 차단 방지) */
export function toHttps(url: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
  return trimmed.startsWith('https://') ? trimmed : null;
}
