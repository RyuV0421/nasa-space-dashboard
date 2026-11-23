import Link from 'next/link';
import { Suspense } from 'react';

import { ApodSectionFallback, ApodViewer } from '@/components/apod/ApodViewer';
import { NeoSectionFallback, NeoToday } from '@/components/neo/NeoToday';
import { GlobeIcon, PhotoIcon, TelescopeIcon } from '@/components/ui/icons';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 pb-6 pt-8 sm:px-6 sm:pt-12">
      <Hero />
      <Suspense fallback={<ApodSectionFallback />}>
        <ApodViewer />
      </Suspense>
      <Suspense fallback={<NeoSectionFallback />}>
        <NeoToday />
      </Suspense>
      <ExploreCards />
    </div>
  );
}

function Hero() {
  return (
    <section className="space-y-5 py-2">
      <p className="eyebrow">NASA Open API Dashboard</p>
      <h1 className="max-w-3xl bg-gradient-to-r from-white via-sky-100 to-indigo-300 bg-clip-text text-4xl font-bold leading-tight tracking-tight text-transparent sm:text-5xl">
        오늘, 우주에서는 무슨 일이?
      </h1>
      <p className="max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
        NASA가 매일 고르는 천문 사진과, 지구 곁을 스쳐 가는 소행성을 한곳에서 확인하세요. 모든 데이터는 NASA 공식 API에서
        실시간으로 가져옵니다.
      </p>
      <nav aria-label="바로가기" className="flex flex-wrap gap-2">
        <a href="#apod" className="chip">
          <PhotoIcon size={15} /> 오늘의 천문 사진
        </a>
        <a href="#neo" className="chip">
          <TelescopeIcon size={15} /> 근지구 소행성
        </a>
        <Link href="/asteroids" className="chip">
          <GlobeIcon size={15} /> 소행성 3D 추적
        </Link>
        <Link href="/gallery" className="chip">
          <PhotoIcon size={15} /> 갤러리
        </Link>
      </nav>
    </section>
  );
}

function ExploreCards() {
  return (
    <section aria-label="더 둘러보기" className="grid gap-4 md:grid-cols-2">
      <Link
        href="/asteroids"
        className="group panel relative overflow-hidden transition hover:border-sky-300/30"
      >
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-16 size-56 rounded-full bg-gradient-to-br from-sky-500/30 to-indigo-600/10 blur-2xl transition group-hover:scale-110"
        />
        <GlobeIcon size={28} className="text-sky-300" />
        <h2 className="mt-4 text-xl font-bold text-white">소행성 3D 추적 · 관측 명소</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          이번 주 지구에 접근하는 소행성을 3D 지구 위에 띄우고, 최근접 시각에 바로 머리 위에 보이는 지점과 실제로 관측하기
          좋은 천문대·밤하늘 보호구역을 찾아 보여 줍니다.
        </p>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-sky-300">
          3D 지구 열기 <span aria-hidden="true">→</span>
        </span>
      </Link>
      <Link
        href="/gallery"
        className="group panel relative overflow-hidden transition hover:border-fuchsia-300/30"
      >
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-16 size-56 rounded-full bg-gradient-to-br from-fuchsia-500/25 to-violet-600/10 blur-2xl transition group-hover:scale-110"
        />
        <PhotoIcon size={28} className="text-fuchsia-300" />
        <h2 className="mt-4 text-xl font-bold text-white">천문 사진 갤러리</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          매일 업데이트되는 APOD를 달별로 모아 봅니다. 사진을 누르면 크게 보고, 설명과 고화질 원본도 확인할 수 있어요.
        </p>
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-fuchsia-300">
          갤러리 열기 <span aria-hidden="true">→</span>
        </span>
      </Link>
    </section>
  );
}
