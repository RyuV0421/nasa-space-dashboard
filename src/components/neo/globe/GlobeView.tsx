'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

import { useElementSize } from '@/lib/client/hooks';

import { GlobeErrorBoundary } from './GlobeErrorBoundary';
import type { GlobeCanvasProps } from './types';

// three-globe 는 모듈을 불러오는 순간 window 를 참조하므로 서버 렌더링에서 제외한다
const GlobeCanvas = dynamic(() => import('./GlobeCanvas'), {
  ssr: false,
  loading: () => <GlobeLoading />,
});

export function GlobeLoading({ label = '3D 지구를 준비하는 중…' }: { label?: string }) {
  return (
    <div className="grid size-full place-items-center" role="status">
      <div className="flex flex-col items-center gap-4">
        <div className="relative size-40">
          <div className="absolute inset-0 animate-pulse rounded-full bg-gradient-to-br from-sky-500/30 via-indigo-500/20 to-transparent" />
          <div className="absolute inset-3 rounded-full border border-sky-300/20" />
          <div className="absolute -inset-4 animate-spin rounded-full border-t border-sky-300/40 [animation-duration:3s]" />
        </div>
        <p className="text-sm text-slate-400">{label}</p>
      </div>
    </div>
  );
}

/**
 * Next.js(Cache Components)는 다른 메뉴로 이동할 때 이 화면을 언마운트하지 않고 <Activity> 로 숨긴다.
 * 숨겨질 때 globe.gl 이 해체(WebGL 렌더러 정리)되는데, 다시 보일 때 같은 인스턴스를 재사용하면 빈 화면이 된다.
 * → 다시 보이는 순간 key 를 바꿔 3D 캔버스를 새로 만든다. (첫 마운트에서는 다시 만들지 않음)
 */
function useRemountKeyOnReshow(): number {
  const [generation, setGeneration] = useState(0);
  const mountedOnce = useRef(false);

  useEffect(() => {
    if (!mountedOnce.current) {
      mountedOnce.current = true;
      return;
    }
    const frame = requestAnimationFrame(() => setGeneration((value) => value + 1));
    return () => cancelAnimationFrame(frame);
  }, []);

  return generation;
}

/** 부모 크기에 맞춰 3D 지구를 그리는 래퍼 */
export function GlobeView(props: Omit<GlobeCanvasProps, 'width' | 'height'>) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const generation = useRemountKeyOnReshow();

  return (
    <div ref={ref} className="absolute inset-0">
      <GlobeErrorBoundary>
        {size.width > 0 && size.height > 0 ? (
          <GlobeCanvas key={generation} {...props} width={size.width} height={size.height} />
        ) : (
          <GlobeLoading />
        )}
      </GlobeErrorBoundary>
    </div>
  );
}
