import { useEffect, useState, useSyncExternalStore } from 'react';

import { localTodayIso } from '@/lib/dates';

/**
 * 브라우저 전용 값(현지 날짜·현재 시각)을 안전하게 읽는 훅들.
 * 서버 프리렌더 때는 null 을 돌려주고, 하이드레이션 직후 실제 값으로 다시 렌더된다.
 * (렌더 중 Date.now() 를 직접 부르면 Cache Components 프리렌더 오류와 하이드레이션 불일치가 생긴다)
 */

function subscribeNever() {
  return () => {};
}

function getNull() {
  return null;
}

function getLocalToday() {
  return localTodayIso();
}

/** 사용자 현지 시간대 기준 오늘 (YYYY-MM-DD). 서버에서는 null */
export function useLocalToday(): string | null {
  return useSyncExternalStore(subscribeNever, getLocalToday, getNull);
}

function subscribeMinute(onChange: () => void) {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
}

function getCurrentMinute() {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

/** 분 단위로 갱신되는 현재 시각(ms). 서버에서는 null */
export function useCurrentMinute(): number | null {
  return useSyncExternalStore(subscribeMinute, getCurrentMinute, getNull);
}

/** 요소 크기 추적 (ResizeObserver). ref 콜백과 크기를 돌려준다. */
export function useElementSize<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, size] as const;
}

/**
 * 히스토리 항목을 새로 만들지 않고 URL 검색 파라미터만 바꾼다.
 * Next.js 라우터와 통합되어 useSearchParams() 값도 함께 바뀐다 (서버 요청 없음).
 */
export function replaceSearchParams(update: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(update)) {
    if (value === null) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
  }
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}
