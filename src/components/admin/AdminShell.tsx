"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BedDouble,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  DatabaseBackup,
  FileText,
  LayoutDashboard,
  Mail,
  Megaphone,
  Menu,
  QrCode,
  ScanLine,
  Settings,
  ShieldCheck,
  Undo2,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SignOutButton } from "@/components/SignOutButton";
import { ROLE_LABELS, type AdminRole, type ScannerType } from "@/lib/constants";
import { initialsOf } from "@/lib/format";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  exact?: boolean;
};

type NavGroup = { label: string; items: NavItem[] };

const allScanners: NavItem[] = [
  { href: "/admin/scanner/gate", label: "Gate scanner", icon: QrCode },
  { href: "/admin/scanner/meals", label: "Meal scanner", icon: UtensilsCrossed },
  { href: "/admin/scanner/hostel", label: "Hostel scanner", icon: BedDouble },
];

function scannerNavFor(scannerType: ScannerType | null): NavGroup[] {
  const home =
    scannerType === "CATERING"
      ? "/admin/scanner/meals"
      : scannerType === "HOSTEL"
        ? "/admin/scanner/hostel"
        : "/admin/scanner/gate";
  return [
    {
      label: "Scanner mode",
      items: allScanners.filter((item) => item.href === home),
    },
    {
      label: "Help",
      items: [{ href: "/admin/guide", label: "Staff guide", icon: BookOpen }],
    },
  ];
}

