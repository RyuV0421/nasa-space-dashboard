'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';

import { DateStepper } from '@/components/ui/DateStepper';
import { ErrorState } from '@/components/ui/ErrorState';
import { InfoIcon } from '@/components/ui/icons';
import { LoadingLabel, Skeleton } from '@/components/ui/Skeleton';
import { OBSERVATION_SPOTS, SPOT_TYPE_LABEL } from '@/data/observation-spots';
import { computeAsteroidState, computeMoonState, computeSunState } from '@/lib/astro';
import { replaceSearchParams, useCurrentMinute, useLocalToday } from '@/lib/client/hooks';
import { addDays, isIsoDate, isoToUtcMs } from '@/lib/dates';
import { cleanAsteroidName, escapeHtml, formatDistanceShort, formatLocalDateTime } from '@/lib/format';
import {
  asteroidPosition,
  buildAsteroidModel,
  distanceToAltitude,
  evaluateSpots,
  trajectoryPath,
  visibilityGrid,
  type AsteroidModel,
  type GlobePosition,
} from '@/lib/observation';
import type { NeoFeedResponse, NeoOrbitsResponse } from '@/lib/types';

import { AsteroidDetail } from './AsteroidDetail';
import { AsteroidList } from './AsteroidList';
import { GlobeLoading, GlobeView } from './globe/GlobeView';
import type { GlobeFocus, GlobeSpot } from './globe/types';
import { SPOT_STATUS, SpotTable } from './SpotTable';
import { TimeBar } from './TimeBar';

const DAYS = 7;
const DAY_MS = 86_400_000;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * 근지구 소행성 3D 추적 + 관측 명소 (사용자 아이디어 1~3번)
 * - URL ?start=YYYY-MM-DD (7일 범위 시작) / ?id=소행성ID (선택)
 */
