'use client';

import { useLayoutEffect, useRef, useState } from 'react';

import { ExpandIcon, ExternalIcon, PhotoIcon } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/Skeleton';
import { isDirectVideoFile } from '@/lib/media';
import type { Apod } from '@/lib/types';

/**
 * APOD 미디어 표시
 * - image : 일반 <img> (next/image 를 쓰지 않으므로 외부 도메인 설정·최적화 한도와 무관)
 * - video : YouTube/Vimeo 는 iframe, mp4 같은 파일은 <video>
 * - other : 원문 링크
 *
 * 같은 컴포넌트가 다른 날짜로 재사용될 때 상태가 섞이지 않도록 호출하는 쪽에서 key={apod.date} 를 준다.
 */
export function ApodMedia({ apod, fit = 'contain' }: { apod: Apod; fit?: 'contain' | 'cover' }) {
  if (apod.mediaType === 'image' && apod.url) return <ApodImage apod={apod} fit={fit} />;
  if (apod.mediaType === 'video' && apod.url) {
    return isDirectVideoFile(apod.url) ? (
      <VideoFile src={apod.url} poster={apod.thumbnailUrl} title={apod.title} />
    ) : (
      <VideoEmbed src={apod.url} title={apod.title} />
    );
  }
  return <OtherMedia apod={apod} />;
}

function ApodImage({ apod, fit }: { apod: Apod; fit: 'contain' | 'cover' }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const href = apod.hdUrl ?? apod.url ?? undefined;

  if (status === 'error') {
    return (
      <div className="grid aspect-[4/3] w-full place-items-center rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
        <div className="space-y-3">
          <PhotoIcon size={32} className="mx-auto text-slate-500" />
          <p className="text-sm text-slate-400">이미지를 불러오지 못했습니다.</p>
          {href && (
            <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              원본 이미지 열기 <ExternalIcon size={14} />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative block overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10"
      aria-label={`${apod.title} 고화질 원본 보기 (새 창)`}
    >
      {status === 'loading' && <Skeleton className="absolute inset-0 rounded-2xl" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- 외부 NASA 이미지는 일반 img 로 직접 표시 */}
      <img
        src={apod.url ?? undefined}
        alt={apod.alt ?? apod.title}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={`mx-auto w-full transition duration-700 ${
          fit === 'cover' ? 'h-full object-cover' : 'max-h-[78vh] object-contain'
        } ${status === 'loaded' ? 'opacity-100' : 'min-h-64 opacity-0'}`}
      />
      <span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100 group-focus-visible:opacity-100">
        <ExpandIcon size={14} /> 고화질 원본
      </span>
    </a>
  );
}

/** 페이지가 숨겨질 때(다른 메뉴로 이동) 재생을 멈추는 iframe */
function VideoEmbed({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useLayoutEffect(() => {
    const frame = ref.current;
    if (frame && frame.getAttribute('src') !== src) frame.setAttribute('src', src);
    return () => {
      // React <Activity> 가 화면을 숨기면 cleanup 이 실행된다 → 소리가 계속 나지 않도록 비운다
      frame?.setAttribute('src', 'about:blank');
    };
  }, [src]);

  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
      <iframe
        ref={ref}
        src={src}
        title={title}
        className="size-full"
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}

function VideoFile({ src, poster, title }: { src: string; poster: string | null; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    const video = ref.current;
    return () => video?.pause();
  }, []);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster ?? undefined}
      controls
      playsInline
      preload="metadata"
      aria-label={title}
      className="max-h-[78vh] w-full rounded-2xl bg-black ring-1 ring-white/10"
    />
  );
}

function OtherMedia({ apod }: { apod: Apod }) {
  return (
    <div className="grid aspect-video w-full place-items-center rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
      <div className="space-y-3">
        <PhotoIcon size={32} className="mx-auto text-slate-500" />
        <p className="text-sm text-slate-400">이 날의 APOD는 이미지·영상이 아닌 형식(인터랙티브 등)입니다.</p>
        {apod.pageUrl && (
          <a href={apod.pageUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
            NASA 원문에서 보기 <ExternalIcon size={14} />
          </a>
        )}
      </div>
    </div>
  );
}
