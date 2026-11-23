'use client';

import { HazardBadge, SentryBadge } from '@/components/ui/Badges';
import { ExternalIcon, GlobeIcon, InfoIcon } from '@/components/ui/icons';
import { AU_KM, EARTH_RADIUS_KM, LUNAR_DISTANCE_KM, formatLatLonKo } from '@/lib/astro';
import {
  cleanAsteroidName,
  formatDiameterRange,
  formatDistanceShort,
  formatFixed,
  formatInt,
  formatLocalDateTime,
  formatUtc,
  localTimeZoneLabel,
} from '@/lib/format';
import { brightnessHint, orbitClassKo, sentryUrl, type AsteroidModel } from '@/lib/observation';

const CONFIDENCE_LABEL = {
  high: { text: '높음', className: 'text-emerald-300' },
  medium: { text: '보통', className: 'text-amber-300' },
  low: { text: '낮음', className: 'text-rose-300' },
  none: { text: '계산 불가', className: 'text-slate-400' },
} as const;

interface AsteroidDetailProps {
  model: AsteroidModel;
  onFocusSubPoint: () => void;
}

export function AsteroidDetail({ model, onFocusSubPoint }: AsteroidDetailProps) {
  const { asteroid, orbit, closest, magnitude } = model;
  const { approach } = asteroid;
  const hint = magnitude !== null ? brightnessHint(magnitude) : null;
  const confidence = CONFIDENCE_LABEL[model.confidence];

  return (
    <section aria-labelledby="asteroid-detail-title" className="panel space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <p className="eyebrow">선택한 소행성</p>
          <h2 id="asteroid-detail-title" className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {cleanAsteroidName(asteroid.name)}
          </h2>
          <div className="flex flex-wrap gap-2">
            <HazardBadge hazardous={asteroid.isHazardous} />
            {asteroid.isSentry && <SentryBadge />}
          </div>
        </div>
        <a href={asteroid.jplUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost shrink-0">
          JPL 소천체 데이터베이스 <ExternalIcon size={14} />
        </a>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="최근접 시각" value={formatLocalDateTime(approach.epochMs)} sub={`${localTimeZoneLabel(approach.epochMs)} · ${formatUtc(approach.epochMs)}`} />
        <Fact
          label="지구 최단 거리"
          value={`${formatInt(approach.missKm)} km`}
          sub={`달 거리의 ${formatFixed(approach.missLunar, 1)}배 · ${formatFixed(approach.missAu, 4)} AU`}
        />
        <Fact
          label="상대 속도"
          value={`${formatInt(approach.velocityKmh)} km/h`}
          sub={`초속 ${formatFixed(approach.velocityKms, 2)} km`}
        />
        <Fact
          label="추정 지름"
          value={formatDiameterRange(asteroid.diameterMinM, asteroid.diameterMaxM)}
          sub={asteroid.absoluteMagnitude !== null ? `절대등급 H ${formatFixed(asteroid.absoluteMagnitude, 1)}` : undefined}
        />
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 예상 관측 지점 */}
        <div className="card space-y-3 p-5">
          <h3 className="flex items-center gap-2 font-semibold text-white">
            <span className="size-2.5 rounded-full bg-amber-200 shadow-[0_0_10px_rgba(253,230,138,0.9)]" aria-hidden="true" />
            최근접 순간의 천정 통과 지점
          </h3>
          {closest ? (
            <>
              <p className="text-2xl font-bold tabular-nums text-amber-100">{formatLatLonKo(closest.lat, closest.lon)}</p>
              <p className="text-sm leading-relaxed text-slate-400">
                {formatLocalDateTime(approach.epochMs)}에 이 소행성이 <strong className="text-slate-200">정확히 머리 위(천정)</strong>에
                보이는 지점이자, 지표면에서 소행성과 가장 가까운 곳입니다. 3D 지구의 노란 파동이 이 지점입니다.
              </p>
              <button type="button" onClick={onFocusSubPoint} className="btn btn-ghost">
                <GlobeIcon size={15} /> 지구에서 이 지점 보기
              </button>
            </>
          ) : (
            <p className="text-sm text-slate-400">
              {orbit ? '이 소행성은 궤도 계산을 할 수 없습니다.' : '궤도 정보를 불러오는 중이거나 제공되지 않는 소행성입니다.'}
            </p>
          )}
        </div>

        {/* 충돌 위험 평가 */}
        <div className="card space-y-3 p-5">
          <h3 className="font-semibold text-white">충돌 위험 평가</h3>
          <p className="text-sm leading-relaxed text-slate-300">
            <strong className="text-emerald-300">이번 접근은 충돌 궤도가 아닙니다.</strong> 지구 중심에서 최소{' '}
            {formatDistanceShort(approach.missKm)} 떨어져 지나가며, 이는 지구 반지름의{' '}
            {formatInt(approach.missKm / EARTH_RADIUS_KM)}배, 달까지 거리의 {formatFixed(approach.missKm / LUNAR_DISTANCE_KM, 1)}
            배입니다. 따라서 이번 접근의 &ldquo;충돌 지점&rdquo;은 없습니다.
          </p>
          {orbit?.moidAu != null && (
            <p className="text-sm leading-relaxed text-slate-400">
              궤도끼리 가장 가까워지는 거리(MOID)는 {formatDistanceShort(orbit.moidAu * AU_KM)}(
              {formatFixed((orbit.moidAu * AU_KM) / LUNAR_DISTANCE_KM, 1)} LD)입니다.
              {orbit.moidAu <= 0.05 ? ' 0.05 AU 이하라서 장기적으로 계속 지켜봐야 하는 궤도입니다.' : ''}
            </p>
          )}
          {asteroid.isSentry ? (
            <a
              href={sentryUrl(asteroid.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost border-amber-300/30 text-amber-100"
            >
              JPL Sentry 충돌 가능성 평가 보기 <ExternalIcon size={14} />
            </a>
          ) : (
            <p className="text-xs leading-relaxed text-slate-500">
              현재 JPL Sentry 충돌 감시 목록(앞으로 100년 동안 충돌 가능성이 0이 아닌 천체)에 올라 있지 않습니다.
            </p>
          )}
        </div>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Fact
          label="예상 밝기 (최근접 시)"
          value={magnitude !== null ? `${formatFixed(magnitude, 1)}등급` : '—'}
          sub={hint ? `${hint.label} · ${hint.detail}` : undefined}
        />
        <Fact
          label="태양과의 각거리"
          value={closest ? `${formatInt(closest.elongationDeg)}°` : '—'}
          sub={closest && closest.elongationDeg < 45 ? '태양에 가까워 관측이 어렵습니다' : '밤하늘에서 태양과 떨어진 정도'}
        />
        <Fact label="궤도 종류" value={orbit?.orbitClass ?? '—'} sub={orbitClassKo(orbit?.orbitClass ?? null) ?? undefined} />
        <Fact
          label="계산 신뢰도"
          value={confidence.text}
          valueClassName={confidence.className}
          sub={
            model.distanceError !== null
              ? `계산 거리와 NASA 발표 거리 차이 ${formatFixed(model.distanceError * 100, 1)}%${
                  orbit?.orbitUncertainty != null ? ` · 궤도 불확실도 ${orbit.orbitUncertainty}/9` : ''
                }`
              : undefined
          }
        />
      </dl>

      <p className="flex gap-2 text-xs leading-relaxed text-slate-500">
        <InfoIcon size={15} className="mt-0.5 shrink-0" />
        위치와 밝기는 NASA NeoWs 궤도 요소로 직접 계산한 근사치입니다(2체 궤도 전파 + 태양·달·지구 자전 반영). JPL Horizons와
        비교했을 때 궤도가 잘 결정된 소행성은 하늘 위치 오차가 0.1° 안팎이며, 관측 기간이 짧은 소행성은 더 커질 수 있습니다.
      </p>
    </section>
  );
}

function Fact({
  label,
  value,
  sub,
  valueClassName = 'text-white',
}: {
  label: string;
  value: string;
  sub?: string;
  valueClassName?: string;
}) {
  return (
    <div className="card p-4">
      <dt className="text-xs font-medium text-slate-400">{label}</dt>
      <dd className={`mt-1 text-lg font-bold tabular-nums ${valueClassName}`}>{value}</dd>
      {sub && <dd className="mt-1 text-xs leading-relaxed text-slate-500">{sub}</dd>}
    </div>
  );
}
