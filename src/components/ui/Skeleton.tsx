/** 데이터 로딩 중에 보여 주는 회색 펄스 블록 */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton rounded-lg ${className}`} />;
}

/** 스크린리더용 로딩 안내 */
export function LoadingLabel({ children = '불러오는 중…' }: { children?: React.ReactNode }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  );
}
