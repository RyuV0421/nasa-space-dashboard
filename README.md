# 🌌 우주 대시보드 (NASA Open API)

NASA 공개 데이터를 누구나 쉽게 볼 수 있게 만든 웹 서비스입니다. 오늘의 천문 사진을 보고, 이번 주 지구 가까이 지나가는 소행성이 어디에 있는지 3D 지구 위에서 확인할 수 있습니다.

**🔗 배포 주소: https://nasa-space-dashboard-nu.vercel.app/**

> Data Literacy Foundations · 2026 가을학기 · Assignment 4 (PRD & AI-Assisted Web Service)

## 프로젝트 개요

- **해결하는 문제**: NASA 데이터는 무료로 공개되어 있지만 JSON 형태라 일반인이 읽기 어렵습니다. 소행성 정보도 숫자 표로만 제공되어 "어디서, 언제 볼 수 있는지" 알기 어렵습니다.
- **해결 방법**: 원본 데이터를 사진, 표, 3D 지구로 바꾸고, 소행성의 관측 지역과 관측 시각까지 계산해 보여 줍니다.
- **대상 사용자**: 천문에 관심 있는 학생과 일반인, 아마추어 천체 관측자, 수업·발표 자료를 찾는 교사와 학생

## 페이지 구성

| 페이지 | 주소 | 내용 |
| --- | --- | --- |
| 대시보드 | [`/`](https://nasa-space-dashboard-nu.vercel.app/) | 오늘의 천문 사진(APOD)과 날짜 선택, 오늘의 근지구 소행성 표, 7일 접근 현황 |
| 소행성 3D 추적 | [`/asteroids`](https://nasa-space-dashboard-nu.vercel.app/asteroids) | 3D 지구 위 소행성 위치와 궤적, 천정 통과 지점, 관측 가능 지역, 관측 명소 추천 |
| 천문 사진 갤러리 | [`/gallery`](https://nasa-space-dashboard-nu.vercel.app/gallery) | 달별 APOD 갤러리(무한 스크롤), 사진/영상 필터, 검색, 크게 보기 모달 |

모든 페이지는 상단 내비게이션으로 이동할 수 있습니다. 모바일에서는 메뉴 이름이 "홈 · 소행성 · 갤러리"로 짧아집니다.

## 주요 기능

- **오늘의 천문 사진 (APOD)**
  - 제목, 날짜, 설명, 고화질 이미지를 보여 줍니다. 영상은 YouTube/Vimeo iframe이나 `<video>`(mp4)로 재생합니다.
  - 날짜 선택기, 이전/다음, 랜덤 버튼이 있습니다. 날짜가 URL(`/?date=YYYY-MM-DD`)에 남아 링크로 공유할 수 있습니다.
- **오늘의 근지구 소행성 (NeoWs)**
  - 이름, 최대 추정 지름(m), 지구 최단 거리(km), 상대 속도(km/h), 위험 소행성 배지를 보여 줍니다.
  - 열 제목을 눌러 정렬할 수 있고, 모바일에서는 카드 형태로 바뀝니다.
- **소행성 3D 추적**: NeoWs 궤도 요소로 케플러 궤도를 직접 계산해, 7일 안에 접근하는 소행성을 3D 지구 주변에 표시합니다.
  - 실제 태양 방향에 맞춘 낮/밤 지구 (밤 면에는 NASA Black Marble 도시 불빛)
  - 시간 슬라이더와 재생(1시간/초 ~ 1일/초): 지구 자전, 소행성 이동, 낮밤 변화
  - 최근접 시각에 소행성이 바로 머리 위에 보이는 **천정 통과 지점**과 **충돌 위험 평가**(최단 거리, MOID, JPL Sentry 감시 여부)
  - 지금 관측할 수 있는 지역(밤이면서 소행성 고도 20° 이상)을 초록 점으로 표시
  - 천문대, 소행성 탐사 관측소, 밤하늘 보호구역 29곳의 **최적 관측 시각, 최대 고도·방향, 관측 가능 시간** 계산
- **천문 사진 갤러리**: 시작 달 선택, 달 단위 무한 스크롤, 사진/영상 필터와 검색, 크게 보기 모달(←/→ 키로 이동, ESC로 닫기)
- **사용성**: 어두운 우주 테마, 스켈레톤 로딩, API 오류 시 안내 문구와 다시 시도 버튼, 반응형 레이아웃(모바일 가로 스크롤 없음)

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16 (App Router), React 19 |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS v4 |
| 3D | react-globe.gl, three.js |
| 데이터 요청 | SWR |
| 외부 API | NASA APOD, NeoWs (Feed, Lookup) |
| 배포 | Vercel |

별도 백엔드 서버나 데이터베이스 없이, Next.js Route Handler가 NASA API 호출을 대신합니다.

## 로컬에서 실행하기

Node.js 20.9 이상이 필요합니다.

```bash
# 1) 저장소 받기
git clone https://github.com/RyuV0421/nasa-space-dashboard.git
cd nasa-space-dashboard

# 2) 의존성 설치
npm install

# 3) 환경변수 파일 만들기
cp .env.local.example .env.local      # Windows PowerShell: Copy-Item .env.local.example .env.local
#    .env.local 을 열어 NASA_API_KEY=발급받은키 로 수정 (https://api.nasa.gov 에서 무료 발급)

# 4) 개발 서버 실행
npm run dev        # http://localhost:3000
```

API 키가 없으면 `DEMO_KEY`(IP당 시간당 30회)로 동작하지만 금방 한도에 걸립니다.

배포 전에는 Vercel과 같은 방식으로 빌드해 확인할 수 있습니다.

```bash
npm run lint
npm run build && npm run start
```

## 배포 (Vercel)

현재 배포 주소: **https://nasa-space-dashboard-nu.vercel.app/**

직접 배포하려면 다음 순서를 따릅니다.

1. GitHub에 저장소를 올립니다. `.env.local`은 `.gitignore`에 있어 올라가지 않습니다.
2. [vercel.com/new](https://vercel.com/new)에서 저장소를 Import합니다. Framework는 Next.js로 자동 인식되며, 빌드 설정은 기본값 그대로 둡니다.
3. **Settings → Environment Variables**에 키를 추가합니다.

   | Key | Value | Environments |
   | --- | --- | --- |
   | `NASA_API_KEY` | api.nasa.gov에서 발급받은 키 | Production, Preview, Development |

4. Deploy합니다. 배포 후에 환경변수를 추가하거나 바꿨다면 **Redeploy**해야 적용됩니다.

`main` 브랜치에 푸시하면 Vercel이 자동으로 다시 배포합니다.

## API 키 보안

```
브라우저 ──▶ /api/nasa/... (우리 서버, Route Handler) ──▶ api.nasa.gov (키는 여기서만 붙음)
```

- 키는 서버 환경변수 `NASA_API_KEY`로만 읽습니다. `NEXT_PUBLIC_`을 붙이지 않아 브라우저 번들에 포함되지 않습니다.
- 서버 코드(`src/lib/server/*`)는 `import 'server-only'`로 보호합니다. 클라이언트 컴포넌트에서 import하면 빌드가 실패합니다.
- **NeoWs 원본 응답의 `links` 필드에는 `api_key`가 그대로 들어 있습니다.** 그래서 원본 JSON을 그대로 넘기지 않고 필요한 필드만 골라 새 객체로 응답합니다. 마지막 안전장치로 응답 본문에서 키 문자열을 한 번 더 지웁니다.
- API 라우트는 정해진 파라미터(날짜 형식, 7일 이하 범위 등)만 받습니다. 임의의 NASA 경로를 대신 호출하는 "열린 프록시"가 아닙니다.
- 응답에 `Cache-Control: s-maxage`를 붙여 Vercel CDN이 캐시합니다. 같은 요청이 반복돼도 NASA를 다시 호출하지 않아 호출 한도를 아낍니다.

| API 라우트 | 설명 | NASA 원본 |
| --- | --- | --- |
| `GET /api/nasa/apod?date=YYYY-MM-DD` | 천문 사진 1건 (date 생략 시 최신) | APOD |
| `GET /api/nasa/apod/gallery?month=YYYY-MM` | 한 달치 천문 사진 | APOD (start_date/end_date) |
| `GET /api/nasa/neo/feed?start=YYYY-MM-DD&days=1~7` | 기간 내 근지구 소행성 | NeoWs Feed |
| `GET /api/nasa/neo/orbits?start=YYYY-MM-DD&days=1~7` | 같은 기간 소행성들의 궤도 요소 | NeoWs Lookup |

### APOD API 장애 대응

2026년 11월 `apod.nasa.gov`가 `science.nasa.gov/apod`로 이전되면서, 공식 APOD API(`api.nasa.gov/planetary/apod`)가 **날짜와 상관없이 같은 설명과 NASA 로고 이미지("NASA Science")를 돌려주는 장애**가 생겼습니다.

이 프로젝트는 공식 API를 먼저 호출하고, 이런 비정상 응답을 감지하면 NASA 공식 피드(`science.nasa.gov/feed/apod-basic/`)로 자동 대체합니다. 피드를 쓴 경우 화면에 안내 문구가 표시되고, API가 복구되면 다시 API를 사용합니다.

## 폴더 구조

```
nasa-space-dashboard/
├─ .env.local.example        # 환경변수 예시 (실제 키는 .env.local 에, 커밋 금지)
├─ next.config.ts            # Cache Components, 이미지 도메인 허용, 보안 헤더
├─ public/textures/          # 지구 텍스처 (NASA Blue Marble / Black Marble)
└─ src/
   ├─ app/
   │  ├─ layout.tsx, globals.css, page.tsx, error.tsx, not-found.tsx, icon.svg
   │  ├─ asteroids/page.tsx  # 소행성 3D 추적
   │  ├─ gallery/page.tsx    # 천문 사진 갤러리
   │  └─ api/nasa/           # 서버 전용 API 라우트 (여기서만 NASA 호출)
   ├─ components/
   │  ├─ apod/               # APOD 뷰어·미디어·상세·갤러리·모달
   │  ├─ neo/                # 소행성 표, 3D 탐색기, 시간 막대, 상세, 관측 명소 표
   │  │  └─ globe/           # react-globe.gl 3D 지구 (브라우저 전용)
   │  ├─ layout/             # 헤더·내비게이션·푸터
   │  └─ ui/                 # 아이콘·스켈레톤·에러·배지·날짜 선택기
   ├─ data/observation-spots.ts  # 관측 명소 29곳
   └─ lib/
      ├─ astro.ts            # 케플러 궤도·태양·달·항성시·지평 좌표 계산
      ├─ observation.ts      # 3D 위치, 관측 가능 시간대, 관측 가능 지역, 밝기
      ├─ client/             # SWR 설정, fetch, 브라우저 전용 훅
      └─ server/             # NASA 호출, 오류 처리, APOD/NeoWs 정규화 (server-only)
```

## 계산 방법과 정확도 (소행성 3D)

- NeoWs가 주는 접촉 궤도 요소(이심률, 장반경, 경사각, 승교점 경도, 근일점 인수, 평균 근점이각)로 케플러 방정식을 풀어 소행성의 태양 중심 위치를 구합니다.
- 지구 위치(JPL 근사 궤도 요소 + 달 보정), 세차, 항성시(GMST), 빛의 이동 시간을 반영해 하늘 방향과 지표 위 천정 지점을 계산합니다.
- JPL Horizons와 대조한 결과, 궤도가 잘 결정된 소행성은 하늘 위치 오차가 약 0.003~0.08°, 관측 기간이 5일뿐인 소행성은 약 0.5°였습니다. 태양 위치는 0.01°, 달 위치는 0.2° 이내였습니다.
- 행성 섭동을 무시한 근사치이므로, 실제 관측 계획에는 [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)를 사용하세요.
- 3D 화면의 높이는 거리의 로그 눈금입니다.

## AI 활용

이 프로젝트는 AI 코딩 도구(Claude Code)의 도움을 받아 개발했습니다. 사용한 프롬프트, 직접 수정한 부분, 발견한 버그와 해결 과정은 함께 제출한 PRD·AI 개발 보고서(PDF)에 정리했습니다.

## 데이터·이미지 출처

- [NASA Open APIs](https://api.nasa.gov/) — APOD, NeoWs (Asteroids - NeoWs)
- [NASA Science APOD](https://science.nasa.gov/apod/) — APOD 공식 피드
- 지구 텍스처 — NASA Visible Earth (Blue Marble, Black Marble), [three-globe](https://github.com/vasturiano/three-globe) 예제 이미지
- APOD 사진·영상의 저작권은 각 사진에 표기된 제작자에게 있습니다.

이 프로젝트는 NASA Open API를 활용한 개인 프로젝트이며 NASA와 관련이 없습니다.
