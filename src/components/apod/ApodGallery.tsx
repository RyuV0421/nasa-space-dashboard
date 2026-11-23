'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';

import { ErrorState } from '@/components/ui/ErrorState';
import { PhotoIcon, SearchIcon, VideoIcon } from '@/components/ui/icons';
import { LoadingLabel, Skeleton } from '@/components/ui/Skeleton';
import { replaceSearchParams } from '@/lib/client/hooks';
import { APOD_FIRST_MONTH, formatMonthKo, formatShortDateKo, isIsoDate, isIsoMonth, monthOf } from '@/lib/dates';
import type { Apod, ApodGalleryResponse } from '@/lib/types';

import { ApodModal } from './ApodModal';

type MediaFilter = 'all' | 'image' | 'video';

const FILTERS: { value: MediaFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'image', label: '사진' },
  { value: 'video', label: '영상' },
];

/** 검색·필터 없이 스크롤할 때 자동으로 불러올 최대 개월 수 (그 이상은 버튼으로) */
const AUTO_LOAD_MONTHS = 6;

/**
 * 기능 4: 매일 업데이트되는 천문 사진 갤러리
 * - 달 단위로 /api/nasa/apod/gallery?month=YYYY-MM 을 불러와 이어 붙인다 (무한 스크롤)
 * - URL: ?from=YYYY-MM (시작 달), ?d=YYYY-MM-DD (크게 보기)
 */
