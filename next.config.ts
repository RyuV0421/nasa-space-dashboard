import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,

  images: {
    // 이 프로젝트는 NASA 이미지를 일반 <img> 태그로 표시한다.
    // → Vercel 이미지 최적화 사용량 한도나 "hostname is not configured" 오류로 배포 후 이미지가 깨지는 일이 없다.
    // 나중에 next/image 로 바꿀 때를 대비해 사용하는 이미지 도메인을 미리 허용해 둔다.
    remotePatterns: [
      { protocol: 'https', hostname: 'apod.nasa.gov' },
      { protocol: 'https', hostname: 'science.nasa.gov' },
      { protocol: 'https', hostname: 'assets.science.nasa.gov' },
      { protocol: 'https', hostname: 'img.youtube.com' },
      { protocol: 'https', hostname: 'i.vimeocdn.com' },
    ],
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // YouTube 임베드는 Referer(origin)가 있어야 재생되므로 no-referrer 를 쓰지 않는다
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },

  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
