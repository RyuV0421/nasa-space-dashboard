'use client';

import { PauseIcon, PlayIcon, TargetIcon } from '@/components/ui/icons';
import { formatShortDateKo, utcMsToIso } from '@/lib/dates';
import { formatLocalDateTime, localTimeZoneLabel } from '@/lib/format';

const DAY_MS = 86_400_000;

export const PLAY_SPEEDS = [
  { hoursPerSecond: 1, label: '1시간/초' },
  { hoursPerSecond: 6, label: '6시간/초' },
  { hoursPerSecond: 24, label: '1일/초' },
] as const;

interface TimeBarProps {
  startMs: number;
  endMs: number;
  timeMs: number;
  closestMs: number | null;
  nowMs: number | null;
  playing: boolean;
  speed: number;
  onTimeChange: (ms: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (hoursPerSecond: number) => void;
}

function relativeLabel(diffMs: number): string {
  const abs = Math.abs(diffMs);
  if (abs < 60_000) return '최근접 순간';
  const hours = Math.floor(abs / 3_600_000);
  const minutes = Math.round((abs % 3_600_000) / 60_000);
  const text = hours > 0 ? `${hours}시간 ${minutes}분` : `${minutes}분`;
  return diffMs < 0 ? `최근접 ${text} 전` : `최근접 ${text} 후`;
}

/** 7일 범위의 시각 슬라이더 + 재생 컨트롤 */
export function TimeBar({
  startMs,
  endMs,
  timeMs,
  closestMs,
  nowMs,
  playing,
  speed,
  onTimeChange,
  onTogglePlay,
  onSpeedChange,
}: TimeBarProps) {
  const days = Array.from({ length: Math.round((endMs - startMs) / DAY_MS) }, (_, i) => startMs + i * DAY_MS);
  const nowInRange = nowMs !== null && nowMs >= startMs && nowMs <= endMs;

  return (
    <div className="space-y-3 border-t border-white/10 bg-space-950/40 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          className="btn btn-primary min-w-24"
          aria-label={playing ? '재생 일시정지' : '시간 재생'}
        >
          {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
          {playing ? '정지' : '재생'}
        </button>
        <div className="flex rounded-full border border-white/10 p-0.5" role="group" aria-label="재생 속도">
          {PLAY_SPEEDS.map((option) => (
            <button
              key={option.hoursPerSecond}
              type="button"
              aria-pressed={speed === option.hoursPerSecond}
              onClick={() => onSpeedChange(option.hoursPerSecond)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                speed === option.hoursPerSecond ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {closestMs !== null && (
          <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => onTimeChange(closestMs)}>
            <TargetIcon size={14} /> 최근접 시각
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost px-3 py-1.5 text-xs"
          disabled={!nowInRange}
          onClick={() => nowMs !== null && onTimeChange(nowMs)}
        >
          지금
        </button>
        <p className="ml-auto text-right text-sm tabular-nums text-slate-200">
          {formatLocalDateTime(timeMs)}{' '}
          <span className="text-xs text-slate-500">({localTimeZoneLabel(timeMs)})</span>
          {closestMs !== null && (
            <span className="block text-xs text-sky-300">{relativeLabel(timeMs - closestMs)}</span>
          )}
        </p>
      </div>

      <div className="relative">
        <input
          type="range"
          min={startMs}
          max={endMs}
          step={10 * 60_000}
          value={timeMs}
          onChange={(event) => onTimeChange(Number(event.target.value))}
          className="w-full cursor-pointer accent-sky-400"
          aria-label="표시 시각 (7일 범위)"
          aria-valuetext={formatLocalDateTime(timeMs)}
        />
        {closestMs !== null && closestMs >= startMs && closestMs <= endMs && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 h-2 w-0.5 rounded bg-amber-300"
            style={{ left: `${((closestMs - startMs) / (endMs - startMs)) * 100}%` }}
          />
        )}
        <div className="mt-1 grid text-[11px] text-slate-500" style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
          {days.map((ms) => (
            <span key={ms} className="truncate border-l border-white/10 pl-1">
              <span className="sm:hidden">{new Date(ms).getUTCDate()}일</span>
              <span className="hidden sm:inline">{formatShortDateKo(utcMsToIso(ms))}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
