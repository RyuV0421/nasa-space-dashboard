'use client';

import Link from 'next/link';
import { useState } from 'react';

import { ExternalIcon, InfoIcon, PhotoIcon, TranslateIcon } from '@/components/ui/icons';
import { formatDateKo } from '@/lib/dates';
import type { Apod } from '@/lib/types';

function creditText(credit: string): string {
  return /credit|copyright|©/i.test(credit) ? credit : `© ${credit}`;
}

function translateUrl(apod: Apod): string {
  const text = `${apod.title}\n\n${apod.explanation}`.slice(0, 4_500);
  return `https://translate.google.com/?sl=en&tl=ko&op=translate&text=${encodeURIComponent(text)}`;
}

interface ApodDetailsProps {
  apod: Apod;
  isLatest?: boolean;
  /** 갤러리에서는 "대시보드에서 보기", 대시보드에서는 "갤러리에서 보기" 링크 */
  crossLink?: 'dashboard' | 'gallery';
  headingLevel?: 'h2' | 'h3';
}

export function ApodDetails({ apod, isLatest, crossLink, headingLevel = 'h3' }: ApodDetailsProps) {
  const Heading = headingLevel;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge bg-sky-400/10 text-sky-200 ring-sky-400/30">{formatDateKo(apod.date)}</span>
        {isLatest && <span className="badge bg-fuchsia-400/10 text-fuchsia-200 ring-fuchsia-400/30">최신</span>}
        {apod.mediaType === 'video' && (
          <span className="badge bg-white/5 text-slate-300 ring-white/15">영상</span>
        )}
      </div>

      <Heading className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">{apod.title}</Heading>
      {apod.credit && <p className="text-sm leading-relaxed text-slate-400">{creditText(apod.credit)}</p>}

      <Explanation key={apod.date} text={apod.explanation} />

      <div className="flex flex-wrap gap-2 pt-1">
        {apod.hdUrl && (
          <a href={apod.hdUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            고화질 원본 <ExternalIcon size={14} />
          </a>
        )}
        <a href={translateUrl(apod)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
          <TranslateIcon size={15} /> 한국어 번역
        </a>
        {apod.pageUrl && (
          <a href={apod.pageUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
            NASA 원문 <ExternalIcon size={14} />
          </a>
        )}
        {crossLink === 'gallery' && (
          <Link href={`/gallery?d=${apod.date}`} className="btn btn-ghost">
            <PhotoIcon size={15} /> 갤러리에서 보기
          </Link>
        )}
        {crossLink === 'dashboard' && (
          <Link href={`/?date=${apod.date}#apod`} className="btn btn-ghost">
            대시보드에서 보기
          </Link>
        )}
      </div>

      {apod.source === 'nasa-science-feed' && (
        <p className="flex gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-slate-400">
          <InfoIcon size={16} className="mt-0.5 shrink-0 text-sky-300" />
          <span>
            공식 APOD API(api.nasa.gov)가 현재 올바른 데이터를 주지 않아, 같은 NASA의 공식 APOD 피드(science.nasa.gov)에서
            불러왔습니다. API가 복구되면 자동으로 API를 사용합니다.
          </span>
        </p>
      )}
    </div>
  );
}

/** 모바일에서는 6줄까지만 보여 주고 "더 보기"로 펼친다 */
function Explanation({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const long = text.length > 420;

  return (
    <div>
      <p
        lang="en"
        className={`text-[15px] leading-7 text-slate-300 ${long && !expanded ? 'line-clamp-6 lg:line-clamp-none' : ''}`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 text-sm font-medium text-sky-300 hover:text-sky-200 lg:hidden"
        >
          {expanded ? '접기' : '더 보기'}
        </button>
      )}
    </div>
  );
}
