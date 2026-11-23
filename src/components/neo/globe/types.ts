/**
 * 3D 지구 컴포넌트에 넘기는 데이터 타입.
 * GlobeCanvas 는 브라우저 전용 모듈(three-globe 가 window 를 참조)이라 타입만 이 파일로 분리했다.
 */

export interface LatLngAlt {
  lat: number;
  lng: number;
  /** 지구 반지름 단위 표시 고도 */
  alt: number;
}

export interface GlobeAsteroid {
  id: string;
  name: string;
  hazardous: boolean;
}

export interface GlobeSpot {
  id: string;
  lat: number;
  lng: number;
  color: string;
  /** 막대 높이 (지구 반지름 단위) */
  height: number;
  /** 마우스를 올렸을 때 보여 줄 HTML */
  tooltip: string;
}

export interface GlobeFocus {
  lat: number;
  lng: number;
  altitude: number;
  /** 같은 위치로 다시 이동할 때도 반응하도록 바꿔 주는 값 */
  nonce: number;
}

export interface GlobeCanvasProps {
  width: number;
  height: number;
  /** 궤도 요소가 있는 소행성 목록 (목록이 바뀔 때만 새 배열) */
  asteroids: GlobeAsteroid[];
  selectedId: string | null;
  /** 현재 시각의 소행성 위치 */
  positions: Record<string, LatLngAlt & { distanceKm: number }>;
  moon: LatLngAlt & { distanceKm: number };
  /** 태양이 머리 위에 있는 지점 (낮/밤 경계 계산용) */
  sun: { lat: number; lng: number };
  trajectory: [number, number, number][] | null;
  visibility: { lat: number; lng: number }[];
  spots: GlobeSpot[];
  focus: GlobeFocus | null;
  onSelectAsteroid: (id: string) => void;
  onSelectSpot: (id: string) => void;
}
