'use client';

import { formatShortDateKo } from '@/lib/dates';
import { cleanAsteroidName, formatFixed, formatLocalDateTime } from '@/lib/format';
import type { AsteroidModel } from '@/lib/observation';

interface AsteroidListProps {
  models: AsteroidModel[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  orbitsLoading: boolean;
}

/** 7일 동안 접근하는 소행성 목록 (날짜별 묶음) */
export function AsteroidList({ models, selectedId, onSelect, orbitsLoading }: AsteroidListProps) {
  const groups = new Map<string, AsteroidModel[]>();
  for (const model of models) {
    const list = groups.get(model.asteroid.date) ?? [];
    list.push(model);
    groups.set(model.asteroid.date, list);
  }

  if (models.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-slate-400">이 기간에 접근하는 소행성이 없습니다.</p>;
  }

  return (
    <div className="space-y-4">
      {[...groups.entries()].map(([date, list]) => (
        <section key={date} aria-label={formatShortDateKo(date)}>
          <h3 className="sticky top-0 z-10 bg-space-900/95 px-1 py-1.5 text-xs font-semibold text-slate-400 backdrop-blur">
            {formatShortDateKo(date)} · {list.length}개
          </h3>
          <ul className="mt-1 space-y-1.5">
            {list.map((model) => {
              const { asteroid } = model;
              const selected = asteroid.id === selectedId;
              return (
                <li key={`${asteroid.id}-${asteroid.approach.epochMs}`}>
                  <button
                    type="button"
                    onClick={() => onSelect(asteroid.id)}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                      selected
                        ? 'border-amber-300/50 bg-amber-300/10'
                        : 'border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2.5 shrink-0 rounded-full ${
                        selected ? 'bg-amber-200' : asteroid.isHazardous ? 'bg-rose-400' : 'bg-sky-300'
                      } ${selected ? 'shadow-[0_0_12px_rgba(253,230,138,0.9)]' : ''}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-white">
                          {cleanAsteroidName(asteroid.name)}
                        </span>
                        {asteroid.isHazardous && (
                          <span className="rounded bg-rose-500/20 px-1 text-[10px] font-semibold text-rose-200">PHA</span>
                        )}
                        {asteroid.isSentry && (
                          <span className="rounded bg-amber-500/20 px-1 text-[10px] font-semibold text-amber-200">
                            Sentry
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-slate-400">{formatLocalDateTime(asteroid.approach.epochMs)}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-semibold tabular-nums text-slate-100">
                        {formatFixed(asteroid.approach.missLunar, 1)} LD
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {model.orbit ? '' : orbitsLoading ? '궤도 계산 중' : '궤도 정보 없음'}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
