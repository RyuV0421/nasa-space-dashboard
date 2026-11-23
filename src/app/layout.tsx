import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Noto_Sans_KR } from 'next/font/google';

import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { Providers } from '@/components/Providers';

import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
// 한글 글리프는 unicode-range 조각으로 필요한 부분만 내려받는다
const notoSansKr = Noto_Sans_KR({ variable: '--font-noto-kr', subsets: ['latin'], display: 'swap', preload: false });

export const metadata: Metadata = {
  title: {
    default: '우주 대시보드 · NASA Open API',
    template: '%s · 우주 대시보드',
  },
  description:
    'NASA APOD와 NeoWs API로 만든 우주 대시보드. 오늘의 천문 사진, 근지구 소행성 3D 추적, 관측 명소 안내, 천문 사진 갤러리.',
  applicationName: '우주 대시보드',
  openGraph: {
    title: '우주 대시보드 · NASA Open API',
    description: '오늘의 천문 사진과 지구에 다가오는 소행성을 한눈에.',
    type: 'website',
    locale: 'ko_KR',
  },
};

export const viewport: Viewport = {
  themeColor: '#03050d',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} ${notoSansKr.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <div aria-hidden="true" className="starfield" />
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-sky-400 px-4 py-2 font-semibold text-slate-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          본문으로 건너뛰기
        </a>
        <Providers>
          <div className="relative z-10 flex min-h-screen flex-col">
            <SiteHeader />
            <main id="main" className="flex-1">
              {children}
            </main>
            <SiteFooter />
          </div>
        </Providers>
      </body>
    </html>
  );
}
