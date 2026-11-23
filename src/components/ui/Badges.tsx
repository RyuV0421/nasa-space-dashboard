/** 소행성 위험 여부 등 상태 배지 */

export function HazardBadge({ hazardous }: { hazardous: boolean }) {
  return hazardous ? (
    <span
      className="badge bg-rose-500/15 text-rose-200 ring-rose-400/40"
      title="잠재적 위험 소행성(PHA): 지구 궤도와 0.05 AU 이내로 교차하고 지름이 약 140 m 이상인 천체"
    >
      <span className="size-1.5 rounded-full bg-rose-400" aria-hidden="true" />
      위험 소행성
    </span>
  ) : (
    <span className="badge bg-emerald-500/10 text-emerald-200 ring-emerald-400/30">
      <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
      안전
    </span>
  );
}

export function SentryBadge() {
  return (
    <span
      className="badge bg-amber-500/15 text-amber-200 ring-amber-400/40"
      title="JPL Sentry 시스템이 앞으로 100년 이내 충돌 가능성을 감시 중인 천체"
    >
      Sentry 감시
    </span>
  );
}

export function SourceBadge({ children }: { children: React.ReactNode }) {
  return <span className="badge bg-white/5 text-slate-300 ring-white/15">{children}</span>;
}
