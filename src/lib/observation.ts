import type { ObservationSpot } from '@/data/observation-spots';

import {
  AU_KM,
  EARTH_RADIUS_KM,
  apparentMagnitude,
  computeAsteroidState,
  computeSunState,
  ecefToLatLon,
  equatorialToEcef,
  gmstRad,
  msToJd,
  topocentric,
  type AsteroidState,
  type Vec3,
} from './astro';
import type { NeoAsteroid, OrbitalElements } from './types';

/** 관측 가능 조건: 소행성이 지평선 위 20° 이상 + 태양이 지평선 아래 12° 이하(항해박명 이후) */
export const MIN_ASTEROID_ALT = 20;
export const MAX_SUN_ALT = -12;

const HOUR_MS = 3_600_000;

/**
 * 거리(km) → 3D 지구 위 표시 고도(지구 반지름 단위).
 * 소행성 거리는 수만~수천만 km 로 차이가 커서 실제 비율로는 한 화면에 담을 수 없으므로 로그 눈금을 쓴다.
 */
export function distanceToAltitude(km: number): number {
  const ratio = Math.max(km, EARTH_RADIUS_KM * 1.02) / EARTH_RADIUS_KM;
  return 0.12 + 0.42 * Math.log10(ratio);
}

export type Confidence = 'high' | 'medium' | 'low' | 'none';

export interface AsteroidModel {
  asteroid: NeoAsteroid;
  orbit: OrbitalElements | null;
  /** 최근접 시각의 계산 상태 */
  closest: AsteroidState | null;
  /** 계산한 최근접 거리와 NASA 발표 거리의 상대 오차 */
  distanceError: number | null;
  confidence: Confidence;
  /** 최근접 시각의 예상 겉보기 등급 */
  magnitude: number | null;
}

export function buildAsteroidModel(asteroid: NeoAsteroid, orbit: OrbitalElements | null): AsteroidModel {
  const closest = orbit ? computeAsteroidState(orbit, asteroid.approach.epochMs) : null;
  if (!closest) {
    return { asteroid, orbit, closest: null, distanceError: null, confidence: 'none', magnitude: null };
  }
  const distanceError = Math.abs(closest.distanceKm - asteroid.approach.missKm) / asteroid.approach.missKm;
  const magnitude =
    asteroid.absoluteMagnitude != null
      ? apparentMagnitude(
          asteroid.absoluteMagnitude,
          closest.heliocentricDistanceAu,
          asteroid.approach.missKm / AU_KM,
          closest.phaseAngleDeg,
        )
      : null;
  return {
    asteroid,
    orbit,
    closest,
    distanceError,
    confidence: distanceError < 0.03 ? 'high' : distanceError < 0.15 ? 'medium' : 'low',
    magnitude,
  };
}

export interface GlobePosition {
  lat: number;
  lng: number;
  alt: number;
  distanceKm: number;
}

/** 특정 시각의 3D 표시 위치 */
export function asteroidPosition(orbit: OrbitalElements, ms: number): GlobePosition | null {
  const state = computeAsteroidState(orbit, ms);
  if (!state) return null;
  return { lat: state.lat, lng: state.lon, alt: distanceToAltitude(state.distanceKm), distanceKm: state.distanceKm };
}

/**
 * 최근접 시각 전후의 궤적.
 * 지구가 자전하므로 "지금(nowMs) 지구 방향"에 고정한 좌표로 그린다 → 현재 위치의 소행성이 항상 선 위에 놓인다.
 */
export function trajectoryPath(
  orbit: OrbitalElements,
  centerMs: number,
  nowMs: number,
  spanHours = 72,
  stepHours = 2,
): [number, number, number][] {
  const gmstNow = gmstRad(msToJd(nowMs));
  const points: [number, number, number][] = [];
  for (let h = -spanHours; h <= spanHours; h += stepHours) {
    const state = computeAsteroidState(orbit, centerMs + h * HOUR_MS);
    if (!state) continue;
    const { lat, lon } = ecefToLatLon(equatorialToEcef(state.eq, gmstNow));
    points.push([lat, lon, distanceToAltitude(state.distanceKm)]);
  }
  return points;
}

export type SpotStatus = 'observable' | 'daylight' | 'below-horizon';

export interface SpotObservation {
  spot: ObservationSpot;
  status: SpotStatus;
  /** 관측 가능 시간대 중 소행성이 가장 높이 뜨는 시각 */
  bestMs: number | null;
  bestAlt: number;
  bestAz: number;
  /** 관측 가능 시간 합계 (시간) */
  hours: number;
  /** 최근접 시각의 소행성 고도 */
  altAtClosest: number;
}

/**
 * 최근접 시각 ±halfWindowHours 동안 명소별로 관측 가능 여부와 가장 좋은 시각을 찾는다.
 */