function navFor(role: AdminRole, scannerType: ScannerType | null): NavGroup[] {
  if (role === "SCANNER_ADMIN") return scannerNavFor(scannerType);
  const groups: NavGroup[] = [
    {
      label: "Conference",
      items: [
        { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
        { href: "/admin/desk", label: "Check-in desk", icon: ClipboardCheck },
        { href: "/admin/delegates", label: "People", icon: Users },
        { href: "/admin/schedule", label: "Schedule", icon: CalendarDays },
        { href: "/admin/committees", label: "Committees", icon: ShieldCheck },
        { href: "/admin/trash", label: "Recently deleted", icon: Undo2 },
      ],
    },
    {
      label: "Operations",
      items: [
        { href: "/admin/attendance", label: "Attendance & quorum", icon: ClipboardCheck },
        { href: "/roster", label: "Print roster", icon: FileText },
        { href: "/admin/meals", label: "Meal service", icon: UtensilsCrossed },
        { href: "/admin/hostel", label: "Hostel & curfew", icon: BedDouble },
        { href: "/admin/scanner/gate", label: "Scanner mode", icon: ScanLine },
      ],
    },
    {
      label: "Communication",
      items: [
        { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
        { href: "/admin/emails", label: "Email dispatch", icon: Mail },
        { href: "/admin/resources", label: "Resources", icon: FileText },
      ],
    },
    {
      label: "System",
      items: [
        ...(role === "MASTER_ADMIN"
          ? [
              { href: "/admin/backups", label: "Data & backups", icon: DatabaseBackup },
              { href: "/admin/settings", label: "Settings & admins", icon: Settings },
              { href: "/admin/audit", label: "Audit log", icon: ShieldCheck },
            ]
          : []),
        { href: "/admin/guide", label: "Staff guide", icon: BookOpen },
      ],
    },
  ];
  return groups;
}

function findTitle(groups: NavGroup[], pathname: string) {
  const items = groups.flatMap((group) => group.items);
  const match = [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href),
    );
  const map: Record<string, string> = {
    "/admin/scanner/gate": "Gate scanner",
    "/admin/scanner/meals": "Meal scanner",
    "/admin/scanner/hostel": "Hostel scanner",
    "/admin/guide": "Staff guide",
  };
  if (pathname.startsWith("/admin/scanner")) return map[pathname] || "Scanner mode";
  return match?.label || "Admin console";
}

export function AdminShell({
  children,
  name,
  role,
  scannerType,
  activeDay,
  dayLabel,
}: {
  children: React.ReactNode;
  name: string;
  role: AdminRole;
  scannerType: ScannerType | null;
  activeDay: number;
  dayLabel: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = useMemo(() => navFor(role, scannerType), [role, scannerType]);
  const title = useMemo(() => findTitle(groups, pathname), [groups, pathname]);
  const initials = initialsOf(name);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-5 pt-5">
        <Link
          href={role === "SCANNER_ADMIN" ? "/admin/scanner/gate" : "/admin"}
          className="inline-flex"
        >
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="grid h-8 w-8 place-items-center rounded-full text-subtle transition hover:bg-white/[0.06] hover:text-primary lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mx-4 mb-5 flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-navy-950 text-cyan-brand ring-1 ring-white/10">
          <ShieldCheck className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-subtle">
            {role === "SCANNER_ADMIN" ? "Scanner account" : "Admin console"}
          </p>
          <p className="truncate text-[11.5px] font-semibold text-primary">
            {ROLE_LABELS[role]}
            {role === "SCANNER_ADMIN" && scannerType
              ? ` · ${scannerType.toLowerCase()}`
              : ""}
          </p>
        </div>
      </div>

      <nav className="stagger flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-1.5 px-2.5 text-[9.5px] font-bold uppercase tracking-[0.18em] text-faint">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[12.5px] font-semibold transition-all duration-300 ${
                      active
                        ? "bg-white/[0.07] text-primary"
                        : "text-muted hover:bg-white/[0.04] hover:text-primary"
                    }`}
                  >
                    {active && (
                      <span className="absolute -left-0.5 top-1/2 h-5 w-[2.5px] -translate-y-1/2 rounded-full bg-cyan-brand" />
                    )}
                    <item.icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        active
                          ? "text-cyan-brand"
                          : "text-subtle group-hover:text-secondary"
                      }`}
                      strokeWidth={active ? 2.3 : 1.9}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-brand" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.07] p-3">
        <div className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-950 text-[11px] font-bold text-cyan-brand ring-1 ring-white/10">
            {initials || "A"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-semibold text-primary">{name}</p>
            <p className="truncate text-[10px] text-subtle">{ROLE_LABELS[role]}</p>
          </div>
          <SignOutButton compact />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-base">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] border-r border-white/[0.07] bg-[#0B0C11]/80 backdrop-blur-2xl lg:block">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-md"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <aside className="animate-slide-in absolute inset-y-0 left-0 w-[290px] max-w-[86vw] border-r border-white/10 bg-[#0B0C11]/95 shadow-2xl backdrop-blur-2xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-[260px]">
        <div className="glass-nav sticky top-0 z-30 border-b border-white/[0.07]">
          <div className="flex h-[58px] items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-muted transition hover:bg-white/[0.08] hover:text-primary lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-[12px] text-subtle">
                <span className="hidden sm:inline">Admin</span>
                <ChevronRight className="hidden h-3 w-3 sm:block" />
                <span className="truncate text-[13px] font-semibold text-primary">
                  {title}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10.5px] font-semibold text-muted sm:inline-flex">
                <CalendarDays className="h-3 w-3 text-cyan-brand" />
                Day {activeDay} · {dayLabel}
              </span>
              {role !== "SCANNER_ADMIN" && (
                <Link
                  href="/admin/scanner/gate"
                  className="inline-flex items-center gap-1.5 rounded-full bg-cyan-brand px-3 py-1.5 text-[10.5px] font-semibold text-[#04121A] transition hover:bg-[#7BEEF2]"
                >
                  <ScanLine className="h-3 w-3" />
                  Scanners
                </Link>
              )}
              <div className="grid h-8 w-8 place-items-center rounded-full bg-navy-950 text-[10.5px] font-bold text-cyan-brand ring-1 ring-white/10 lg:hidden">
                {initials || "A"}
              </div>
            </div>
          </div>
        </div>
        <main
          key={pathname}
          className="animate-fade-up mx-auto w-full max-w-[1320px] px-4 py-5 sm:px-6 sm:py-7"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
