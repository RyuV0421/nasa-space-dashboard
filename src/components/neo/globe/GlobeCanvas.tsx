'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Object3D,
} from 'three';

import { escapeHtml, formatDistanceShort } from '@/lib/format';

import { getDayNightMaterial, setSunDirection } from './dayNightMaterial';
import type { GlobeCanvasProps, GlobeSpot } from './types';

/**
 * react-globe.gl 로 그리는 3D 지구 (브라우저 전용 — GlobeView 에서 ssr:false 로 불러온다)
 *
 * 성능 메모: three-globe 는 데이터 객체의 "참조"로 3D 객체를 식별한다.
 * 시간 슬라이더를 움직일 때마다 데이터 객체를 새로 만들면 3D 객체를 매번 지웠다 다시 만들므로,
 * 데이터 배열은 선택이 바뀔 때만 새로 만들고 위치는 접근자(accessor) 함수를 바꿔서 갱신한다.
 */

type ObjectDatum =
  | { kind: 'moon'; id: 'moon' }
  | { kind: 'asteroid'; id: string; name: string; hazardous: boolean; selected: boolean };

type PathDatum = { kind: 'trajectory' | 'stalk'; points: [number, number, number][] };

type HtmlDatum = { kind: 'sun' } | { kind: 'moon' } | { kind: 'label'; id: string; text: string };

const COLORS = {
  asteroid: '#7dd3fc',
  hazardous: '#fb7185',
  selected: '#fde68a',
  moon: '#d4d4d8',
};

let glowTexture: CanvasTexture | null = null;

function getGlowTexture(): CanvasTexture | null {
  if (glowTexture) return glowTexture;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.22, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new CanvasTexture(canvas);
  return glowTexture;
}

/** 소행성: 작은 구 + 빛번짐 스프라이트 / 달: 회색 구 (모듈 수준 함수 → 참조가 고정되어 불필요한 재생성 방지) */
function createObject(d: object): Object3D {
  const datum = d as ObjectDatum;
  if (datum.kind === 'moon') {
    return new Mesh(new SphereGeometry(7, 24, 16), new MeshBasicMaterial({ color: COLORS.moon }));
  }
  const color = datum.selected ? COLORS.selected : datum.hazardous ? COLORS.hazardous : COLORS.asteroid;
  const group = new Group();
  group.add(new Mesh(new SphereGeometry(datum.selected ? 2.6 : 1.7, 16, 12), new MeshBasicMaterial({ color })));
  const texture = getGlowTexture();
  if (texture) {
    const sprite = new Sprite(
      new SpriteMaterial({
        map: texture,
        color,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        opacity: datum.selected ? 0.95 : 0.6,
      }),
    );
    sprite.scale.setScalar(datum.selected ? 24 : 10);
    group.add(sprite);
  }
  return group;
}

/**
 * globe.gl(CSS2DRenderer)은 요소의 transform 을 덮어써서 요소 "중심"을 좌표에 맞춘다.
 * 그대로 두면 라벨이 소행성을 가리므로, 크기 0인 앵커 안에 라벨을 넣어 오른쪽으로 비켜 놓는다.
 */
function createHtmlElement(d: object): HTMLElement {
  const datum = d as HtmlDatum;
  const anchor = document.createElement('div');
  anchor.className = 'globe-anchor';
  const el = document.createElement('div');
  if (datum.kind === 'sun') {
    el.className = 'globe-sun';
    el.textContent = '☀';
  } else {
    el.className = datum.kind === 'moon' ? 'globe-label globe-label-moon' : 'globe-label';
    el.textContent = datum.kind === 'moon' ? '달' : datum.text;
  }
  anchor.append(el);
  return anchor;
}

/** 소행성·관측 명소만 마우스 반응 (궤적·격자 점 등은 클릭을 가로채지 않도록) */
function interactiveOnly(obj: Object3D): boolean {
  const type = (obj as Object3D & { __globeObjType?: string }).__globeObjType;
  return type === 'object' || type === 'point';
}

