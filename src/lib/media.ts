/** 미디어 URL 판별 도우미 (서버·클라이언트 공용) */

const VIDEO_FILE = /\.(mp4|webm|mov|m4v|ogv|ogg)(\?|#|$)/i;

/** mp4 같은 동영상 "파일"이면 true (iframe 대신 <video> 로 재생) */
export function isDirectVideoFile(url: string): boolean {
  return VIDEO_FILE.test(url);
}

/** YouTube embed/watch 주소에서 썸네일 주소를 만든다 */
export function youtubeThumbnail(url: string): string | null {
  const match = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/i.exec(url);
  return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
}
