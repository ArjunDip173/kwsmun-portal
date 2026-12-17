import Link from "next/link";

export function BrandMark({
  tone = "dark",
  compact = false,
}: {
  tone?: "dark" | "light";
  compact?: boolean;
}) {
  const primary = tone === "light" ? "text-white" : "text-primary";
  const secondary = tone === "light" ? "text-white/60" : "text-muted";
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-navy-950 ring-1 ring-white/10">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M7 4v16M7 12l9-8M7 12l9 8"
            stroke="#5CE1E6"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-cyan-brand" />
      </span>
      <span className="flex flex-col leading-none">
        <span className={`text-[15px] font-bold tracking-tight ${primary}`}>
          KWSMUN <span className="text-cyan-brand">7.0</span>
        </span>
        {!compact && (
          <span
            className={`mt-1 text-[8.5px] font-semibold uppercase tracking-[0.18em] ${secondary}`}
          >
            Model United Nations
          </span>
        )}
      </span>
    </span>
  );
}

export function BrandLink({
  tone = "dark",
  href = "/",
  compact = false,
}: {
  tone?: "dark" | "light";
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} aria-label="KWSMUN 7.0 home" className="inline-flex">
      <BrandMark tone={tone} compact={compact} />
    </Link>
  );
}
