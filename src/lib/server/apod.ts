import 'server-only';

import { cacheLife } from 'next/cache';

import {
  APOD_FIRST_DATE,
  APOD_FIRST_MONTH,
  addDays,
  isIsoDate,
  maxIso,
  minIso,
  monthBounds,
  monthOf,
  previousMonth,
  utcTodayIso,
} from '@/lib/dates';
import { isDirectVideoFile, youtubeThumbnail } from '@/lib/media';
import type { Apod, ApodGalleryResponse, ApodMediaType } from '@/lib/types';

import { decodeEntities, htmlToText, readTag } from './html';
import { fail, ok, requestNasaJson, requestText, toHttps, toText, type Result } from './nasa';

/**
 * APOD 데이터 서비스
 *
 * 1순위: 공식 APOD API (api.nasa.gov/planetary/apod)
 * 2순위: NASA Science 공식 APOD 피드 (science.nasa.gov/feed/apod-basic)
 *
 * 2026년 11월 현재 apod.nasa.gov 가 science.nasa.gov/apod 로 이전되면서 APOD API 가
 * 모든 날짜에 대해 같은 설명 + NASA 로고 이미지("NASA Science")를 돌려주는 장애가 있다.
 * 이런 응답을 감지하면 같은 NASA 의 공식 피드로 자동 대체한다. API 가 복구되면 자동으로 API 를 다시 쓴다.
 */

const FEED_URL = 'https://science.nasa.gov/feed/apod-basic/';
const FEED_NAME = 'NASA Science APOD 피드';
const MONTH_NAMES = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

type Freshness = 'recent' | 'archive';

// ───────────── 공통 정규화 ─────────────

function apodPageUrl(date: string): string {
  return `https://apod.nasa.gov/apod/ap${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}.html`;
}

function isPlaceholderImage(url: string | null): boolean {
  return !!url && /nasa-logo|news-thumbnail/i.test(url);
}

/** NASA 이미지 CDN(dynamicimage)은 w/h 파라미터로 크기를 줄일 수 있다 → 갤러리 썸네일 용량 절약 */
function resizeNasaImage(url: string | null, size: number): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'assets.science.nasa.gov' || !parsed.pathname.startsWith('/dynamicimage/')) return url;
    const width = Number(parsed.searchParams.get('w')) || Number.POSITIVE_INFINITY;
    const height = Number(parsed.searchParams.get('h')) || Number.POSITIVE_INFINITY;
    if (width <= size && height <= size) return parsed.toString();
    parsed.searchParams.set('w', String(size));
    parsed.searchParams.set('h', String(size));
    parsed.searchParams.set('fit', 'clip');
    return parsed.toString();
  } catch {
    return url;
  }
}