export function evaluateSpots(
  orbit: OrbitalElements,
  centerMs: number,
  spots: readonly ObservationSpot[],
  halfWindowHours = 12,
  stepMinutes = 15,
): SpotObservation[] {
  const samples: { ms: number; asteroid: Vec3; sun: Vec3 }[] = [];
  for (let minute = -halfWindowHours * 60; minute <= halfWindowHours * 60; minute += stepMinutes) {
    const ms = centerMs + minute * 60_000;
    const asteroid = computeAsteroidState(orbit, ms);
    if (asteroid) samples.push({ ms, asteroid: asteroid.ecef, sun: computeSunState(ms).ecef });
  }
  const closestState = computeAsteroidState(orbit, centerMs);

  const results = spots.map((spot): SpotObservation => {
    let best: { ms: number; alt: number; az: number } | null = null;
    let everAbove = false;
    let hours = 0;
    for (const sample of samples) {
      const asteroid = topocentric(sample.asteroid, spot.lat, spot.lon, spot.elevationM);
      if (asteroid.alt < MIN_ASTEROID_ALT) continue;
      everAbove = true;
      const sun = topocentric(sample.sun, spot.lat, spot.lon, spot.elevationM);
      if (sun.alt > MAX_SUN_ALT) continue;
      hours += stepMinutes / 60;
      if (!best || asteroid.alt > best.alt) best = { ms: sample.ms, alt: asteroid.alt, az: asteroid.az };
    }
    return {
      spot,
      status: best ? 'observable' : everAbove ? 'daylight' : 'below-horizon',
      bestMs: best?.ms ?? null,
      bestAlt: best?.alt ?? 0,
      bestAz: best?.az ?? 0,
      hours,
      altAtClosest: closestState ? topocentric(closestState.ecef, spot.lat, spot.lon, spot.elevationM).alt : -90,
    };
  });

  const rank: Record<SpotStatus, number> = { observable: 0, daylight: 1, 'below-horizon': 2 };
  return results.sort(
    (a, b) => rank[a.status] - rank[b.status] || b.bestAlt - a.bestAlt || b.altAtClosest - a.altAtClosest,
  );
}

/** 특정 시각에 소행성을 관측할 수 있는 지역(밤 + 고도 조건)을 격자로 샘플링 */
export function visibilityGrid(asteroidEcef: Vec3, sunEcef: Vec3, stepDeg = 4): { lat: number; lng: number }[] {
  const points: { lat: number; lng: number }[] = [];
  for (let lat = -88; lat <= 88; lat += stepDeg) {
    const lonStep = stepDeg / Math.max(0.15, Math.cos((lat * Math.PI) / 180));
    for (let lon = -180; lon < 180; lon += lonStep) {
      if (topocentric(sunEcef, lat, lon).alt > MAX_SUN_ALT) continue;
      if (topocentric(asteroidEcef, lat, lon).alt < MIN_ASTEROID_ALT) continue;
      points.push({ lat, lng: lon });
    }
  }
  return points;
}

/** 겉보기 등급으로 필요한 관측 장비를 안내 */
export function brightnessHint(magnitude: number): { label: string; detail: string } {
  if (magnitude <= 6) return { label: '맨눈', detail: '빛 공해가 없는 곳이라면 맨눈으로도 보일 밝기' };
  if (magnitude <= 9) return { label: '쌍안경', detail: '쌍안경이나 작은 망원경으로 볼 수 있는 밝기' };
  if (magnitude <= 12) return { label: '소형 망원경', detail: '구경 10~20cm 망원경으로 볼 수 있는 밝기' };
  if (magnitude <= 15) return { label: '중형 망원경', detail: '구경 20~40cm 망원경과 장노출 촬영이 필요한 밝기' };
  if (magnitude <= 19) return { label: '천문대급 망원경', detail: '천문대 망원경과 CCD 장노출 촬영이 필요한 밝기' };
  if (magnitude <= 22) return { label: '탐사 전용 망원경', detail: 'Pan-STARRS·카탈리나 같은 소행성 탐사 망원경 수준' };
  return { label: '관측 매우 어려움', detail: '세계 최대급 망원경으로도 포착하기 어려운 밝기' };
}

const ORBIT_CLASS_KO: Record<string, string> = {
  APO: '아폴로형 — 지구 궤도를 가로지르며, 공전 궤도가 지구보다 큼',
  ATE: '아텐형 — 지구 궤도를 가로지르며, 공전 궤도가 지구보다 작음',
  AMO: '아모르형 — 지구 궤도 바깥쪽에서 지구 근처까지 다가옴',
  IEO: '아티라형 — 공전 궤도 전체가 지구 궤도 안쪽에 있음',
};

export function orbitClassKo(code: string | null): string | null {
  return code ? (ORBIT_CLASS_KO[code] ?? code) : null;
}

/** JPL Sentry 상세 페이지 주소 (임시 지정명 또는 번호) */
export function sentryUrl(name: string): string {
  const numbered = /^(\d+)\s*\(/.exec(name);
  const designation = numbered ? numbered[1] : name.replace(/[()]/g, '').trim();
  return `https://cneos.jpl.nasa.gov/sentry/details.html#?des=${encodeURIComponent(designation)}`;
}
