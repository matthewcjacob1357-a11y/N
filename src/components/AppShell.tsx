"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [grok, setGrok] = useState<boolean | null>(null);
  const [viewer, setViewer] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setGrok(Boolean(data.grok));
        setViewer(typeof data.name === "string" ? data.name : "");
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark">H</span>
          <span>
            <strong>Hearth</strong>
            <em>Private character chat</em>
          </span>
        </Link>
        <nav className="nav">
          <Link href="/" className={pathname === "/" ? "active" : ""}>
            Characters
          </Link>
          <Link href="/create" className={pathname === "/create" ? "active" : ""}>
            Create
          </Link>
        </nav>
        <div className="top-meta">
          {viewer ? <span className="viewer">{viewer}</span> : null}
        </div>
      </header>
      {grok === false ? (
        <p className="banner">
          Sample replies are on until an xAI API key is added as <code>XAI_API_KEY</code>. Chat still
          saves history and memory.
        </p>
      ) : null}
      <main className="main">{children}</main>
    </div>
  );
}