/** 링크 태그 사이 줄바꿈 때문에 생긴 "NGC 1232 , captured" / "NASA 's" 같은 공백 정리 */
function tidyText(text: string): string {
  return text
    .replace(/\s+([,.;:!?)\]])/g, '$1')
    .replace(/([(\[])\s+/g, '$1')
    .replace(/\s+(['’]s\b)/g, '$1')
    .trim();
}

function cleanExplanation(html: string): string {
  let text = htmlToText(html).replace(/^\s*Explanation:\s*/i, '');
  const cut = text.search(/Tomorrow['’]?s picture:/i);
  if (cut > 0) text = text.slice(0, cut);
  return tidyText(text);
}

// ───────────── 1) 공식 APOD API ─────────────

interface RawApodItem {
  date?: unknown;
  title?: unknown;
  explanation?: unknown;
  media_type?: unknown;
  url?: unknown;
  hdurl?: unknown;
  thumbnail_url?: unknown;
  copyright?: unknown;
}

function normalizeApiItem(raw: unknown): Apod | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as RawApodItem;
  const date = toText(item.date);
  const title = toText(item.title);
  if (!date || !isIsoDate(date) || !title) return null;

  const mediaType: ApodMediaType =
    item.media_type === 'image' ? 'image' : item.media_type === 'video' ? 'video' : 'other';
  const url = toHttps(toText(item.url));
  const hdUrl = toHttps(toText(item.hdurl));

  return {
    date,
    title,
    explanation: toText(item.explanation) ?? '',
    mediaType,
    url: mediaType === 'other' ? null : url,
    hdUrl: mediaType === 'image' ? (hdUrl ?? url) : null,
    thumbnailUrl:
      mediaType === 'video'
        ? (toHttps(toText(item.thumbnail_url)) ?? (url ? youtubeThumbnail(url) : null))
        : mediaType === 'image'
          ? url
          : null,
    credit: toText(item.copyright)?.replace(/\s+/g, ' ') ?? null,
    alt: null,
    pageUrl: apodPageUrl(date),
    source: 'apod-api',
  };
}

/** 장애 시 API 가 돌려주는 플레이스홀더 응답인지 판별 */
function looksDegraded(item: Apod): boolean {
  return (
    isPlaceholderImage(item.url) ||
    isPlaceholderImage(item.hdUrl) ||
    item.title.trim().toLowerCase() === 'nasa science' ||
    /^discover the cosmos!/i.test(item.explanation)
  );
}

async function loadFromApodApi(
  params: Record<string, string>,
  freshness: Freshness,
): Promise<Result<{ items: Apod[]; degraded: boolean }>> {
  'use cache';
  const res = await requestNasaJson('/planetary/apod', { ...params, thumbs: 'true' }, 20_000);
  if (!res.ok) {
    cacheLife('seconds');
    return res;
  }

  const rawList: unknown[] = Array.isArray(res.data) ? res.data : [res.data];
  const items = rawList.map(normalizeApiItem).filter((item): item is Apod => item !== null);
  const wrongDate = params.date !== undefined && items[0]?.date !== params.date;
  if (items.length === 0 || wrongDate || items.some(looksDegraded)) {
    cacheLife('minutes');
    return ok({ items: [], degraded: true });
  }

  if (freshness === 'recent') cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });
  else cacheLife('weeks');
  return ok({ items, degraded: false });
}

// 같은 서버 인스턴스에서 API 장애가 확인되면 10분 동안은 바로 피드를 사용한다 (불필요한 대기 방지)
let apiDegradedUntil = 0;

function apiLooksHealthy(now: number): boolean {
  return now >= apiDegradedUntil;
}

function markApiDegraded(now: number): void {
  apiDegradedUntil = now + 10 * 60_000;
}

// ───────────── 2) NASA Science APOD 피드 (RSS) ─────────────

function dateFromSlug(link: string): string | null {
  const match = /apod-(\d{4})-([a-z]+)-(\d{1,2})(?:[-/]|$)/i.exec(link);
  if (!match) return null;
  const monthIndex = MONTH_NAMES.indexOf(match[2].toLowerCase());
  if (monthIndex < 0) return null;
  const iso = `${match[1]}-${String(monthIndex + 1).padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  return isIsoDate(iso) ? iso : null;
}

function dateFromPublishedMeta(content: string): string | null {
  const match = /article:published_time"\s+content="(\d{4}-\d{2}-\d{2})/i.exec(content);
  return match && isIsoDate(match[1]) ? match[1] : null;
}

function dateFromPubDate(pubDate: string | null): string | null {
  const ms = pubDate ? Date.parse(pubDate) : Number.NaN;
  if (!Number.isFinite(ms)) return null;
  // APOD 날짜는 미국 동부 시간 기준
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ms);
  return isIsoDate(iso) ? iso : null;
}

/** 원본 APOD 페이지 HTML(content:encoded)에서 첫 번째 미디어를 찾는다 */
function extractMedia(content: string): { kind: 'video' | 'image'; url: string } | null {
  const bodyStart = content.search(/<body/i);
  const body = bodyStart >= 0 ? content.slice(bodyStart) : content;
  const candidates: { index: number; kind: 'video' | 'image'; url: string | null }[] = [];

  const iframe = /<iframe[^>]+src=["']([^"']+)["']/i.exec(body);
  if (iframe) candidates.push({ index: iframe.index, kind: 'video', url: iframe[1] });
  const video = /<video[\s\S]*?(?:<source[^>]+src=["']([^"']+)["']|<\/video>)/i.exec(body);
  if (video) candidates.push({ index: video.index, kind: 'video', url: video[1] ?? null });
  const image = /<img[^>]+src=["']([^"']+)["']/i.exec(body);
  if (image) candidates.push({ index: image.index, kind: 'image', url: image[1] });

  candidates.sort((a, b) => a.index - b.index);
  for (const candidate of candidates) {
    const url = toHttps(candidate.url ? decodeEntities(candidate.url) : null);
    if (url) return { kind: candidate.kind, url };
  }
  return null;
}

function parseFeedItem(xml: string): Apod | null {
  const title = decodeEntities(readTag(xml, 'title') ?? '').trim();
  const link = decodeEntities(readTag(xml, 'link') ?? readTag(xml, 'apod:url') ?? '');
  const content = readTag(xml, 'content:encoded') ?? '';
  const date = dateFromSlug(link) ?? dateFromPublishedMeta(content) ?? dateFromPubDate(readTag(xml, 'pubDate'));
  if (!date || !title) return null;

  const hdRaw = toHttps(decodeEntities(readTag(xml, 'apod:hdurl') ?? ''));
  const poster = isPlaceholderImage(hdRaw) ? null : hdRaw;
  const media = extractMedia(content);

  let mediaType: ApodMediaType = 'other';
  let url: string | null = null;
  let hdUrl: string | null = null;
  let thumbnailUrl: string | null = null;

  if (media?.kind === 'video') {
    mediaType = 'video';
    url = media.url;
    thumbnailUrl = (isDirectVideoFile(media.url) ? null : youtubeThumbnail(media.url)) ?? resizeNasaImage(poster, 640);
  } else if (poster) {
    mediaType = 'image';
    url = resizeNasaImage(poster, 1600);
    hdUrl = poster;
    thumbnailUrl = resizeNasaImage(poster, 640);
  } else if (media?.kind === 'image' && !isPlaceholderImage(media.url)) {
    mediaType = 'image';
    url = media.url;
    hdUrl = media.url;
    thumbnailUrl = media.url;
  }

  const creditHtml = readTag(xml, 'apod:copyright') ?? readTag(xml, 'apod:credit');
  const alt = decodeEntities(readTag(xml, 'apod:alt') ?? '').trim();

  return {
    date,
    title,
    explanation: cleanExplanation(readTag(xml, 'apod:explanation') ?? readTag(xml, 'description') ?? ''),
    mediaType,
    url,
    hdUrl,
    thumbnailUrl,
    credit: creditHtml ? tidyText(htmlToText(creditHtml)) || null : null,
    alt: alt || null,
    pageUrl: toHttps(link) ?? apodPageUrl(date),
    source: 'nasa-science-feed',
  };
}

function parseFeed(xml: string): Apod[] {
  const byDate = new Map<string, Apod>();
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const item = parseFeedItem(match[1]);
    if (item && !byDate.has(item.date)) byDate.set(item.date, item);
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** year/month 를 생략하면 최신 30개 */
async function loadFromFeed(year: number | null, month: number | null, freshness: Freshness): Promise<Result<Apod[]>> {
  'use cache';
  const url = year && month ? `${FEED_URL}?year=${year}&month=${month}` : FEED_URL;
  const res = await requestText(url, FEED_NAME, 25_000);
  if (!res.ok) {
    cacheLife('seconds');
    return res;
  }
  const items = parseFeed(res.data);
  if (items.length === 0) {
    cacheLife('minutes');
    return fail(502, 'UPSTREAM', `${FEED_NAME}를 해석하지 못했습니다.`);
  }
  // 최신 피드(파라미터 없음)는 매일 새 사진이 올라오므로 10분, 최근 달 피드는 30분, 지난 달은 1주
  if (!year) cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  else if (freshness === 'recent') cacheLife({ stale: 300, revalidate: 1_800, expire: 86_400 });
  else cacheLife('weeks');
  return ok(items);
}

// ───────────── 외부 공개 함수 ─────────────

/** date 가 null 이면 가장 최근 APOD */
export async function getApodByDate(date: string | null): Promise<Result<Apod>> {
  const now = Date.now();
  const freshness: Freshness = !date || date >= addDays(utcTodayIso(now), -45) ? 'recent' : 'archive';
  let apiError: Result<never> | null = null;

  if (apiLooksHealthy(now)) {
    const api = await loadFromApodApi(date ? { date } : {}, freshness);
    if (api.ok && !api.data.degraded && api.data.items[0]) return ok(api.data.items[0]);
    if (api.ok) {
      markApiDegraded(now);
    } else if (api.code === 'BAD_REQUEST') {
      return api; // 날짜 범위 오류 등은 그대로 전달
    } else {
      apiError = api;
      if (api.status >= 500) markApiDegraded(now);
    }
  }

  if (!date) {
    const latest = await loadFromFeed(null, null, 'recent');
    return latest.ok ? ok(latest.data[0]) : (apiError ?? latest);
  }

  const [year, month] = date.split('-').map(Number);
  const monthFeed = await loadFromFeed(year, month, freshness);
  const hit = monthFeed.ok ? monthFeed.data.find((item) => item.date === date) : undefined;
  if (hit) return ok(hit);

  // NASA 쪽 월별 피드는 CDN 캐시 때문에 새 글 반영이 늦을 수 있다 → 최근 날짜는 최신 피드에서도 찾는다
  const latest = await loadFromFeed(null, null, 'recent');
  const latestHit = latest.ok ? latest.data.find((item) => item.date === date) : undefined;
  if (latestHit) return ok(latestHit);
  if (!monthFeed.ok) return apiError ?? monthFeed;

  if (latest.ok && date > latest.data[0].date) {
    return fail(
      404,
      'NOT_PUBLISHED',
      `${date} 사진은 아직 게시되지 않았습니다. 가장 최근 사진은 ${latest.data[0].date} 입니다. (APOD는 미국 동부 시간 자정, 한국 시간 오후 1~2시경 업데이트)`,
    );
  }
  return fail(404, 'NOT_FOUND', `${date}에 게시된 APOD를 찾을 수 없습니다.`);
}

/** month(YYYY-MM)의 APOD 목록. month 가 null 이면 최신 사진이 있는 달 */
export async function getApodMonth(month: string | null): Promise<Result<ApodGalleryResponse>> {
  const latest = await getApodByDate(null);
  if (!latest.ok) return latest;

  const latestDate = latest.data.date;
  const latestMonth = monthOf(latestDate);
  const ym = month ?? latestMonth;
  if (ym > latestMonth || ym < APOD_FIRST_MONTH) {
    return fail(400, 'BAD_REQUEST', `조회할 수 있는 달은 ${APOD_FIRST_MONTH} ~ ${latestMonth} 입니다.`);
  }

  const { first, last } = monthBounds(ym);
  const freshness: Freshness = ym >= previousMonth(latestMonth) ? 'recent' : 'archive';
  const now = Date.now();
  let items: Apod[] | null = null;
  let apiError: Result<never> | null = null;

  if (apiLooksHealthy(now)) {
    const api = await loadFromApodApi(
      { start_date: maxIso(first, APOD_FIRST_DATE), end_date: minIso(last, latestDate) },
      freshness,
    );
    if (api.ok && !api.data.degraded) {
      items = api.data.items;
    } else if (api.ok) {
      markApiDegraded(now);
    } else {
      apiError = api;
      if (api.status >= 500) markApiDegraded(now);
    }
  }

  if (!items) {
    const [year, monthNumber] = ym.split('-').map(Number);
    const feed = await loadFromFeed(year, monthNumber, freshness);
    if (!feed.ok) return apiError ?? feed;
    items = feed.data;
    if (freshness === 'recent') {
      // 월별 피드에 아직 반영되지 않은 최신 사진을 최신 피드에서 보충
      const latestFeed = await loadFromFeed(null, null, 'recent');
      if (latestFeed.ok) items = [...items, ...latestFeed.data];
    }
  }

  const byDate = new Map<string, Apod>();
  for (const item of items) {
    if (item.date.startsWith(ym) && item.date <= latestDate && !byDate.has(item.date)) byDate.set(item.date, item);
  }

  return ok({
    month: ym,
    items: [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1)),
    previousMonth: ym > APOD_FIRST_MONTH ? previousMonth(ym) : null,
  });
}
