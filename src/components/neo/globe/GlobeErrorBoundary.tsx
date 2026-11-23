'use client';

import { catchError, type ErrorInfo } from 'next/error';

import { AlertIcon } from '@/components/ui/icons';

/** WebGL 을 쓸 수 없는 기기 등에서 3D 지구만 대체 화면으로 바꾸고 나머지 페이지는 그대로 둔다 */
function GlobeFallback(_props: object, { error, retry }: ErrorInfo) {
  return (
    <div className="grid size-full place-items-center p-6 text-center">
      <div className="max-w-sm space-y-3">
        <AlertIcon size={28} className="mx-auto text-amber-300" />
        <p className="font-semibold text-white">3D 지구를 표시할 수 없습니다</p>
        <p className="text-sm text-slate-400">
          이 브라우저나 기기에서 WebGL을 사용할 수 없는 것 같아요. 오른쪽 목록과 아래 관측 명소 표는 그대로 이용할 수
          있습니다.
        </p>
        <p className="text-xs text-slate-500">{error instanceof Error ? error.message : String(error)}</p>
        <button type="button" onClick={() => retry()} className="btn btn-ghost">
          다시 시도
        </button>
      </div>
    </div>
  );
}

export const GlobeErrorBoundary = catchError(GlobeFallback);
