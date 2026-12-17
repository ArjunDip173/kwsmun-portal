"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BedDouble,
  CalendarDays,
  FolderOpen,
  Home,
  Users,
  UtensilsCrossed,
} from "lucide-react";

const baseLinks = [
  { href: "/portal", label: "Home", icon: Home },
  { href: "/portal/meals", label: "Meals", icon: UtensilsCrossed },
  { href: "/portal/schedule", label: "Agenda", icon: CalendarDays },
  { href: "/portal/resources", label: "Files", icon: FolderOpen },
];

export function PortalNav({
  residential,
  board = false,
  variant = "bottom",
}: {
  residential: boolean;
  /** Executive Board members get their committee tab. */
  board?: boolean;
  variant?: "bottom" | "top";
}) {
  const pathname = usePathname();
  const [home, meals, ...rest] = baseLinks;
  const links = [
    home,
    ...(board ? [{ href: "/portal/committee", label: "Committee", icon: Users }] : []),
    meals,
    ...(residential ? [{ href: "/portal/hostel", label: "Hostel", icon: BedDouble }] : []),
    ...rest,
  ];

  if (variant === "top") {
    return (
      <nav className="hidden items-center gap-1 md:flex">
        {links.map((link) => {
          const active =
            link.href === "/portal"
              ? pathname === "/portal"
              : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-all duration-300 ${
                active
                  ? "bg-white/[0.09] text-primary shadow-sm"
                  : "text-muted hover:bg-white/[0.05] hover:text-primary"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0B0C11]/85 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-lg items-stretch justify-around">
        {links.map((link) => {
          const active =
            link.href === "/portal"
              ? pathname === "/portal"
              : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`relative flex min-w-0 flex-1 flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[9.5px] font-semibold transition-all duration-300 ${
                active ? "text-primary" : "text-subtle hover:text-secondary"
              }`}
            >
              {active && (
                <span className="absolute -top-px h-[3px] w-8 rounded-full bg-cyan-brand" />
              )}
              <link.icon
                className={`h-[19px] w-[19px] transition-colors ${
                  active ? "text-cyan-brand" : ""
                }`}
                strokeWidth={active ? 2.4 : 1.9}
              />
              <span className="truncate">{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
