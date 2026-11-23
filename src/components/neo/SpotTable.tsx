'use client';

import { TargetIcon, TelescopeIcon } from '@/components/ui/icons';
import { SPOT_TYPE_LABEL } from '@/data/observation-spots';
import { compassKo } from '@/lib/astro';
import { formatFixed, formatLocalDateTime } from '@/lib/format';
import { MAX_SUN_ALT, MIN_ASTEROID_ALT, type SpotObservation, type SpotStatus } from '@/lib/observation';

export const SPOT_STATUS: Record<SpotStatus, { label: string; color: string; badge: string }> = {
  observable: { label: '관측 가능', color: '#4ade80', badge: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30' },
  daylight: { label: '낮에만 떠 있음', color: '#fbbf24', badge: 'bg-amber-500/15 text-amber-200 ring-amber-400/30' },
  'below-horizon': { label: '지평선 아래', color: '#64748b', badge: 'bg-slate-500/15 text-slate-300 ring-slate-400/20' },
};

interface SpotTableProps {
  results: SpotObservation[];
  selectedSpotId: string | null;
  asteroidName: string;
  magnitude: number | null;
  onFocusSpot: (id: string) => void;
}

export function SpotTable({ results, selectedSpotId, asteroidName, magnitude, onFocusSpot }: SpotTableProps) {
  const observableCount = results.filter((r) => r.status === 'observable').length;

  return (
    <section aria-labelledby="spot-title" className="panel space-y-5">
      <div className="space-y-2">
        <p className="eyebrow">Observation spots</p>
        <h2 id="spot-title" className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
          <TelescopeIcon size={24} className="text-emerald-300" /> 관측 명소 추천
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-400">
          <strong className="text-slate-200">{asteroidName}</strong>의 최근접 시각 앞뒤 12시간 동안, 소행성이 지평선 위{' '}
          {MIN_ASTEROID_ALT}° 이상 떠 있고 태양이 지평선 아래 {Math.abs(MAX_SUN_ALT)}° 이하로 내려간(충분히 어두운) 시간대를
          찾았습니다. 전 세계 {results.length}곳 중 <strong className="text-emerald-300">{observableCount}곳</strong>에서
          관측할 수 있습니다.
        </p>
        {magnitude !== null && magnitude > 19 && (
          <p className="rounded-xl border border-amber-300/20 bg-amber-400/[0.06] px-3 py-2 text-xs leading-relaxed text-amber-100/90">
            예상 밝기가 약 {formatFixed(magnitude, 1)}등급으로 매우 어둡습니다. 관측 가능 지역에서도 대형 망원경과 장노출
            촬영이 필요합니다. 아래 표는 &lsquo;하늘에 떠 있는 위치&rsquo; 기준입니다.
          </p>
        )}
      </div>

      {/* 데스크톱 표 */}
      <div className="hidden overflow-x-auto rounded-2xl border border-white/10 lg:block">
        <table className="data-table w-full">
          <caption className="sr-only">관측 명소별 관측 가능 시간</caption>
          <thead className="bg-white/[0.04]">
            <tr>
              <th scope="col">명소</th>
              <th scope="col">상태</th>
              <th scope="col">최적 관측 시각 (내 시간대)</th>
              <th scope="col">최대 고도 · 방향</th>
              <th scope="col">관측 가능 시간</th>
              <th scope="col">
                <span className="sr-only">지구에서 보기</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {results.map((r) => (
              <tr
                key={r.spot.id}
                className={r.spot.id === selectedSpotId ? 'bg-sky-400/10' : 'transition hover:bg-white/[0.03]'}
              >
                <td className="max-w-xs whitespace-normal">
                  <p className="font-semibold text-white">{r.spot.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.spot.country} · {SPOT_TYPE_LABEL[r.spot.type]}
                  </p>
                </td>
                <td>
                  <span className={`badge ${SPOT_STATUS[r.status].badge}`}>{SPOT_STATUS[r.status].label}</span>
                </td>
                <td className="tabular-nums">{r.bestMs !== null ? formatLocalDateTime(r.bestMs) : '—'}</td>
                <td className="tabular-nums">
                  {r.status === 'observable' ? `${formatFixed(r.bestAlt, 0)}° · ${compassKo(r.bestAz)}쪽 하늘` : '—'}
                </td>
                <td className="tabular-nums">{r.hours > 0 ? `약 ${formatFixed(r.hours, 1)}시간` : '—'}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => onFocusSpot(r.spot.id)}
                    className="icon-btn"
                    aria-label={`${r.spot.name} 지구에서 보기`}
                    title="지구에서 보기"
                  >
                    <TargetIcon size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 모바일 카드 */}
      <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {results.map((r) => (
          <li
            key={r.spot.id}
            className={`card p-4 ${r.spot.id === selectedSpotId ? 'border-sky-400/40 bg-sky-400/10' : ''}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-white">{r.spot.name}</p>
                <p className="text-xs text-slate-500">
                  {r.spot.country} · {SPOT_TYPE_LABEL[r.spot.type]}
                </p>
              </div>
              <span className={`badge ${SPOT_STATUS[r.status].badge}`}>{SPOT_STATUS[r.status].label}</span>
            </div>
            {r.status === 'observable' && r.bestMs !== null && (
              <p className="mt-2 text-sm text-slate-300">
                {formatLocalDateTime(r.bestMs)} · 고도 {formatFixed(r.bestAlt, 0)}° {compassKo(r.bestAz)}쪽 · 약{' '}
                {formatFixed(r.hours, 1)}시간
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-slate-500">{r.spot.description}</p>
            <button
              type="button"
              onClick={() => onFocusSpot(r.spot.id)}
              className="mt-2 flex items-center gap-1 text-xs font-medium text-sky-300"
            >
              <TargetIcon size={14} /> 지구에서 보기
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
