/**
 * 천체 위치 근사 계산 모듈 (브라우저·서버 공용, 외부 의존성 없음)
 *
 * - 소행성: NeoWs 궤도 요소(접촉 궤도 요소)로 2체(Kepler) 궤도 전파
 * - 지구: Standish(JPL)의 근사 궤도 요소 + 달에 의한 지구-달 질량중심 보정
 * - 달: Astronomical Almanac 저정밀 공식 (오차 약 0.3°)
 * - 지구 자전: GMST(그리니치 평균 항성시)
 *
 * 행성 섭동과 지구 중력에 의한 궤도 휘어짐을 무시하므로 결과는 "시각화용 근사치"다.
 * 정밀 관측 계획에는 JPL Horizons 같은 n체 적분 결과를 사용해야 한다.
 *
 * 좌표계 표기
 * - ecl  : 황도 좌표 (J2000 기준)
 * - eq   : 적도 좌표 (해당 시점의 평균 적도·춘분점)
 * - ecef : 지구 고정 좌표 (x축 = 그리니치 자오선, z축 = 북극), 단위 km
 */

export const AU_KM = 149_597_870.7;
export const EARTH_RADIUS_KM = 6_371.0;
export const LUNAR_DISTANCE_KM = 384_400;

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const TWO_PI = Math.PI * 2;
const J2000 = 2_451_545.0;
/** TT − UTC (2017년 이후 69.184초). TDB ≈ TT 로 취급한다. */
const TT_MINUS_UTC_DAYS = 69.184 / 86_400;
/** 빛이 1 AU를 지나는 데 걸리는 시간(일) */
const LIGHT_DAYS_PER_AU = 499.004_784 / 86_400;
/** 달 질량 / (지구 + 달 질량) */
const MOON_MASS_FRACTION = 0.012_150_58;
const OBLIQUITY_J2000 = 23.439_291_1 * DEG;

export type Vec3 = readonly [number, number, number];

/** 2체 궤도 전파에 필요한 최소한의 궤도 요소 (J2000 황도 기준) */
export interface KeplerElements {
  /** 접촉 궤도 요소의 기준 시각 (율리우스일, TDB) */
  epochJd: number;
  eccentricity: number;
  semiMajorAxisAu: number;
  inclinationDeg: number;
  ascendingNodeDeg: number;
  perihelionArgDeg: number;
  meanAnomalyDeg: number;
  meanMotionDegPerDay: number;
}

// ───────────────────────── 벡터 유틸 ─────────────────────────

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function scale(v: Vec3, k: number): Vec3 {
  return [v[0] * k, v[1] * k, v[2] * k];
}
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function length(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}
function sinDeg(x: number): number {
  return Math.sin(x * DEG);
}
function cosDeg(x: number): number {
  return Math.cos(x * DEG);
}
function angleBetweenDeg(a: Vec3, b: Vec3): number {
  const c = dot(a, b) / (length(a) * length(b));
  return Math.acos(Math.min(1, Math.max(-1, c))) * RAD;
}

// ───────────────────────── 시간 ─────────────────────────

export function msToJd(ms: number): number {
  return ms / 86_400_000 + 2_440_587.5;
}

export function jdToMs(jd: number): number {
  return (jd - 2_440_587.5) * 86_400_000;
}

/** 그리니치 평균 항성시 (라디안). UT1 ≈ UTC 로 근사. */
export function gmstRad(jdUt: number): number {
  const d = jdUt - J2000;
  const t = d / 36_525;
  const deg = 280.460_618_37 + 360.985_647_366_29 * d + 0.000_387_933 * t * t - (t * t * t) / 38_710_000;
  return (((deg % 360) + 360) % 360) * DEG;
}

// ───────────────────────── 궤도 역학 ─────────────────────────

/** Kepler 방정식 E − e·sinE = M 을 뉴턴법으로 푼다 (타원 궤도). */
function solveKepler(meanAnomalyRad: number, e: number): number {
  let m = meanAnomalyRad % TWO_PI;
  if (m > Math.PI) m -= TWO_PI;
  else if (m < -Math.PI) m += TWO_PI;

  let ecc = e < 0.8 ? m : m >= 0 ? Math.PI : -Math.PI;
  for (let k = 0; k < 60; k++) {
    const delta = (ecc - e * Math.sin(ecc) - m) / (1 - e * Math.cos(ecc));
    ecc -= delta;
    if (Math.abs(delta) < 1e-13) break;
  }
  return ecc;
}

