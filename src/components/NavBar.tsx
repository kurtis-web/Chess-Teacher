"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Openings", href: "/openings" },
  { label: "Trainer", href: "/trainer" },
  { label: "Play", href: "/play" },
  { label: "Analyze", href: "/analyze" },
  { label: "Progress", href: "/progress" },
] as const;

export function NavBar() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center justify-between bg-coach-surface px-6 py-3 border-b border-white/10">
      <Link href="/" className="text-xl font-bold text-coach-accent tracking-tight">
        OpeningCoach
      </Link>

      <ul className="flex items-center gap-1">
        {NAV_LINKS.map(({ label, href }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);

          return (
            <li key={href}>
              <Link
                href={href}
                className={`
                  px-3 py-1.5 rounded text-sm font-medium transition-colors
                  ${
                    isActive
                      ? "bg-coach-accent/20 text-coach-accent"
                      : "text-coach-muted hover:text-coach-text hover:bg-white/5"
                  }
                `}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
