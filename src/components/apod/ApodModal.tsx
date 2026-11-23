'use client';

import { useLayoutEffect, useRef } from 'react';

import { ErrorState } from '@/components/ui/ErrorState';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from '@/components/ui/icons';
import { formatDateKo } from '@/lib/dates';
import type { Apod } from '@/lib/types';

import { ApodDetails } from './ApodDetails';
import { ApodMedia } from './ApodMedia';
import { ApodSkeleton } from './ApodViewer';

interface ApodModalProps {
  open: boolean;
  apod: Apod | null;
  error: unknown;
  onRetry: () => void;
  /** 사용자가 닫았을 때 (ESC, 닫기 버튼, 바깥 클릭) */
  onClose: () => void;
  /** 더 최근 사진 */
  onNewer?: () => void;
  /** 더 이전 사진 */
  onOlder?: () => void;
}

/**
 * 갤러리 사진 크게 보기 (네이티브 <dialog>)
 * 열림 여부는 URL(?d=날짜)에서 받는다 → 다른 메뉴로 이동했다 돌아와도 상태가 꼬이지 않는다.
 */
export function ApodModal({ open, apod, error, onRetry, onClose, onNewer, onOlder }: ApodModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closingByCode = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      // URL 변경이나 화면 숨김(<Activity>)으로 닫히는 경우: onClose 를 다시 부르지 않도록 표시
      if (dialog.open) {
        closingByCode.current = true;
        dialog.close();
      }
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={apod ? `${apod.title} 크게 보기` : '천문 사진 크게 보기'}
      onClose={() => {
        if (closingByCode.current) {
          closingByCode.current = false;
          return;
        }
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' && onNewer) onNewer();
        if (event.key === 'ArrowRight' && onOlder) onOlder();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(76rem,calc(100vw-2rem))] max-w-none overflow-y-auto rounded-3xl border border-white/10 bg-space-900 p-0 text-slate-200 shadow-2xl shadow-black/60 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-white/10 bg-space-900/90 px-3 py-2.5 backdrop-blur sm:px-4">
            <div className="flex items-center gap-1">
              <button type="button" className="icon-btn" onClick={onNewer} disabled={!onNewer} aria-label="더 최근 사진">
                <ChevronLeftIcon />
              </button>
              <button type="button" className="icon-btn" onClick={onOlder} disabled={!onOlder} aria-label="더 이전 사진">
                <ChevronRightIcon />
              </button>
              <span className="ml-1 hidden text-xs text-slate-500 sm:inline">← → 키로 이동</span>
            </div>
            <p className="truncate text-sm font-medium text-slate-300">{apod ? formatDateKo(apod.date) : ''}</p>
            <button
              type="button"
              className="icon-btn"
              onClick={() => dialogRef.current?.close()}
              aria-label="닫기"
              autoFocus
            >
              <CloseIcon />
            </button>
          </div>
          <div className="p-4 sm:p-6">
            {error ? (
              <ErrorState title="사진을 불러오지 못했습니다" error={error} onRetry={onRetry} />
            ) : apod ? (
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <ApodMedia key={apod.date} apod={apod} />
                <ApodDetails apod={apod} crossLink="dashboard" headingLevel="h2" />
              </div>
            ) : (
              <ApodSkeleton />
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