/** 궤도면 좌표를 황도 좌표로 회전 (단위: AU) */
function orbitToEcliptic(
  a: number,
  e: number,
  iDeg: number,
  nodeDeg: number,
  periDeg: number,
  eccentricAnomaly: number,
): Vec3 {
  const xv = a * (Math.cos(eccentricAnomaly) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly);

  const cO = cosDeg(nodeDeg);
  const sO = sinDeg(nodeDeg);
  const ci = cosDeg(iDeg);
  const si = sinDeg(iDeg);
  const cw = cosDeg(periDeg);
  const sw = sinDeg(periDeg);

  return [
    (cO * cw - sO * sw * ci) * xv + (-cO * sw - sO * cw * ci) * yv,
    (sO * cw + cO * sw * ci) * xv + (-sO * sw + cO * cw * ci) * yv,
    sw * si * xv + cw * si * yv,
  ];
}

/** 소행성의 일심 황도 좌표 (AU). 타원 궤도가 아니면 null. */
export function asteroidHeliocentric(el: KeplerElements, jdTdb: number): Vec3 | null {
  const e = el.eccentricity;
  if (!(e >= 0 && e < 1) || !(el.semiMajorAxisAu > 0) || !Number.isFinite(el.meanMotionDegPerDay)) {
    return null;
  }
  const meanAnomaly = (el.meanAnomalyDeg + el.meanMotionDegPerDay * (jdTdb - el.epochJd)) * DEG;
  const eccentricAnomaly = solveKepler(meanAnomaly, e);
  return orbitToEcliptic(
    el.semiMajorAxisAu,
    e,
    el.inclinationDeg,
    el.ascendingNodeDeg,
    el.perihelionArgDeg,
    eccentricAnomaly,
  );
}

/** 지구-달 질량중심의 일심 황도 좌표 (AU) — Standish 근사 궤도 요소 (1800~2050년) */
function earthMoonBarycenter(jdTdb: number): Vec3 {
  const t = (jdTdb - J2000) / 36_525;
  const a = 1.000_002_61 + 0.000_005_62 * t;
  const e = 0.016_711_23 - 0.000_043_92 * t;
  const inclination = -0.000_015_31 - 0.012_946_68 * t;
  const meanLongitude = 100.464_571_66 + 35_999.372_449_81 * t;
  const perihelionLongitude = 102.937_681_93 + 0.323_273_64 * t;
  const node = 0;
  const meanAnomaly = (meanLongitude - perihelionLongitude) * DEG;
  return orbitToEcliptic(a, e, inclination, node, perihelionLongitude - node, solveKepler(meanAnomaly, e));
}

/**
 * 달의 지구 중심 황도 좌표 (해당 시점 평균 춘분점 기준, km)
 * Astronomical Almanac 저정밀 공식.
 */
export function moonGeocentricEcliptic(jdTt: number): Vec3 {
  const t = (jdTt - J2000) / 36_525;
  const lambda =
    218.32 +
    481_267.881 * t +
    6.29 * sinDeg(135.0 + 477_198.87 * t) -
    1.27 * sinDeg(259.3 - 413_335.36 * t) +
    0.66 * sinDeg(235.7 + 890_534.22 * t) +
    0.21 * sinDeg(269.9 + 954_397.74 * t) -
    0.19 * sinDeg(357.5 + 35_999.05 * t) -
    0.11 * sinDeg(186.5 + 966_404.03 * t);
  const beta =
    5.13 * sinDeg(93.3 + 483_202.02 * t) +
    0.28 * sinDeg(228.2 + 960_400.89 * t) -
    0.28 * sinDeg(318.3 + 6_003.15 * t) -
    0.17 * sinDeg(217.6 - 407_332.21 * t);
  const parallax =
    0.9508 +
    0.0518 * cosDeg(135.0 + 477_198.87 * t) +
    0.0095 * cosDeg(259.3 - 413_335.36 * t) +
    0.0078 * cosDeg(235.7 + 890_534.22 * t) +
    0.0028 * cosDeg(269.9 + 954_397.74 * t);
  const r = 6_378.137 / sinDeg(parallax);
  return [r * cosDeg(beta) * cosDeg(lambda), r * cosDeg(beta) * sinDeg(lambda), r * sinDeg(beta)];
}

