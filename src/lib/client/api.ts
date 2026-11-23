import type { SWRConfiguration } from 'swr';

import type { ApiErrorBody } from '@/lib/types';

/** 브라우저에서 우리 서버의 /api/nasa/... 만 호출한다. (NASA 를 직접 호출하지 않으므로 키가 노출되지 않음) */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function fetchJson<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { accept: 'application/json' } });
  } catch {
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.');
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const error = (body as Partial<ApiErrorBody> | null)?.error;
    throw new ApiError(
      res.status,
      error?.code ?? 'HTTP_ERROR',
      error?.message ?? `요청을 처리하지 못했습니다. (HTTP ${res.status})`,
    );
  }
  if (body === null) throw new ApiError(res.status, 'BAD_RESPONSE', '서버 응답을 해석하지 못했습니다.');
  return body as T;
}

export function errorCodeOf(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null;
}

export function errorMessageOf(error: unknown): string {
  return error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.';
}

/** 전역 SWR 설정: 4xx 는 재시도하지 않고, 네트워크·5xx 오류만 최대 2회 재시도 */
export const swrConfig: SWRConfiguration = {
  fetcher: fetchJson,
  revalidateOnFocus: false,
  dedupingInterval: 60_000,
  onErrorRetry(error, _key, _config, revalidate, { retryCount }) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) return;
    if (retryCount >= 2) return;
    setTimeout(() => revalidate({ retryCount }), 1_500 * 2 ** retryCount);
  },
};
