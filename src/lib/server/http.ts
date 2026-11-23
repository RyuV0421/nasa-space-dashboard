import 'server-only';

import { redactSecrets, type ErrorCode } from './nasa';

interface CacheOptions {
  /** CDN(Vercel Edge) 캐시 시간(초) */
  sMaxAge: number;
  /** 만료 후에도 백그라운드 갱신 동안 이전 응답을 제공할 시간(초) */
  staleWhileRevalidate?: number;
}

/**
 * 성공 응답. CDN 캐시 헤더를 붙여서 같은 요청이 반복되어도 NASA API 를 다시 호출하지 않게 한다.
 * 마지막 안전장치로 응답 본문에 API 키가 섞여 있으면 지운다.
 */
export function jsonOk(data: unknown, cache: CacheOptions): Response {
  const swr = cache.staleWhileRevalidate ?? cache.sMaxAge;
  return new Response(redactSecrets(JSON.stringify(data)), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=0, s-maxage=${cache.sMaxAge}, stale-while-revalidate=${swr}`,
    },
  });
}

export function jsonError(status: number, code: ErrorCode, message: string): Response {
  return new Response(redactSecrets(JSON.stringify({ error: { code, message } })), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}
