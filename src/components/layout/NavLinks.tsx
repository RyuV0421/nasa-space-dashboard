'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { GlobeIcon, PhotoIcon, TelescopeIcon } from '@/components/ui/icons';

const NAV_ITEMS = [
  { href: '/', label: '대시보드', short: '홈', Icon: TelescopeIcon },
  { href: '/asteroids', label: '소행성 3D 추적', short: '소행성', Icon: GlobeIcon },
  { href: '/gallery', label: '천문 사진 갤러리', short: '갤러리', Icon: PhotoIcon },
] as const;

function NavList({ activeHref }: { activeHref: string | null }) {
  return (
    <ul className="flex items-center gap-1">
      {NAV_ITEMS.map(({ href, label, short, Icon }) => {
        const active = activeHref === href;
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-white/10 text-white shadow-inner shadow-white/5 ring-1 ring-white/15'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
              }`}
            >
              <Icon size={16} />
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** 현재 경로를 강조하는 내비게이션 */
export function NavLinks() {
  const pathname = usePathname();
  const activeHref = NAV_ITEMS.find((item) => item.href === pathname)?.href ?? null;
  return <NavList activeHref={activeHref} />;
}

/** Suspense fallback 용 (강조 없음) */
export function NavLinksFallback() {
  return <NavList activeHref={null} />;
}
