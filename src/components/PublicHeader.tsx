"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, LogIn } from "lucide-react";
import { BrandLink } from "./BrandMark";

const links = [
  { href: "/", label: "Home" },
  { href: "/schedule", label: "Schedule" },
  { href: "/resources", label: "Resources" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function PublicHeader() {
  const pathname = usePathname();

  return (
    <header className="glass-nav animate-slide-down border-b border-white/[0.07]">
      <div className="mx-auto flex h-[62px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <BrandLink />
        <nav className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] p-1 shadow-sm md:flex">
          {links.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-300 ${
                  active
                    ? "bg-white/[0.09] text-primary shadow-sm"
                    : "text-muted hover:bg-white/[0.05] hover:text-primary"
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-4 -bottom-px h-px bg-cyan-brand/80" />
                )}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/portal/login"
            className="btn-secondary btn-sm hidden sm:inline-flex"
          >
            <LogIn className="h-3.5 w-3.5" />
            Delegate Portal
          </Link>
          <Link href="/login" className="btn-accent btn-sm">
            Admin
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
      <div className="flex items-center justify-between gap-0.5 overflow-x-auto border-t border-white/[0.06] px-3 py-2 no-scrollbar md:hidden">
        {links.map((link) => {
          const active = isActive(pathname, link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] font-semibold transition ${
                active
                  ? "bg-white/[0.1] text-primary"
                  : "text-muted hover:bg-white/[0.05] hover:text-primary"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
        <Link
          href="/portal/login"
          className="whitespace-nowrap rounded-full bg-cyan-brand px-2.5 py-1.5 text-[12px] font-semibold text-[#04121A]"
        >
          Delegate Portal
        </Link>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-white/[0.07] bg-white/[0.015]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-3">
          <BrandLink />
          <p className="text-[13px] leading-6 text-muted">
            Kathmandu World School Model United Nations 7.0. Three days of
            diplomacy, debate and community — December 18–20, 2026.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          <div>
            <p className="eyebrow mb-3">Conference</p>
            <ul className="space-y-2 text-[13px] text-secondary">
              <li>
                <Link href="/schedule" className="transition hover:text-primary">
                  Schedule
                </Link>
              </li>
              <li>
                <Link href="/resources" className="transition hover:text-primary">
                  Resources
                </Link>
              </li>
              <li>
                <Link
                  href="/portal/login"
                  className="transition hover:text-primary"
                >
                  Delegate Portal
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-3">Venue</p>
            <ul className="space-y-2 text-[13px] text-secondary">
              <li>Kathmandu World School</li>
              <li>Kathmandu, Nepal</li>
              <li>Dec 18–20, 2026</li>
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-3">Contact</p>
            <ul className="space-y-2 text-[13px] text-secondary">
              <li>
                <a
                  href="mailto:mun@kws.edu.np"
                  className="transition hover:text-primary"
                >
                  mun@kws.edu.np
                </a>
              </li>
              <li>
                <Link href="/login" className="transition hover:text-primary">
                  Secretariat login
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-white/[0.06] px-4 py-4 text-center text-[11.5px] text-subtle sm:px-6">
        © 2026 KWSMUN 7.0 Secretariat · Self-hosted on the campus network
      </div>
    </footer>
  );
}
