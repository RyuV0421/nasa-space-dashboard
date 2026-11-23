'use client';

import Link from 'next/link';
import { useState } from 'react';

import { HazardBadge, SentryBadge } from '@/components/ui/Badges';
import { ExternalIcon, GlobeIcon } from '@/components/ui/icons';
import {
  cleanAsteroidName,
  formatFixed,
  formatInt,
  formatLocalDateTime,
} from '@/lib/format';
import type { NeoAsteroid } from '@/lib/types';

type SortKey = 'time' | 'diameter' | 'distance' | 'velocity';

const SORTERS: Record<SortKey, (a: NeoAsteroid, b: NeoAsteroid) => number> = {
  time: (a, b) => a.approach.epochMs - b.approach.epochMs,
  diameter: (a, b) => (a.diameterMaxM ?? 0) - (b.diameterMaxM ?? 0),
  distance: (a, b) => a.approach.missKm - b.approach.missKm,
  velocity: (a, b) => a.approach.velocityKmh - b.approach.velocityKmh,
};

interface NeoTableProps {
  asteroids: NeoAsteroid[];
  /** 3D 지구 페이지 링크에 쓸 조회 시작일 */
  windowStart: string;
}

/** 소행성 목록: 데스크톱은 정렬 가능한 테이블, 모바일은 카드 */
export function NeoTable({ asteroids, windowStart }: NeoTableProps) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'time', desc: false });
  const sorted = [...asteroids].sort((a, b) => (sort.desc ? -1 : 1) * SORTERS[sort.key](a, b));

  function toggle(key: SortKey) {
    setSort((prev) => (prev.key === key ? { key, desc: !prev.desc } : { key, desc: key !== 'time' && key !== 'distance' }));
  }

  if (asteroids.length === 0) {
    return (
      <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center text-sm text-slate-400">
        이 날짜에 지구에 접근하는 것으로 알려진 소행성이 없습니다.
      </p>
    );
  }

  return (
    <>
      {/* 데스크톱 테이블 */}
      <div className="hidden overflow-x-auto rounded-2xl border border-white/10 md:block">
        <table className="data-table w-full min-w-[820px]">
          <caption className="sr-only">근지구 소행성 접근 목록</caption>
          <thead className="bg-white/[0.04]">
            <tr>
              <th scope="col">소행성 이름</th>
              <SortHeader label="최대 추정 지름" unit="m" sortKey="diameter" sort={sort} onSort={toggle} />
              <SortHeader label="최근접 시각" sortKey="time" sort={sort} onSort={toggle} />
              <SortHeader label="지구 최단 거리" unit="km" sortKey="distance" sort={sort} onSort={toggle} />
              <SortHeader label="상대 속도" unit="km/h" sortKey="velocity" sort={sort} onSort={toggle} />
              <th scope="col">위험 여부</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {sorted.map((asteroid) => (
              <tr key={`${asteroid.id}-${asteroid.approach.epochMs}`} className="transition hover:bg-white/[0.03]">
                <td>
                  <div className="flex items-center gap-2">
                    <a
                      href={asteroid.jplUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-white hover:text-sky-300"
                    >
                      {cleanAsteroidName(asteroid.name)}
                    </a>
                    {asteroid.isSentry && <SentryBadge />}
                    <Link
                      href={`/asteroids?start=${windowStart}&id=${asteroid.id}`}
                      className="icon-btn size-7"
                      aria-label={`${cleanAsteroidName(asteroid.name)} 3D 지구에서 보기`}
                      title="3D 지구에서 보기"
                    >
                      <GlobeIcon size={15} />
                    </Link>
                  </div>
                </td>
                <td className="tabular-nums">{formatInt(asteroid.diameterMaxM)}</td>
                <td className="tabular-nums text-slate-300">{formatLocalDateTime(asteroid.approach.epochMs)}</td>
                <td className="tabular-nums">
                  {formatInt(asteroid.approach.missKm)}
                  <span className="ml-1.5 text-xs text-slate-500">({formatFixed(asteroid.approach.missLunar, 1)} LD)</span>
                </td>
                <td className="tabular-nums">{formatInt(asteroid.approach.velocityKmh)}</td>
                <td>
                  <HazardBadge hazardous={asteroid.isHazardous} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 모바일 카드 */}
      <ul className="space-y-3 md:hidden">
        {sorted.map((asteroid) => (
          <li key={`${asteroid.id}-${asteroid.approach.epochMs}`} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <a
                href={asteroid.jplUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 font-semibold text-white"
              >
                {cleanAsteroidName(asteroid.name)} <ExternalIcon size={13} className="text-slate-500" />
              </a>
              <HazardBadge hazardous={asteroid.isHazardous} />
            </div>
            <p className="mt-1 text-xs text-slate-400">{formatLocalDateTime(asteroid.approach.epochMs)} 최근접</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <MobileStat label="최대 지름" value={`${formatInt(asteroid.diameterMaxM)} m`} />
              <MobileStat label="최단 거리" value={`${formatInt(asteroid.approach.missKm / 10_000)}만 km`} />
              <MobileStat label="속도" value={`${formatInt(asteroid.approach.velocityKmh)} km/h`} />
            </dl>
            <div className="mt-3 flex items-center justify-between">
              {asteroid.isSentry ? <SentryBadge /> : <span />}
              <Link
                href={`/asteroids?start=${windowStart}&id=${asteroid.id}`}
                className="flex items-center gap-1 text-xs font-medium text-sky-300"
              >
                <GlobeIcon size={14} /> 3D로 보기
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function SortHeader({
  label,
  unit,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  unit?: string;
  sortKey: SortKey;
  sort: { key: SortKey; desc: boolean };
  onSort: (key: SortKey) => void;
}) {
  const active = sort.key === sortKey;
  return (
    <th scope="col" aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition hover:text-white ${
          active ? 'text-sky-200' : ''
        }`}
      >
        {label}
        {unit && <span className="normal-case text-slate-500">({unit})</span>}
        <span aria-hidden="true" className={active ? 'opacity-100' : 'opacity-30'}>
          {active && sort.desc ? '↓' : '↑'}
        </span>
      </button>
    </th>
  );
}

function MobileStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-2 py-2">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-xs font-semibold tabular-nums text-slate-100">{value}</dd>
    </div>
  );
}
