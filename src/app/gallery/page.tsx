import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ApodGallery, GalleryGridSkeleton } from '@/components/apod/ApodGallery';
import { Skeleton } from '@/components/ui/Skeleton';

export const metadata: Metadata = {
  title: '천문 사진 갤러리',
  description: 'NASA의 오늘의 천문 사진(APOD)을 달별로 모아 보는 갤러리. 사진을 누르면 크게 보고 설명과 고화질 원본을 볼 수 있습니다.',
};

export default function GalleryPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6 sm:pt-10">
      <Suspense fallback={<GalleryFallback />}>
        <ApodGallery />
      </Suspense>
    </div>
  );
}

function GalleryFallback() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="space-y-3">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <GalleryGridSkeleton />
    </div>
  );
}
