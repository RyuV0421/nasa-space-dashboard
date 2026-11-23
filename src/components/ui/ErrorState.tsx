import { errorCodeOf, errorMessageOf } from '@/lib/client/api';

import { AlertIcon, RefreshIcon } from './icons';

const HINTS: Record<string, string> = {
  RATE_LIMITED: 'NASA API 는 키 하나당 시간당 호출 수가 제한됩니다. 잠시 뒤 다시 시도해 주세요.',
  CONFIG: '배포 환경의 NASA_API_KEY 환경변수를 확인해 주세요.',
  NETWORK: '인터넷 연결 상태를 확인해 주세요.',
  TIMEOUT: 'NASA 서버가 느리게 응답하고 있습니다.',
};

interface ErrorStateProps {
  title?: string;
  error: unknown;
  onRetry?: () => void;
  /** 재시도 버튼 옆에 둘 추가 동작 */
  action?: React.ReactNode;
  compact?: boolean;
}

/** API 호출 실패 시 공통 에러 표시 */
export function ErrorState({ title = '데이터를 불러오지 못했습니다', error, onRetry, action, compact }: ErrorStateProps) {
  const code = errorCodeOf(error);
  const hint = code ? HINTS[code] : undefined;

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/[0.06] text-center ${
        compact ? 'px-4 py-6' : 'px-6 py-12'
      }`}
    >
      <span className="grid size-11 place-items-center rounded-full bg-rose-500/15 text-rose-300">
        <AlertIcon size={22} />
      </span>
      <div className="space-y-1">
        <p className="font-semibold text-rose-100">{title}</p>
        <p className="mx-auto max-w-xl text-sm text-rose-100/80">{errorMessageOf(error)}</p>
        {hint && <p className="mx-auto max-w-xl text-xs text-rose-100/60">{hint}</p>}
      </div>
      {(onRetry || action) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn btn-ghost">
              <RefreshIcon size={16} /> 다시 시도
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