const spotLat = (d: object) => (d as GlobeSpot).lat;
const spotLng = (d: object) => (d as GlobeSpot).lng;
const spotColor = (d: object) => (d as GlobeSpot).color;
const spotHeight = (d: object) => (d as GlobeSpot).height;
const spotTooltip = (d: object) => (d as GlobeSpot).tooltip;
const pathPoints = (d: object) => (d as PathDatum).points;
const pointLat = (p: [number, number, number]) => p[0];
const pointLng = (p: [number, number, number]) => p[1];
const pointAlt = (p: [number, number, number]) => p[2];
const pathColor = (d: object) =>
  (d as PathDatum).kind === 'trajectory'
    ? ['rgba(125,211,252,0.06)', 'rgba(224,242,254,0.95)', 'rgba(125,211,252,0.06)']
    : ['rgba(253,230,138,0.95)', 'rgba(253,230,138,0.2)'];
const pathStroke = (d: object) => ((d as PathDatum).kind === 'trajectory' ? 0.8 : 0.45);
const pathDash = (d: object) => ((d as PathDatum).kind === 'stalk' ? 0.05 : 1);
const pathGap = (d: object) => ((d as PathDatum).kind === 'stalk' ? 0.035 : 0);
const ringColor = () => (t: number) => `rgba(253,230,138,${(1 - t).toFixed(3)})`;
const particleColor = () => 'rgba(74,222,128,0.75)';

