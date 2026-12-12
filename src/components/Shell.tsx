"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { PublicUser } from "@/lib/types";
import { Mark } from "@/components/Mark";

const LINKS = [
  { href: "/campaigns", label: "Campaigns" },
  { href: "/face", label: "Face" },
  { href: "/servers", label: "Servers", soon: true },
  { href: "/tabletop", label: "Tabletop", soon: true },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({
  user,
  children,
  wide = false,
}: {
  user: PublicUser | null;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function leave() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <div className="atmosphere" aria-hidden="true" />
      <header className="topbar">
        <Link href="/" className="brand">
          <Mark />
          <span>
            <strong>Dragons of the Elements</strong>
            <small>Tree of the Granted</small>
          </span>
        </Link>
        <nav className="nav-links" aria-label="Primary">
          {user
            ? LINKS.map((link) => (
                <Link key={link.href} href={link.href} className={isActive(pathname, link.href) ? "active" : ""}>
                  {link.label}
                  {link.soon ? <em>Soon</em> : null}
                </Link>
              ))
            : null}
          {user ? (
            <button type="button" className="linkish" onClick={leave}>
              Leave
            </button>
          ) : (
            <>
              <Link href="/login">Enter</Link>
              <Link href="/register" className="active">
                Join
              </Link>
            </>
          )}
        </nav>
      </header>
      <main className={wide ? "page page-wide" : "page"}>{children}</main>
      {user ? (
        <nav className="bottom-nav" aria-label="Mobile">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={isActive(pathname, link.href) ? "active" : ""}>
              <span>{link.label}</span>
              {link.soon ? <small>Soon</small> : null}
            </Link>
          ))}
        </nav>
      ) : null}
    </>
  );
}
