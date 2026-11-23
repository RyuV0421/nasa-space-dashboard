'use client';

import Link from 'next/link';
import { useState } from 'react';
import useSWR from 'swr';

import { ErrorState } from '@/components/ui/ErrorState';
import { GlobeIcon } from '@/components/ui/icons';
import { LoadingLabel, Skeleton } from '@/components/ui/Skeleton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useLocalToday } from '@/lib/client/hooks';
import { formatShortDateKo } from '@/lib/dates';
import { cleanAsteroidName, formatDistanceShort, formatFixed, formatInt } from '@/lib/format';
import type { NeoAsteroid, NeoFeedResponse } from '@/lib/types';

import { NeoTable } from './NeoTable';

/**
 * 기능 2: 오늘의 근지구 소행성 접근 정보 (NeoWs)
 * 오늘부터 7일치를 한 번에 받아 "오늘" 목록과 다가오는 일주일 현황을 함께 보여 준다.
 */
export function NeoToday() {
  const today = useLocalToday();
  const { data, error, mutate } = useSWR<NeoFeedResponse>(today ? `/api/nasa/neo/feed?start=${today}&days=7` : null);
  const [pickedDay, setPickedDay] = useState<string | null>(null);

  const day = pickedDay ?? today;
  const asteroids = data && day ? data.asteroids.filter((a) => a.date === day) : [];

  return (
    <section id="neo" aria-labelledby="neo-title" className="panel scroll-mt-24 space-y-6">
      <SectionHeader
        id="neo-title"
        eyebrow="Near-Earth Objects · NeoWs"
        title={day && day !== today ? `${formatShortDateKo(day)} 근지구 소행성` : '오늘의 근지구 소행성'}
        description="지구 가까이 지나가는 소행성 목록입니다. 1 LD는 지구–달 평균 거리(약 38만 4천 km)입니다."
      >
        <Link href={today ? `/asteroids?start=${today}` : '/asteroids'} className="btn btn-primary">
          <GlobeIcon size={16} /> 3D 지구에서 보기
        </Link>
      </SectionHeader>

      {error ? (
        <ErrorState title="소행성 정보를 불러오지 못했습니다" error={error} onRetry={() => mutate()} />
      ) : !data || !day ? (
        <NeoSkeleton />
      ) : (
        <>
          <NeoStats asteroids={asteroids} />
          <WeekStrip feed={data} selected={day} today={today} onSelect={setPickedDay} />
          <NeoTable asteroids={asteroids} windowStart={data.startDate} />
          <p className="text-xs leading-relaxed text-slate-500">
            · 날짜는 NASA 기준(UTC)으로 묶이며, 시각은 지금 사용하는 기기의 시간대로 표시됩니다. · &lsquo;위험 소행성(PHA)&rsquo;은
            지구 궤도와 750만 km(0.05 AU) 이내로 교차하고 지름이 약 140 m 이상인 천체를 뜻하는 분류일 뿐, 이번 접근에서
            충돌한다는 뜻이 아닙니다.
          </p>
        </>
      )}
    </section>
  );
}

function NeoStats({ asteroids }: { asteroids: NeoAsteroid[] }) {
  const hazardous = asteroids.filter((a) => a.isHazardous).length;
  const closest = asteroids.reduce<NeoAsteroid | null>(
    (best, a) => (!best || a.approach.missKm < best.approach.missKm ? a : best),
    null,
  );
  const largest = asteroids.reduce<NeoAsteroid | null>(
    (best, a) => (!best || (a.diameterMaxM ?? 0) > (best.diameterMaxM ?? 0) ? a : best),
    null,
  );

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="접근 소행성" value={`${asteroids.length}개`} />
      <Stat
        label="위험 소행성(PHA)"
        value={`${hazardous}개`}
        tone={hazardous > 0 ? 'danger' : 'safe'}
        sub={hazardous > 0 ? '충돌 위험이 아닌 분류 기준' : '해당 없음'}
      />
      <Stat
        label="가장 가까운 접근"
        value={closest ? formatDistanceShort(closest.approach.missKm) : '—'}
        sub={closest ? `${cleanAsteroidName(closest.name)} · ${formatFixed(closest.approach.missLunar, 1)} LD` : undefined}
      />
      <Stat
        label="가장 큰 소행성"
        value={largest?.diameterMaxM != null ? `${formatInt(largest.diameterMaxM)} m` : '—'}
        sub={largest ? `${cleanAsteroidName(largest.name)} (최대 추정)` : undefined}
      />
    </dl>
  );
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'danger' | 'safe';
}) {
  return (
    <div className="card p-4">
      <dt className="text-xs font-medium text-slate-400">{label}</dt>
      <dd
        className={`stat-value mt-1 ${tone === 'danger' ? 'text-rose-200' : tone === 'safe' ? 'text-emerald-200' : ''}`}
      >
        {value}
      </dd>
      {sub && <dd className="mt-1 truncate text-xs text-slate-500">{sub}</dd>}
    </div>
  );
}

function WeekStrip({
  feed,
  selected,
  today,
  onSelect,
}: {
  feed: NeoFeedResponse;
  selected: string;
  today: string | null;
  onSelect: (date: string) => void;
}) {
  const max = Math.max(1, ...feed.days.map((d) => d.count));
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-slate-400">앞으로 7일 접근 예정 (날짜를 눌러 목록 전환)</p>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {feed.days.map((d) => {
          const active = d.date === selected;
          return (
            <button
              key={d.date}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(d.date)}
              className={`group flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 transition ${
                active
                  ? 'border-sky-400/50 bg-sky-400/10'
                  : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex h-12 w-full items-end justify-center">
                <span
                  className={`w-3 rounded-full sm:w-4 ${active ? 'bg-sky-300' : 'bg-slate-500/60 group-hover:bg-slate-400'}`}
                  style={{ height: `${Math.max(8, (d.count / max) * 100)}%` }}
                />
              </span>
              <span className="text-sm font-semibold tabular-nums text-white">{d.count}</span>
              <span className="text-[11px] leading-none text-slate-400">
                {d.date === today ? '오늘' : formatShortDateKo(d.date).replace(/^\d+월 /, '')}
              </span>
              {d.hazardous > 0 && (
                <span className="text-[10px] font-medium leading-none text-rose-300">위험 {d.hazardous}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NeoSkeleton() {
  return (
    <div className="space-y-6">
      <LoadingLabel>소행성 정보를 불러오는 중…</LoadingLabel>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="space-y-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function NeoSectionFallback() {
  return (
    <section className="panel space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-8 w-64" />
      </div>
      <NeoSkeleton />
    </section>
  );
}
