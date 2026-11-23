import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AsteroidExplorer } from '@/components/neo/AsteroidExplorer';
import { Skeleton } from '@/components/ui/Skeleton';

export const metadata: Metadata = {
  title: '소행성 3D 추적',
  description:
    '이번 주 지구에 접근하는 근지구 소행성을 3D 지구 위에 표시하고, 최근접 시각의 천정 통과 지점과 관측하기 좋은 천문대·밤하늘 보호구역을 계산해 보여 줍니다.',
};

export default function AsteroidsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6 sm:pt-10">
      <Suspense fallback={<ExplorerFallback />}>
        <AsteroidExplorer />
      </Suspense>
    </div>
  );
}

function ExplorerFallback() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-3">
        <Skeleton className="h-3 w-44" />
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-[60vh] min-h-[420px] rounded-3xl lg:h-[700px]" />
        <Skeleton className="h-[480px] rounded-3xl" />
      </div>
    </div>
  );
}
