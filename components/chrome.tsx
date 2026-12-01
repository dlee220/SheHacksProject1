"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "./ui";

/** Header, bottom navigation and back button (client parts of the app chrome). */

export function Header({ bell, unread = 0 }: { bell: boolean; unread?: number }) {
  return (
    <header>
      <Link href="/" className="brand plain" style={{ color: "inherit", textDecoration: "none" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" />optaway.
      </Link>
      {bell && (
        <div className="row" style={{ gap: 8 }}>
          <Link className="secondary" href="/settings" aria-label="Settings and sign out"><Icon name="user" /></Link>
          <Link className="secondary" href="/radar" aria-label={unread ? `Radar, ${unread} new updates` : "Radar"}>
            <Icon name="bell" />{unread > 0 && <span className="badge" aria-hidden="true">{unread}</span>}
          </Link>
        </div>
      )}
    </header>
  );
}

const TABS = [
  { href: "/footprint", icon: "home", label: "Footprint", match: ["/footprint"] },
  { href: "/accounts", icon: "accounts", label: "Accounts", match: ["/accounts"] },
  { href: "/radar", icon: "radar", label: "Radar", match: ["/radar"] },
  { href: "/learn", icon: "learn", label: "Learn", match: ["/learn"] },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main navigation">
      {TABS.map((t) => {
        const active = t.match.some((m) => path === m || path.startsWith(`${m}/`));
        return (
          <Link key={t.href} href={t.href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
            <Icon name={t.icon} />{t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BackButton({ fallback }: { fallback: string }) {
  const router = useRouter();
  return (
    <button className="back" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}>‹</button>
  );
}