export function AsteroidExplorer() {
  const searchParams = useSearchParams();
  const today = useLocalToday();
  const nowMs = useCurrentMinute();
  const urlStart = searchParams.get('start');
  const urlId = searchParams.get('id');
  const start = isIsoDate(urlStart) ? urlStart : today;

  const feed = useSWR<NeoFeedResponse>(start ? `/api/nasa/neo/feed?start=${start}&days=${DAYS}` : null);
  const orbits = useSWR<NeoOrbitsResponse>(start ? `/api/nasa/neo/orbits?start=${start}&days=${DAYS}` : null);

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [timeState, setTimeState] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [focus, setFocus] = useState<GlobeFocus | null>(null);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);

  const models = useMemo(
    () =>
      feed.data
        ? feed.data.asteroids.map((asteroid) => buildAsteroidModel(asteroid, orbits.data?.orbits[asteroid.id] ?? null))
        : [],
    [feed.data, orbits.data],
  );

  // 기본 선택: 가장 가까이 지나가는 소행성
  const defaultId = useMemo(() => {
    const pool = models.some((m) => m.closest) ? models.filter((m) => m.closest) : models;
    return (
      pool.reduce<AsteroidModel | null>(
        (best, m) => (!best || m.asteroid.approach.missKm < best.asteroid.approach.missKm ? m : best),
        null,
      )?.asteroid.id ?? null
    );
  }, [models]);
  const wantedId = pickedId ?? urlId;
  // 파생 값도 useMemo 로 만들어 두면 React Compiler 가 "변경되지 않는 값"으로 취급한다
  const selected = useMemo(
    () => models.find((m) => m.asteroid.id === wantedId) ?? models.find((m) => m.asteroid.id === defaultId) ?? null,
    [models, wantedId, defaultId],
  );
  const selectedId = selected?.asteroid.id ?? null;

  // 시간 범위와 현재 표시 시각
  const windowStart = useMemo(() => (start ? isoToUtcMs(start) : 0), [start]);
  const windowEnd = windowStart + DAYS * DAY_MS;
  const closestMs = selected?.asteroid.approach.epochMs ?? null;
  const defaultTime = useMemo(() => {
    if (closestMs !== null) return closestMs;
    if (nowMs !== null && nowMs >= windowStart && nowMs <= windowEnd) return nowMs;
    return windowStart + DAY_MS / 2;
  }, [closestMs, nowMs, windowStart, windowEnd]);
  const timeMs = useMemo(
    () => clamp(timeState ?? defaultTime, windowStart, windowEnd),
    [timeState, defaultTime, windowStart, windowEnd],
  );

  // ── 3D 표시용 계산 ──
  const globeAsteroids = useMemo(
    () =>
      models
        .filter((m) => m.closest)
        .map((m) => ({ id: m.asteroid.id, name: cleanAsteroidName(m.asteroid.name), hazardous: m.asteroid.isHazardous })),
    [models],
  );

  const positions = useMemo(() => {
    const result: Record<string, GlobePosition> = {};
    for (const m of models) {
      if (!m.orbit || !m.closest) continue;
      const position = asteroidPosition(m.orbit, timeMs);
      if (position) result[m.asteroid.id] = position;
    }
    return result;
  }, [models, timeMs]);

  const sunState = useMemo(() => computeSunState(timeMs), [timeMs]);
  const sun = useMemo(() => ({ lat: sunState.lat, lng: sunState.lon }), [sunState]);
  const moon = useMemo(() => {
    const state = computeMoonState(timeMs);
    return { lat: state.lat, lng: state.lon, alt: distanceToAltitude(state.distanceKm), distanceKm: state.distanceKm };
  }, [timeMs]);

  const selectedOrbit = selected?.closest ? selected.orbit : null;
  const trajectory = useMemo(
    () => (selectedOrbit && closestMs !== null ? trajectoryPath(selectedOrbit, closestMs, timeMs) : null),
    [selectedOrbit, closestMs, timeMs],
  );
  const visibility = useMemo(() => {
    if (!selectedOrbit) return [];
    const state = computeAsteroidState(selectedOrbit, timeMs);
    return state ? visibilityGrid(state.ecef, sunState.ecef) : [];
  }, [selectedOrbit, timeMs, sunState]);

  // 관측 명소 평가는 선택한 소행성이 바뀔 때만 다시 계산
  const spotResults = useMemo(
    () => (selectedOrbit && closestMs !== null ? evaluateSpots(selectedOrbit, closestMs, OBSERVATION_SPOTS) : null),
    [selectedOrbit, closestMs],
  );

  const globeSpots = useMemo<GlobeSpot[]>(() => {
    const byId = new Map(spotResults?.map((r) => [r.spot.id, r]) ?? []);
    return OBSERVATION_SPOTS.map((spot) => {
      const result = byId.get(spot.id);
      let line = '';
      if (result) {
        line =
          result.status === 'observable' && result.bestMs !== null
            ? `최적 ${formatLocalDateTime(result.bestMs)} · 고도 ${Math.round(result.bestAlt)}°`
            : SPOT_STATUS[result.status].label;
      }
      return {
        id: spot.id,
        lat: spot.lat,
        lng: spot.lon,
        color: result ? SPOT_STATUS[result.status].color : '#94a3b8',
        height: result?.status === 'observable' ? 0.07 : 0.03,
        tooltip: `<div class="globe-tip"><b>${escapeHtml(spot.name)}</b><br/>${escapeHtml(spot.country)} · ${
          SPOT_TYPE_LABEL[spot.type]
        }${line ? `<br/>${escapeHtml(line)}` : ''}</div>`,
      };
    });
  }, [spotResults]);

  // ── 시간 재생 (약 15fps 로 갱신) ──
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    let pending = 0;
    const tick = (now: number) => {
      pending += now - last;
      last = now;
      if (pending >= 66) {
        const advance = (pending / 1000) * speed * 3_600_000;
        pending = 0;
        setTimeState((prev) => {
          const next = (prev ?? defaultTime) + advance;
          return next > windowEnd ? windowStart : next;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, defaultTime, windowStart, windowEnd]);

  // ── 사용자 동작 ──
  const selectAsteroid = useCallback(
    (id: string) => {
      const model = models.find((m) => m.asteroid.id === id);
      if (!model) return;
      setPickedId(id);
      setTimeState(model.asteroid.approach.epochMs);
      setSelectedSpotId(null);
      const target = model.closest;
      if (target) setFocus((prev) => ({ lat: target.lat, lng: target.lon, altitude: 3, nonce: (prev?.nonce ?? 0) + 1 }));
      replaceSearchParams({ id });
    },
    [models],
  );

  const focusSpot = useCallback((id: string) => {
    const spot = OBSERVATION_SPOTS.find((s) => s.id === id);
    if (!spot) return;
    setSelectedSpotId(id);
    setFocus((prev) => ({ lat: spot.lat, lng: spot.lon, altitude: 2.2, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  function focusSubPoint() {
    const target = selected?.closest;
    if (!target || closestMs === null) return;
    setTimeState(closestMs);
    setFocus((prev) => ({ lat: target.lat, lng: target.lon, altitude: 2.4, nonce: (prev?.nonce ?? 0) + 1 }));
  }

  function changeStart(date: string) {
    setPickedId(null);
    setTimeState(null);
    setPlaying(false);
    setSelectedSpotId(null);
    replaceSearchParams({ start: date, id: null });
  }

  const selectedPosition = selectedId ? positions[selectedId] : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <p className="eyebrow">Near-Earth Objects · 3D</p>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">근지구 소행성 3D 추적</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
            선택한 날부터 7일 동안 지구에 접근하는 소행성을 실제 방향에 띄웠습니다. 거리는 로그 눈금이라 멀수록 압축되어
            보입니다. 재생 버튼을 누르면 지구 자전과 소행성의 이동, 낮과 밤의 변화를 함께 볼 수 있어요.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {start ? (
            <DateStepper label="조회 시작일" value={start} min="1900-01-01" max="2199-12-25" onChange={changeStart} />
          ) : (
            <Skeleton className="h-11 w-60 rounded-full" />
          )}
          {start && today && start !== today && (
            <button type="button" className="btn btn-ghost" onClick={() => changeStart(today)}>
              오늘부터
            </button>
          )}
          {start && (
            <span className="text-xs tabular-nums text-slate-500">
              {start} ~ {addDays(start, DAYS - 1)} (UTC)
            </span>
          )}
        </div>
      </div>

      {feed.error ? (
        <ErrorState title="소행성 목록을 불러오지 못했습니다" error={feed.error} onRetry={() => feed.mutate()} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="panel overflow-hidden p-0 sm:p-0">
            <div className="relative h-[60vh] min-h-[420px] bg-[radial-gradient(circle_at_50%_45%,rgba(56,189,248,0.08),transparent_60%)] lg:h-[620px]">
              {start ? (
                <GlobeView
                  asteroids={globeAsteroids}
                  selectedId={selectedId}
                  positions={positions}
                  moon={moon}
                  sun={sun}
                  trajectory={trajectory}
                  visibility={visibility}
                  spots={globeSpots}
                  focus={focus}
                  onSelectAsteroid={selectAsteroid}
                  onSelectSpot={focusSpot}
                />
              ) : (
                <GlobeLoading />
              )}

              <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-2">
                {(feed.isLoading || orbits.isLoading) && (
                  <span className="badge bg-space-950/80 text-sky-200 ring-sky-400/30 backdrop-blur">
                    <span className="size-1.5 animate-ping rounded-full bg-sky-300" aria-hidden="true" />
                    {feed.isLoading ? '소행성 목록 불러오는 중…' : '궤도 데이터로 위치 계산 중…'}
                  </span>
                )}
                {selected && selectedPosition && (
                  <span className="badge bg-space-950/80 text-amber-100 ring-amber-300/30 backdrop-blur">
                    {cleanAsteroidName(selected.asteroid.name)} · 현재 거리 {formatDistanceShort(selectedPosition.distanceKm)}
                  </span>
                )}
              </div>
              <GlobeLegend />
            </div>
            {start && (
              <TimeBar
                startMs={windowStart}
                endMs={windowEnd}
                timeMs={timeMs}
                closestMs={closestMs}
                nowMs={nowMs}
                playing={playing}
                speed={speed}
                onTimeChange={(ms) => setTimeState(ms)}
                onTogglePlay={() => setPlaying((value) => !value)}
                onSpeedChange={setSpeed}
              />
            )}
          </div>

          <aside className="panel flex max-h-[780px] min-h-[320px] flex-col p-4 sm:p-5" aria-label="접근 소행성 목록">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-white">접근 소행성</h2>
              {feed.data && (
                <span className="text-xs text-slate-400">
                  {feed.data.count}개 · 위험 소행성 {feed.data.hazardousCount}개
                </span>
              )}
            </div>
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
              {feed.data ? (
                <AsteroidList
                  models={models}
                  selectedId={selectedId}
                  onSelect={selectAsteroid}
                  orbitsLoading={orbits.isLoading}
                />
              ) : (
                <div className="space-y-2">
                  <LoadingLabel>소행성 목록을 불러오는 중…</LoadingLabel>
                  {Array.from({ length: 8 }, (_, i) => (
                    <Skeleton key={i} className="h-14 rounded-xl" />
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {orbits.error && (
        <ErrorState
          compact
          title="궤도 정보를 불러오지 못해 3D 위치를 계산할 수 없습니다"
          error={orbits.error}
          onRetry={() => orbits.mutate()}
        />
      )}

      {selected && <AsteroidDetail model={selected} onFocusSubPoint={focusSubPoint} />}

      {selected && spotResults && (
        <SpotTable
          results={spotResults}
          selectedSpotId={selectedSpotId}
          asteroidName={cleanAsteroidName(selected.asteroid.name)}
          magnitude={selected.magnitude}
          onFocusSpot={focusSpot}
        />
      )}
      {selected && !spotResults && orbits.isLoading && <Skeleton className="h-72 rounded-3xl" />}

      <MethodNote />
    </div>
  );
}

function GlobeLegend() {
  const items = [
    { color: '#fde68a', label: '선택한 소행성' },
    { color: '#7dd3fc', label: '소행성' },
    { color: '#fb7185', label: '위험 소행성' },
    { color: '#d4d4d8', label: '달' },
    { color: '#4ade80', label: '지금 관측 가능 지역' },
  ];
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-space-950/75 px-3 py-2 text-[11px] text-slate-300 backdrop-blur sm:right-auto">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </span>
      ))}
      <span>☀ 태양 천정점 · 막대 = 관측 명소</span>
    </div>
  );
}

function MethodNote() {
  return (
    <section className="card space-y-3 p-5 text-sm leading-relaxed text-slate-400" aria-labelledby="method-title">
      <h2 id="method-title" className="flex items-center gap-2 font-semibold text-slate-200">
        <InfoIcon size={16} className="text-sky-300" /> 어떻게 계산했나요?
      </h2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          접근 목록·최단 거리·속도는 NASA NeoWs Feed API, 궤도 요소는 NeoWs Lookup API에서 가져옵니다. 브라우저는 이
          사이트의 서버(/api/nasa/…)만 호출하고, NASA API 키는 서버에만 있습니다.
        </li>
        <li>
          소행성 위치는 궤도 요소로 케플러 방정식을 풀어 계산하고, 지구 공전·자전(항성시)과 빛의 이동 시간을 반영해 하늘의
          방향으로 바꿉니다. 달과 태양 위치도 함께 계산해 밤낮 경계와 관측 조건을 판단합니다.
        </li>
        <li>
          천정 통과 지점은 &ldquo;그 순간 소행성이 정확히 머리 위에 있는 지구 위 지점&rdquo;입니다. NASA가 발표하는 충돌
          예측 지점이 아니며, 목록의 소행성들은 모두 지구를 비켜 지나갑니다.
        </li>
        <li>
          3D 화면의 높이는 거리의 로그 눈금입니다. 지구 표면 근처는 수천 km, 화면 가장자리는 수천만 km에 해당합니다.
        </li>
      </ul>
    </section>
  );
}
