'use client'; // 에러 경계는 클라이언트 컴포넌트여야 한다

import { useEffect } from 'react';

import { AlertIcon, RefreshIcon } from '@/components/ui/icons';

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-rose-500/15 text-rose-300">
        <AlertIcon size={28} />
      </span>
      <h1 className="text-2xl font-bold text-white">화면을 표시하는 중 문제가 생겼습니다</h1>
      <p className="text-sm text-slate-400">일시적인 문제일 수 있습니다. 다시 시도해 주세요.</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary">
        <RefreshIcon size={16} /> 다시 시도
      </button>
    </div>
  );
}