export function ApodGallery() {
  const searchParams = useSearchParams();
  const fromParam = searchParams.get('from');
  const from = isIsoMonth(fromParam) ? fromParam : null;
  const dParam = searchParams.get('d');
  const openDate = isIsoDate(dParam) ? dParam : null;

  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const filtering = mediaFilter !== 'all' || normalizedQuery !== '';

  const latest = useSWR<Apod>('/api/nasa/apod');
  const latestMonth = latest.data ? monthOf(latest.data.date) : undefined;

  const { data, error, size, setSize, isLoading, mutate } = useSWRInfinite<ApodGalleryResponse>(
    (index, previous: ApodGalleryResponse | null) => {
      if (index === 0) return from ? `/api/nasa/apod/gallery?month=${from}` : '/api/nasa/apod/gallery';
      return previous?.previousMonth ? `/api/nasa/apod/gallery?month=${previous.previousMonth}` : null;
    },
    { revalidateFirstPage: false },
  );

  const pages = data ?? [];
  const hasMore = !!pages[pages.length - 1]?.previousMonth;
  const loadingMore = isLoading || (size > 0 && data !== undefined && data[size - 1] === undefined);

  function matches(item: Apod) {
    if (mediaFilter !== 'all' && item.mediaType !== mediaFilter) return false;
    if (!normalizedQuery) return true;
    return item.title.toLowerCase().includes(normalizedQuery) || item.explanation.toLowerCase().includes(normalizedQuery);
  }

  const visibleItems = pages.flatMap((page) => page.items.filter(matches));
  const allItems = pages.flatMap((page) => page.items);

  // 크게 보기: 목록에 있으면 그대로, 없으면(공유 링크로 들어온 경우) 단건 조회
  const listed = openDate ? allItems.find((item) => item.date === openDate) : undefined;
  const single = useSWR<Apod>(openDate && !listed && !isLoading ? `/api/nasa/apod?date=${openDate}` : null);
  const modalApod = listed ?? single.data ?? null;
  const modalIndex = modalApod ? visibleItems.findIndex((item) => item.date === modalApod.date) : -1;
  const newer = modalIndex > 0 ? visibleItems[modalIndex - 1] : undefined;
  const older = modalIndex >= 0 && modalIndex < visibleItems.length - 1 ? visibleItems[modalIndex + 1] : undefined;

  // 무한 스크롤: 바닥 근처에 오면 이전 달 자동 로드
  const sentinelRef = useRef<HTMLDivElement>(null);
  const canAutoLoad = hasMore && !loadingMore && !filtering && size < AUTO_LOAD_MONTHS;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !canAutoLoad) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setSize((current) => current + 1);
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [canAutoLoad, setSize]);

  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <div className="space-y-2">
          <p className="eyebrow">APOD Archive</p>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">천문 사진 갤러리</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
            NASA가 매일 고르는 천문 사진(APOD)을 달별로 모았습니다. 아래로 스크롤하면 이전 달이 이어서 나오고, 사진을 누르면
            크게 볼 수 있어요.
          </p>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="미디어 종류">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className="chip"
                aria-pressed={mediaFilter === filter.value}
                onClick={() => setMediaFilter(filter.value)}
              >
                {filter.value === 'video' ? <VideoIcon size={15} /> : <PhotoIcon size={15} />}
                {filter.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
              <SearchIcon size={16} className="text-slate-400" />
              <span className="sr-only">제목·설명 검색</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="검색 (예: Jupiter, galaxy)"
                className="w-48 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
              />
            </label>
            <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm">
              <span className="text-slate-400">시작 달</span>
              <input
                type="month"
                className="date-input min-w-0"
                min={APOD_FIRST_MONTH}
                max={latestMonth}
                value={from ?? latestMonth ?? ''}
                onChange={(event) => {
                  const value = event.target.value;
                  if (isIsoMonth(value)) replaceSearchParams({ from: value === latestMonth ? null : value, d: null });
                }}
              />
            </label>
            {from && (
              <button type="button" className="btn btn-ghost" onClick={() => replaceSearchParams({ from: null, d: null })}>
                최신으로
              </button>
            )}
          </div>
        </div>
      </header>

      {error && pages.length === 0 ? (
        <ErrorState title="갤러리를 불러오지 못했습니다" error={error} onRetry={() => mutate()} />
      ) : pages.length === 0 ? (
        <GalleryGridSkeleton />
      ) : (
        <>
          {pages.map((page) => {
            const items = page.items.filter(matches);
            return (
              <section key={page.month} aria-labelledby={`month-${page.month}`} className="space-y-3">
                <h2
                  id={`month-${page.month}`}
                  className="sticky top-16 z-20 -mx-2 flex items-baseline gap-2 rounded-xl bg-space-950/80 px-2 py-2 text-lg font-bold text-white backdrop-blur"
                >
                  {formatMonthKo(page.month)}
                  <span className="text-xs font-normal text-slate-500">
                    {filtering ? `${items.length} / ${page.items.length}장` : `${page.items.length}장`}
                  </span>
                </h2>
                {items.length > 0 ? (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {items.map((item) => (
                      <li key={item.date}>
                        <GalleryCard item={item} onOpen={(date) => replaceSearchParams({ d: date })} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-2xl border border-white/5 px-4 py-6 text-center text-sm text-slate-500">
                    이 달에는 조건에 맞는 사진이 없습니다.
                  </p>
                )}
              </section>
            );
          })}

          <div ref={sentinelRef} className="flex flex-col items-center gap-3 py-4">
            {error && <ErrorState compact title="이전 달을 불러오지 못했습니다" error={error} onRetry={() => mutate()} />}
            {loadingMore ? (
              <GalleryGridSkeleton count={5} />
            ) : hasMore ? (
              <button type="button" className="btn btn-ghost" onClick={() => setSize(size + 1)}>
                이전 달 더 보기
              </button>
            ) : (
              <p className="text-sm text-slate-500">1995년 6월 16일, 첫 번째 APOD까지 모두 불러왔습니다.</p>
            )}
          </div>
        </>
      )}

      <ApodModal
        open={openDate !== null}
        apod={modalApod}
        error={!modalApod ? single.error : null}
        onRetry={() => single.mutate()}
        onClose={() => replaceSearchParams({ d: null })}
        onNewer={newer ? () => replaceSearchParams({ d: newer.date }) : undefined}
        onOlder={older ? () => replaceSearchParams({ d: older.date }) : undefined}
      />
    </div>
  );
}

function GalleryCard({ item, onOpen }: { item: Apod; onOpen: (date: string) => void }) {
  const [failed, setFailed] = useState(false);
  const thumb = item.thumbnailUrl;

  return (
    <button
      type="button"
      onClick={() => onOpen(item.date)}
      className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] text-left transition hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
    >
      {thumb && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- 외부 NASA 썸네일은 일반 img 로 지연 로딩
        <img
          src={thumb}
          alt={item.alt ?? item.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-cover transition duration-500 group-hover:scale-105"
        />
      ) : (
        <span className="grid size-full place-items-center bg-gradient-to-br from-indigo-500/20 via-sky-500/10 to-transparent text-slate-400">
          {item.mediaType === 'video' ? <VideoIcon size={28} /> : <PhotoIcon size={28} />}
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 pt-10">
        <span className="block text-[11px] font-medium text-slate-300">{formatShortDateKo(item.date)}</span>
        <span className="mt-0.5 line-clamp-2 block text-sm font-semibold leading-snug text-white">{item.title}</span>
      </span>
      {item.mediaType === 'video' && (
        <span className="badge absolute right-2 top-2 bg-black/60 text-white ring-white/20 backdrop-blur">
          <VideoIcon size={12} /> 영상
        </span>
      )}
    </button>
  );
}

export function GalleryGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="w-full">
      <LoadingLabel>사진을 불러오는 중…</LoadingLabel>
      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/3] w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
