import Link from "next/link";
import { BrandMark } from "./BrandMark";
import { CalendarDays, MapPin, ShieldCheck } from "lucide-react";

export function AuthShell({
  children,
  title,
  subtitle,
  eyebrow,
  footer,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  eyebrow: string;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-base lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-white/[0.07] bg-[#0A0F1C] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <svg
            className="absolute -right-20 top-10 h-[520px] w-[520px] opacity-[0.09]"
            viewBox="0 0 400 400"
            fill="none"
          >
            <circle cx="200" cy="200" r="80" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="200" cy="200" r="135" stroke="#FFFFFF" strokeWidth="1" />
            <circle cx="200" cy="200" r="190" stroke="#FFFFFF" strokeWidth="0.7" />
          </svg>
        </div>
        <div className="relative animate-fade-up">
          <BrandMark tone="light" />
        </div>
        <div className="relative max-w-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-brand">
            {eyebrow}
          </p>
          <h1 className="mt-4 text-[54px] font-extrabold leading-[0.94] tracking-[-0.045em]">
            KWSMUN
            <span className="ml-3 text-cyan-brand">7.0</span>
          </h1>
          <p className="mt-5 max-w-sm text-[15px] leading-7 text-white/55">
            The official local event system for gate passes, attendance, meal
            vouchers and hostel operations.
          </p>
          <div className="mt-8 space-y-3 text-[12.5px] text-white/55">
            <span className="flex items-center gap-2.5">
              <CalendarDays className="h-4 w-4 text-cyan-brand" />
              December 18–20, 2026
            </span>
            <span className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-cyan-brand" />
              Kathmandu World School, Nepal
            </span>
            <span className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-cyan-brand" />
              Self-hosted on the campus network
            </span>
          </div>
        </div>
        <p className="relative text-[11px] text-white/25">
          © 2026 KWSMUN 7.0 Secretariat
        </p>
      </aside>

      <div className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 lg:hidden">
          <BrandMark />
          <Link
            href="/"
            className="text-[12px] font-semibold text-muted transition hover:text-primary"
          >
            Back to site
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-[400px] animate-fade-up">
            <p className="eyebrow">{eyebrow}</p>
            <h2 className="mt-2 text-[30px] font-bold tracking-[-0.03em] text-primary sm:text-[34px]">
              {title}
            </h2>
            <p className="mt-2 text-[13.5px] leading-6 text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer && <div className="mt-7">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
