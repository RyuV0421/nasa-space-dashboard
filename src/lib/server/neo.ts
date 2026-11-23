import 'server-only';

import { cacheLife } from 'next/cache';

import { AU_KM, LUNAR_DISTANCE_KM } from '@/lib/astro';
import { addDays, daysBetween } from '@/lib/dates';
import type { NeoAsteroid, NeoDaySummary, NeoFeedResponse, NeoOrbitsResponse, OrbitalElements } from '@/lib/types';

import { mapWithConcurrency, ok, requestNasaJson, toNumber, toText, type Result } from './nasa';

/**
 * NeoWs(근지구 천체) 데이터 서비스
 * 원본 응답에서 필요한 값만 골라 새 객체로 만든다. (원본의 links 필드에는 api_key 가 포함되어 있음)
 */

interface RawCloseApproach {
  close_approach_date?: unknown;
  close_approach_date_full?: unknown;
  epoch_date_close_approach?: unknown;
  relative_velocity?: { kilometers_per_second?: unknown; kilometers_per_hour?: unknown };
  miss_distance?: { astronomical?: unknown; lunar?: unknown; kilometers?: unknown };
  orbiting_body?: unknown;
}

interface RawOrbit {
  epoch_osculation?: unknown;
  eccentricity?: unknown;
  semi_major_axis?: unknown;
  inclination?: unknown;
  ascending_node_longitude?: unknown;
  perihelion_argument?: unknown;
  mean_anomaly?: unknown;
  mean_motion?: unknown;
  minimum_orbit_intersection?: unknown;
  orbit_uncertainty?: unknown;
  data_arc_in_days?: unknown;
  observations_used?: unknown;
  first_observation_date?: unknown;
  last_observation_date?: unknown;
  orbital_period?: unknown;
  perihelion_distance?: unknown;
  aphelion_distance?: unknown;
  orbit_class?: { orbit_class_type?: unknown; orbit_class_description?: unknown };
}

interface RawNeo {
  id?: unknown;
  name?: unknown;
  nasa_jpl_url?: unknown;
  absolute_magnitude_h?: unknown;
  estimated_diameter?: { meters?: { estimated_diameter_min?: unknown; estimated_diameter_max?: unknown } };
  is_potentially_hazardous_asteroid?: unknown;
  is_sentry_object?: unknown;
  close_approach_data?: unknown;
  orbital_data?: RawOrbit;
}

interface RawFeed {
  near_earth_objects?: Record<string, unknown>;
}

function normalizeAsteroid(raw: unknown, date: string): NeoAsteroid | null {
  if (!raw || typeof raw !== 'object') return null;
  const neo = raw as RawNeo;
  const id = toText(neo.id);
  const name = toText(neo.name);
  if (!id || !/^\d+$/.test(id) || !name) return null;

  const approaches = (Array.isArray(neo.close_approach_data) ? neo.close_approach_data : []) as RawCloseApproach[];
  const approach = approaches.find((a) => a?.orbiting_body === 'Earth') ?? approaches[0];
  if (!approach) return null;

  const epochMs = toNumber(approach.epoch_date_close_approach);
  const missKm = toNumber(approach.miss_distance?.kilometers);
  if (epochMs === null || missKm === null) return null;

  const jplUrl = toText(neo.nasa_jpl_url);
  return {
    id,
    name,
    jplUrl: jplUrl?.startsWith('https://ssd.jpl.nasa.gov/')
      ? jplUrl
      : `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${id}`,
    absoluteMagnitude: toNumber(neo.absolute_magnitude_h),
    diameterMinM: toNumber(neo.estimated_diameter?.meters?.estimated_diameter_min),
    diameterMaxM: toNumber(neo.estimated_diameter?.meters?.estimated_diameter_max),
    isHazardous: neo.is_potentially_hazardous_asteroid === true,
    isSentry: neo.is_sentry_object === true,
    date,
    approach: {
      dateFull: toText(approach.close_approach_date_full) ?? toText(approach.close_approach_date) ?? date,
      epochMs,
      missKm,
      missLunar: toNumber(approach.miss_distance?.lunar) ?? missKm / LUNAR_DISTANCE_KM,
      missAu: toNumber(approach.miss_distance?.astronomical) ?? missKm / AU_KM,
      velocityKms: toNumber(approach.relative_velocity?.kilometers_per_second) ?? 0,
      velocityKmh: toNumber(approach.relative_velocity?.kilometers_per_hour) ?? 0,
      orbitingBody: toText(approach.orbiting_body) ?? 'Earth',
    },
  };
}

