import Link from 'next/link';
import { Suspense } from 'react';

import { LogoIcon } from '@/components/ui/icons';

import { NavLinks, NavLinksFallback } from './NavLinks';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-space-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="우주 대시보드 홈">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400/30 via-indigo-500/30 to-fuchsia-500/30 text-sky-200 ring-1 ring-white/15 transition group-hover:ring-sky-300/40">
            <LogoIcon size={20} />
          </span>
          <span className="hidden flex-col leading-tight md:flex">
            <span className="text-[15px] font-bold tracking-tight text-white">우주 대시보드</span>
            <span className="text-[10px] font-medium tracking-[0.2em] text-slate-500">SPACE DASHBOARD</span>
          </span>
        </Link>
        <nav aria-label="주요 메뉴" className="-mr-1 overflow-x-auto">
          <Suspense fallback={<NavLinksFallback />}>
            <NavLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