export default function GlobeCanvas({
  width,
  height,
  asteroids,
  selectedId,
  positions,
  moon,
  sun,
  trajectory,
  visibility,
  spots,
  focus,
  onSelectAsteroid,
  onSelectSpot,
}: GlobeCanvasProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const material = getDayNightMaterial();

  // 처음 한 번: 한반도가 보이도록 카메라 배치 + 확대/축소 범위 제한
  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    globe.pointOfView({ lat: 26, lng: 128, altitude: 3.4 }, 0);
    const controls = globe.controls();
    controls.minDistance = 140;
    controls.maxDistance = 1_600;
  }, []);

  useEffect(() => {
    if (focus) globeRef.current?.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: focus.altitude }, 1_000);
  }, [focus]);

  useEffect(() => {
    setSunDirection(sun.lat, sun.lng);
  }, [sun.lat, sun.lng]);

  // ── 3D 객체 (소행성 + 달) ──
  const objectsData = useMemo<ObjectDatum[]>(
    () => [
      { kind: 'moon', id: 'moon' },
      ...asteroids.map((a) => ({
        kind: 'asteroid' as const,
        id: a.id,
        name: a.name,
        hazardous: a.hazardous,
        selected: a.id === selectedId,
      })),
    ],
    [asteroids, selectedId],
  );

  const positionOf = useCallback(
    (d: object) => {
      const datum = d as ObjectDatum;
      return datum.kind === 'moon' ? moon : positions[datum.id];
    },
    [positions, moon],
  );
  const objectLat = useCallback((d: object) => positionOf(d)?.lat ?? 0, [positionOf]);
  const objectLng = useCallback((d: object) => positionOf(d)?.lng ?? 0, [positionOf]);
  const objectAlt = useCallback((d: object) => positionOf(d)?.alt ?? 0, [positionOf]);
  const objectLabel = useCallback(
    (d: object) => {
      const datum = d as ObjectDatum;
      const position = positionOf(d);
      const title = datum.kind === 'moon' ? '달' : escapeHtml(datum.name);
      const distance = position ? `지구 중심에서 ${formatDistanceShort(position.distanceKm)}` : '';
      const hint = datum.kind === 'asteroid' && !datum.selected ? '<br/><span style="color:#7dd3fc">클릭해서 선택</span>' : '';
      return `<div class="globe-tip"><b>${title}</b><br/>${distance}${hint}</div>`;
    },
    [positionOf],
  );
  const handleObjectClick = useCallback(
    (d: object) => {
      const datum = d as ObjectDatum;
      if (datum.kind === 'asteroid') onSelectAsteroid(datum.id);
    },
    [onSelectAsteroid],
  );

  // ── 궤적 + 천정 지점까지 내려오는 점선 ──
  const selectedPosition = selectedId ? positions[selectedId] : undefined;
  const pathsData = useMemo<PathDatum[]>(() => {
    const list: PathDatum[] = [];
    if (trajectory && trajectory.length > 1) list.push({ kind: 'trajectory', points: trajectory });
    if (selectedPosition) {
      list.push({
        kind: 'stalk',
        points: [
          [selectedPosition.lat, selectedPosition.lng, 0.004],
          [selectedPosition.lat, selectedPosition.lng, selectedPosition.alt],
        ],
      });
    }
    return list;
  }, [trajectory, selectedPosition]);

  // ── 천정 지점 파동 ──
  const ringsData = useMemo(() => (selectedId ? [{ id: selectedId }] : []), [selectedId]);
  const ringLat = useCallback(() => selectedPosition?.lat ?? 0, [selectedPosition]);
  const ringLng = useCallback(() => selectedPosition?.lng ?? 0, [selectedPosition]);

  // ── 관측 가능 지역 (초록 점) ──
  const particlesData = useMemo(() => (visibility.length > 0 ? [{ points: visibility }] : []), [visibility]);

  // ── 라벨: 태양 천정점, 달, 선택한 소행성 ──
  const selectedName = asteroids.find((a) => a.id === selectedId)?.name ?? null;
  const htmlData = useMemo<HtmlDatum[]>(() => {
    const list: HtmlDatum[] = [{ kind: 'sun' }, { kind: 'moon' }];
    if (selectedId && selectedName) list.push({ kind: 'label', id: selectedId, text: selectedName });
    return list;
  }, [selectedId, selectedName]);
  const htmlPosition = useCallback(
    (d: object) => {
      const datum = d as HtmlDatum;
      if (datum.kind === 'sun') return { lat: sun.lat, lng: sun.lng, alt: 0.01 };
      if (datum.kind === 'moon') return moon;
      return positions[datum.id] ?? { lat: 0, lng: 0, alt: 0 };
    },
    [sun.lat, sun.lng, moon, positions],
  );
  const htmlLat = useCallback((d: object) => htmlPosition(d).lat, [htmlPosition]);
  const htmlLng = useCallback((d: object) => htmlPosition(d).lng, [htmlPosition]);
  const htmlAlt = useCallback((d: object) => htmlPosition(d).alt, [htmlPosition]);

  const handleSpotClick = useCallback((d: object) => onSelectSpot((d as GlobeSpot).id), [onSelectSpot]);

  return (
    <Globe
      ref={globeRef}
      width={width}
      height={height}
      backgroundColor="rgba(0,0,0,0)"
      rendererConfig={{ antialias: true, alpha: true }}
      animateIn={false}
      waitForGlobeReady={false}
      globeMaterial={material}
      showGraticules
      showAtmosphere
      atmosphereColor="#7dd3fc"
      atmosphereAltitude={0.16}
      pointerEventsFilter={interactiveOnly}
      // 소행성 + 달
      objectsData={objectsData}
      objectLat={objectLat}
      objectLng={objectLng}
      objectAltitude={objectAlt}
      objectThreeObject={createObject}
      objectLabel={objectLabel}
      onObjectClick={handleObjectClick}
      // 궤적
      pathsData={pathsData}
      pathPoints={pathPoints}
      pathPointLat={pointLat}
      pathPointLng={pointLng}
      pathPointAlt={pointAlt}
      pathColor={pathColor}
      pathStroke={pathStroke}
      pathDashLength={pathDash}
      pathDashGap={pathGap}
      pathTransitionDuration={0}
      // 천정 지점 파동
      ringsData={ringsData}
      ringLat={ringLat}
      ringLng={ringLng}
      ringAltitude={0.003}
      ringColor={ringColor}
      ringMaxRadius={4}
      ringPropagationSpeed={2.5}
      ringRepeatPeriod={800}
      // 관측 명소
      pointsData={spots}
      pointLat={spotLat}
      pointLng={spotLng}
      pointColor={spotColor}
      pointAltitude={spotHeight}
      pointRadius={0.42}
      pointResolution={8}
      pointLabel={spotTooltip}
      pointsTransitionDuration={0}
      onPointClick={handleSpotClick}
      // 관측 가능 지역
      particlesData={particlesData}
      particlesList="points"
      particleLat="lat"
      particleLng="lng"
      particleAltitude={0.005}
      particlesSize={3}
      particlesColor={particleColor}
      // 라벨
      htmlElementsData={htmlData}
      htmlLat={htmlLat}
      htmlLng={htmlLng}
      htmlAltitude={htmlAlt}
      htmlElement={createHtmlElement}
      htmlTransitionDuration={0}
    />
  );
}
