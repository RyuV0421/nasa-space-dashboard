'use client';

import { useSearchParams } from 'next/navigation';
import useSWR from 'swr';

import { DateStepper } from '@/components/ui/DateStepper';
import { ErrorState } from '@/components/ui/ErrorState';
import { ShuffleIcon } from '@/components/ui/icons';
import { LoadingLabel, Skeleton } from '@/components/ui/Skeleton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { errorCodeOf } from '@/lib/client/api';
import { replaceSearchParams, useLocalToday } from '@/lib/client/hooks';
import { APOD_FIRST_DATE, isIsoDate, randomApodDate } from '@/lib/dates';
import type { Apod } from '@/lib/types';

import { ApodDetails } from './ApodDetails';
import { ApodMedia } from './ApodMedia';

/**
 * 기능 1: 오늘의 천문 사진 (APOD)
 * - 날짜는 URL ?date=YYYY-MM-DD 로 관리 → 공유 가능, 새로고침해도 유지
 * - 데이터는 /api/nasa/apod 를 통해서만 가져온다 (API 키는 서버에만 존재)
 */
export function ApodViewer() {
  const searchParams = useSearchParams();
  const paramDate = searchParams.get('date');
  const requestedDate = isIsoDate(paramDate) && paramDate >= APOD_FIRST_DATE ? paramDate : null;

  const latest = useSWR<Apod>('/api/nasa/apod');
  const current = useSWR<Apod>(requestedDate ? `/api/nasa/apod?date=${requestedDate}` : '/api/nasa/apod');
  const today = useLocalToday();

  const latestDate = latest.data?.date ?? null;
  const maxDate = latestDate ?? today ?? undefined;
  const shownDate = requestedDate ?? latestDate;

  function goTo(date: string | null) {
    replaceSearchParams({ date: date && date !== latestDate ? date : null });
  }

  return (
    <section id="apod" aria-labelledby="apod-title" className="panel scroll-mt-24 space-y-6">
      <SectionHeader
        id="apod-title"
        eyebrow="Astronomy Picture of the Day"
        title="오늘의 천문 사진"
        description="NASA가 1995년 6월부터 매일 한 장씩 소개하는 천문 사진입니다. 날짜를 골라 지난 사진도 볼 수 있어요."
      >
        {shownDate ? (
          <DateStepper label="APOD 날짜 선택" value={shownDate} min={APOD_FIRST_DATE} max={maxDate} onChange={goTo} />
        ) : (
          <Skeleton className="h-11 w-60 rounded-full" />
        )}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => goTo(null)}
          disabled={!requestedDate || requestedDate === latestDate}
        >
          최신
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={!latestDate}
          onClick={() => latestDate && goTo(randomApodDate(latestDate, Math.random()))}
        >
          <ShuffleIcon size={15} /> 랜덤
        </button>
      </SectionHeader>

      {current.error ? (
        ['NOT_PUBLISHED', 'NOT_FOUND', 'BAD_REQUEST'].includes(errorCodeOf(current.error) ?? '') ? (
          <ErrorState
            title="이 날짜의 사진이 없습니다"
            error={current.error}
            action={
              <button type="button" className="btn btn-primary" onClick={() => goTo(null)}>
                최신 사진 보기
              </button>
            }
          />
        ) : (
          <ErrorState title="천문 사진을 불러오지 못했습니다" error={current.error} onRetry={() => current.mutate()} />
        )
      ) : current.data ? (
        <article className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-8">
          <ApodMedia key={current.data.date} apod={current.data} />
          <ApodDetails apod={current.data} isLatest={current.data.date === latestDate} crossLink="gallery" />
        </article>
      ) : (
        <ApodSkeleton />
      )}
    </section>
  );
}

export function ApodSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-8">
      <LoadingLabel>천문 사진을 불러오는 중…</LoadingLabel>
      <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
      <div className="space-y-4">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-9 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <div className="space-y-2.5 pt-2">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className={`h-4 ${i === 6 ? 'w-2/3' : 'w-full'}`} />
          ))}
        </div>
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/** 페이지 프리렌더(서버) 시점에 보여 줄 전체 섹션 모양 */
export function ApodSectionFallback() {
  return (
    <section className="panel space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-8 w-56" />
      </div>
      <ApodSkeleton />
    </section>
  );
}
