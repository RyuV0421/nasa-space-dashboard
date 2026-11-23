import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-28 text-center">
      <p className="eyebrow">404 · Lost in space</p>
      <h1 className="text-3xl font-bold text-white">페이지를 찾을 수 없습니다</h1>
      <p className="text-sm text-slate-400">주소가 바뀌었거나 블랙홀에 빨려 들어간 것 같아요.</p>
      <Link href="/" className="btn btn-primary">
        대시보드로 돌아가기
      </Link>
    </div>
  );
}
