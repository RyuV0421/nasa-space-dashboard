import type { KeplerElements } from './astro';

// ───────────── APOD (Astronomy Picture of the Day) ─────────────

export type ApodMediaType = 'image' | 'video' | 'other';

/**
 * 데이터 출처
 * - apod-api          : api.nasa.gov/planetary/apod (공식 APOD API)
 * - nasa-science-feed : science.nasa.gov/feed/apod-basic (APOD API 장애 시 대체 경로)
 */
export type ApodSource = 'apod-api' | 'nasa-science-feed';

export interface Apod {
  /** YYYY-MM-DD */
  date: string;
  title: string;
  explanation: string;
  mediaType: ApodMediaType;
  /** 화면 표시용 URL (이미지: 중간 해상도 / 영상: embed 또는 파일 URL) */
  url: string | null;
  /** 고해상도 이미지 */
  hdUrl: string | null;
  /** 갤러리 썸네일 */
  thumbnailUrl: string | null;
  /** 이미지 출처·저작권 표기 */
  credit: string | null;
  /** 이미지 대체 텍스트 */
  alt: string | null;
  /** 원문 페이지 */
  pageUrl: string | null;
  source: ApodSource;
}

export interface ApodGalleryResponse {
  /** YYYY-MM */
  month: string;
  /** 최신 날짜가 먼저 오도록 정렬 */
  items: Apod[];
  /** 더 불러올 이전 달 (없으면 null) */
  previousMonth: string | null;
}

// ───────────── NeoWs (Near Earth Object Web Service) ─────────────

export interface NeoApproach {
  /** 예: "2026-Nov-23 23:08" (UTC 기준) */
  dateFull: string;
  epochMs: number;
  missKm: number;
  missLunar: number;
  missAu: number;
  velocityKms: number;
  velocityKmh: number;
  orbitingBody: string;
}

export interface NeoAsteroid {
  id: string;
  name: string;
  jplUrl: string;
  absoluteMagnitude: number | null;
  diameterMinM: number | null;
  diameterMaxM: number | null;
  isHazardous: boolean;
  isSentry: boolean;
  /** feed 날짜 키 (YYYY-MM-DD) */
  date: string;
  approach: NeoApproach;
}

export interface NeoDaySummary {
  date: string;
  count: number;
  hazardous: number;
}

export interface NeoFeedResponse {
  startDate: string;
  endDate: string;
  count: number;
  hazardousCount: number;
  days: NeoDaySummary[];
  /** 최근접 시각 순 */
  asteroids: NeoAsteroid[];
}

export interface OrbitalElements extends KeplerElements {
  orbitClass: string | null;
  orbitClassDescription: string | null;
  /** 지구 궤도와의 최소 교차 거리 (AU) */
  moidAu: number | null;
  /** 궤도 불확실도 0(정확) ~ 9(불확실) */
  orbitUncertainty: number | null;
  dataArcDays: number | null;
  observationsUsed: number | null;
  firstObservation: string | null;
  lastObservation: string | null;
  periodDays: number | null;
  perihelionAu: number | null;
  aphelionAu: number | null;
}

export interface NeoOrbitsResponse {
  startDate: string;
  endDate: string;
  /** 소행성 id → 궤도 요소 (조회 실패 시 null) */
  orbits: Record<string, OrbitalElements | null>;
}

// ───────────── 공통 ─────────────

export interface ApiErrorBody {
  error: { code: string; message: string };
}