/** 지구 중심의 일심 황도 좌표 (AU) */
function earthHeliocentric(jdTdb: number): Vec3 {
  const emb = earthMoonBarycenter(jdTdb);
  const moonAu = scale(moonGeocentricEcliptic(jdTdb), 1 / AU_KM);
  return sub(emb, scale(moonAu, MOON_MASS_FRACTION));
}

// ───────────────────────── 좌표 변환 ─────────────────────────

function eclipticToEquatorial(v: Vec3, obliquityRad: number): Vec3 {
  const c = Math.cos(obliquityRad);
  const s = Math.sin(obliquityRad);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

function meanObliquityOfDate(jdTt: number): number {
  const t = (jdTt - J2000) / 36_525;
  return (23.439_291 - 0.013_004_2 * t) * DEG;
}

/** J2000 황도 → 해당 시점 평균 적도 (세차는 황경 회전으로 근사) */
function eclipticJ2000ToEquatorialOfDate(v: Vec3, jdTt: number): Vec3 {
  const t = (jdTt - J2000) / 36_525;
  const p = 1.396_971 * t * DEG;
  const c = Math.cos(p);
  const s = Math.sin(p);
  const precessed: Vec3 = [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
  return eclipticToEquatorial(precessed, meanObliquityOfDate(jdTt));
}

/** 관성 적도 좌표 → 지구 고정 좌표 (GMST 만큼 회전) */
export function equatorialToEcef(v: Vec3, gmst: number): Vec3 {
  const c = Math.cos(gmst);
  const s = Math.sin(gmst);
  return [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]];
}

/** 지구 고정 좌표 → 위도/경도 (구형 지구 근사) */
export function ecefToLatLon(v: Vec3): { lat: number; lon: number } {
  const r = length(v);
  return {
    lat: Math.asin(v[2] / r) * RAD,
    lon: Math.atan2(v[1], v[0]) * RAD,
  };
}

function raDecDeg(v: Vec3): { ra: number; dec: number } {
  const r = length(v);
  const ra = Math.atan2(v[1], v[0]) * RAD;
  return { ra: (ra + 360) % 360, dec: Math.asin(v[2] / r) * RAD };
}

// ───────────────────────── 상태 계산 ─────────────────────────

export interface BodyState {
  /** 지구 고정 좌표 (km) */
  ecef: Vec3;
  /** 해당 시점 평균 적도 좌표 (km, 관성계) */
  eq: Vec3;
  distanceKm: number;
  /** 천정 통과 지점(sub-point): 이 천체가 머리 바로 위에 보이는 지표상의 점 */
  lat: number;
  lon: number;
}

export interface AsteroidState extends BodyState {
  heliocentricDistanceAu: number;
  /** 위상각: 태양–소행성–지구 사이 각 */
  phaseAngleDeg: number;
  /** 이각: 하늘에서 태양으로부터 떨어진 각 */
  elongationDeg: number;
  /** J2000(ICRF) 기준 적경/적위 — 외부 천체력과 비교용 */
  raJ2000: number;
  decJ2000: number;
}

function toBodyState(eqKm: Vec3, gmst: number): BodyState {
  const ecef = equatorialToEcef(eqKm, gmst);
  const { lat, lon } = ecefToLatLon(ecef);
  return { ecef, eq: eqKm, distanceKm: length(eqKm), lat, lon };
}

/** 특정 시각(ms, UTC)의 소행성 상태. 광행차(빛 이동 시간) 1회 보정 포함. */
export function computeAsteroidState(el: KeplerElements, ms: number): AsteroidState | null {
  const jdUt = msToJd(ms);
  const jdTt = jdUt + TT_MINUS_UTC_DAYS;
  const earth = earthHeliocentric(jdTt);

  let helio = asteroidHeliocentric(el, jdTt);
  if (!helio) return null;
  const lightTime = length(sub(helio, earth)) * LIGHT_DAYS_PER_AU;
  helio = asteroidHeliocentric(el, jdTt - lightTime);
  if (!helio) return null;

  const geoEclAu = sub(helio, earth);
  const eqKm = scale(eclipticJ2000ToEquatorialOfDate(geoEclAu, jdTt), AU_KM);
  const base = toBodyState(eqKm, gmstRad(jdUt));
  const j2000 = raDecDeg(eclipticToEquatorial(geoEclAu, OBLIQUITY_J2000));

  const toSun = scale(helio, -1);
  const toEarth = scale(geoEclAu, -1);
  return {
    ...base,
    heliocentricDistanceAu: length(helio),
    phaseAngleDeg: angleBetweenDeg(toSun, toEarth),
    elongationDeg: angleBetweenDeg(scale(earth, -1), geoEclAu),
    raJ2000: j2000.ra,
    decJ2000: j2000.dec,
  };
}

/** 태양의 지구 중심 상태 */
export function computeSunState(ms: number): BodyState {
  const jdUt = msToJd(ms);
  const jdTt = jdUt + TT_MINUS_UTC_DAYS;
  const sunGeoAu = scale(earthHeliocentric(jdTt), -1);
  return toBodyState(scale(eclipticJ2000ToEquatorialOfDate(sunGeoAu, jdTt), AU_KM), gmstRad(jdUt));
}

/** 달의 지구 중심 상태 */
export function computeMoonState(ms: number): BodyState {
  const jdUt = msToJd(ms);
  const jdTt = jdUt + TT_MINUS_UTC_DAYS;
  const eqKm = eclipticToEquatorial(moonGeocentricEcliptic(jdTt), meanObliquityOfDate(jdTt));
  return toBodyState(eqKm, gmstRad(jdUt));
}

// ───────────────────────── 관측자 기준 ─────────────────────────

export interface HorizontalCoords {
  /** 고도 (지평선 위 각도, 도) */
  alt: number;
  /** 방위각 (북 = 0°, 동 = 90°) */
  az: number;
}

/** 관측자(위도·경도·고도 m)에서 본 천체의 지평 좌표. 시차(parallax) 포함, 대기 굴절 무시. */
export function topocentric(
  targetEcefKm: Vec3,
  latDeg: number,
  lonDeg: number,
  heightM = 0,
): HorizontalCoords {
  const r = EARTH_RADIUS_KM + heightM / 1000;
  const cl = cosDeg(latDeg);
  const sl = sinDeg(latDeg);
  const co = cosDeg(lonDeg);
  const so = sinDeg(lonDeg);
  const up: Vec3 = [cl * co, cl * so, sl];
  const east: Vec3 = [-so, co, 0];
  const north: Vec3 = [-sl * co, -sl * so, cl];
  const rel = sub(targetEcefKm, scale(up, r));
  const dist = length(rel);
  const alt = Math.asin(Math.min(1, Math.max(-1, dot(rel, up) / dist))) * RAD;
  const az = (Math.atan2(dot(rel, east), dot(rel, north)) * RAD + 360) % 360;
  return { alt, az };
}

/** HG 등급 체계로 추정한 겉보기 등급 (G = 0.15 가정) */
export function apparentMagnitude(
  absoluteMagnitude: number,
  heliocentricAu: number,
  geocentricAu: number,
  phaseAngleDeg: number,
  slope = 0.15,
): number {
  const halfTan = Math.tan((phaseAngleDeg * DEG) / 2);
  const phi1 = Math.exp(-3.33 * Math.pow(halfTan, 0.63));
  const phi2 = Math.exp(-1.87 * Math.pow(halfTan, 1.22));
  const phase = Math.max(1e-6, (1 - slope) * phi1 + slope * phi2);
  return absoluteMagnitude + 5 * Math.log10(heliocentricAu * geocentricAu) - 2.5 * Math.log10(phase);
}

const COMPASS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'] as const;

/** 방위각을 8방위 한국어로 */
export function compassKo(azDeg: number): string {
  return COMPASS[Math.round((((azDeg % 360) + 360) % 360) / 45) % 8];
}

/** 위도·경도를 "북위 12.3° · 동경 45.6°" 형식으로 */
export function formatLatLonKo(lat: number, lon: number): string {
  const ns = lat >= 0 ? '북위' : '남위';
  const ew = lon >= 0 ? '동경' : '서경';
  return `${ns} ${Math.abs(lat).toFixed(1)}° · ${ew} ${Math.abs(lon).toFixed(1)}°`;
}