function normalizeOrbit(raw: RawOrbit | undefined): OrbitalElements | null {
  if (!raw) return null;
  const epochJd = toNumber(raw.epoch_osculation);
  const eccentricity = toNumber(raw.eccentricity);
  const semiMajorAxisAu = toNumber(raw.semi_major_axis);
  const inclinationDeg = toNumber(raw.inclination);
  const ascendingNodeDeg = toNumber(raw.ascending_node_longitude);
  const perihelionArgDeg = toNumber(raw.perihelion_argument);
  const meanAnomalyDeg = toNumber(raw.mean_anomaly);
  const meanMotionDegPerDay = toNumber(raw.mean_motion);
  if (
    epochJd === null ||
    eccentricity === null ||
    semiMajorAxisAu === null ||
    inclinationDeg === null ||
    ascendingNodeDeg === null ||
    perihelionArgDeg === null ||
    meanAnomalyDeg === null ||
    meanMotionDegPerDay === null
  ) {
    return null;
  }
  return {
    epochJd,
    eccentricity,
    semiMajorAxisAu,
    inclinationDeg,
    ascendingNodeDeg,
    perihelionArgDeg,
    meanAnomalyDeg,
    meanMotionDegPerDay,
    orbitClass: toText(raw.orbit_class?.orbit_class_type),
    orbitClassDescription: toText(raw.orbit_class?.orbit_class_description),
    moidAu: toNumber(raw.minimum_orbit_intersection),
    orbitUncertainty: toNumber(raw.orbit_uncertainty),
    dataArcDays: toNumber(raw.data_arc_in_days),
    observationsUsed: toNumber(raw.observations_used),
    firstObservation: toText(raw.first_observation_date),
    lastObservation: toText(raw.last_observation_date),
    periodDays: toNumber(raw.orbital_period),
    perihelionAu: toNumber(raw.perihelion_distance),
    aphelionAu: toNumber(raw.aphelion_distance),
  };
}

async function loadFeed(startDate: string, endDate: string): Promise<Result<NeoFeedResponse>> {
  'use cache';
  const res = await requestNasaJson('/neo/rest/v1/feed', { start_date: startDate, end_date: endDate }, 20_000);
  if (!res.ok) {
    cacheLife('seconds');
    return res;
  }

  const byDate = (res.data as RawFeed).near_earth_objects ?? {};
  const seen = new Set<string>();
  const asteroids: NeoAsteroid[] = [];
  const days: NeoDaySummary[] = [];

  for (let i = 0; i <= daysBetween(startDate, endDate); i++) {
    const date = addDays(startDate, i);
    const list = Array.isArray(byDate[date]) ? (byDate[date] as unknown[]) : [];
    let count = 0;
    let hazardous = 0;
    for (const raw of list) {
      const asteroid = normalizeAsteroid(raw, date);
      if (!asteroid) continue;
      const key = `${asteroid.id}:${asteroid.approach.epochMs}`;
      if (seen.has(key)) continue;
      seen.add(key);
      asteroids.push(asteroid);
      count++;
      if (asteroid.isHazardous) hazardous++;
    }
    days.push({ date, count, hazardous });
  }

  asteroids.sort((a, b) => a.approach.epochMs - b.approach.epochMs);
  cacheLife('hours');
  return ok({
    startDate,
    endDate,
    count: asteroids.length,
    hazardousCount: asteroids.filter((a) => a.isHazardous).length,
    days,
    asteroids,
  });
}

async function loadOrbit(id: string): Promise<OrbitalElements | null> {
  'use cache';
  const res = await requestNasaJson(`/neo/rest/v1/neo/${id}`, {}, 15_000);
  if (!res.ok) {
    cacheLife('seconds');
    return null;
  }
  const orbit = normalizeOrbit((res.data as RawNeo).orbital_data);
  if (orbit) cacheLife('days');
  else cacheLife('minutes');
  return orbit;
}

/** start 부터 days 일 동안(최대 7일) 지구에 접근하는 소행성 */
export async function getNeoFeed(start: string, days: number): Promise<Result<NeoFeedResponse>> {
  return loadFeed(start, addDays(start, days - 1));
}

/** 같은 기간 소행성들의 궤도 요소 (서버에서 소행성별 lookup API 를 병렬 호출) */
export async function getNeoOrbits(start: string, days: number): Promise<Result<NeoOrbitsResponse>> {
  const endDate = addDays(start, days - 1);
  const feed = await loadFeed(start, endDate);
  if (!feed.ok) return feed;

  const ids = [...new Set(feed.data.asteroids.map((a) => a.id))];
  // NASA lookup 은 요청당 약 3초가 걸리지만 동시 요청에는 제한이 없어서(측정: 12개 동시 3.7초) 20개씩 병렬로 보낸다
  const orbits = await mapWithConcurrency(ids, 20, loadOrbit);
  return ok({
    startDate: start,
    endDate,
    orbits: Object.fromEntries(ids.map((id, index) => [id, orbits[index]])),
  });
}
