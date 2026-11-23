const SOURCES = [
  { href: 'https://api.nasa.gov/', label: 'NASA Open APIs' },
  { href: 'https://science.nasa.gov/apod/', label: 'APOD (NASA Science)' },
  { href: 'https://cneos.jpl.nasa.gov/', label: 'CNEOS · JPL' },
  { href: 'https://visibleearth.nasa.gov/collection/1484/blue-marble', label: 'Blue Marble · Black Marble' },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-white/5 bg-space-950/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs leading-relaxed text-slate-500 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <p>
            데이터: NASA APOD · NASA NeoWs(근지구 천체 웹 서비스). 사진과 영상의 저작권은 각 사진에 표기된 제작자에게
            있습니다.
          </p>
          <p>
            이 사이트는 NASA Open API를 활용한 개인 프로젝트이며 NASA와 관련이 없습니다. 소행성 위치·관측 시각은 궤도
            요소로 계산한 근사치이므로 실제 관측 계획에는 JPL Horizons 같은 정밀 천체력을 사용하세요.
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {SOURCES.map((source) => (
            <li key={source.href}>
              <a href={source.href} target="_blank" rel="noopener noreferrer" className="hover:text-slate-300">
                {source.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
