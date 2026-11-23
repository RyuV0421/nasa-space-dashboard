interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  description?: React.ReactNode;
  /** 오른쪽에 놓을 컨트롤 */
  children?: React.ReactNode;
  id?: string;
}

export function SectionHeader({ eyebrow, title, description, children, id }: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 space-y-1.5">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id} className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          {title}
        </h2>
        {description && <p className="max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
