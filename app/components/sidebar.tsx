"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { fetchInsights } from "@/lib/insights-client";

const AVATAR =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCptW4x15GVzey7WrGgGANtgIM-Txl3TWcI0T85ZXM57iyZwJg5cDpuEM2mO5q4VNUXeya7WqaoIJVWNXeyZ8hGyJrxqr1rKnzu3uTv0YbmUjUdu629uBsm342-Esx_al95_uS7s7j5uwgYyOoBdkASuGezVnZ9kRirogkwRPbjWlzXf204pK6BsI-6pbiRot4b2-bxG6gWzIiCQ00EnsFpErHPOIxwsf79gHd-g5ow9_2v40-SuRHDJEaLpM0G6FPtwO8XhdR1Pd_R";

function InsightsNav() {
  const path = usePathname();
  const router = useRouter();
  const on = path === "/insights";

  return (
    <Link
      href="/insights"
      className={`nav-item ${on ? "nav-active" : ""}`}
      onMouseEnter={() => fetchInsights({ force: false })}
      onFocus={() => fetchInsights({ force: false })}
      onClick={async (e) => {
        e.preventDefault();
        await fetchInsights({ force: true });
        router.push("/insights");
      }}
    >
      <span className={`material-symbols-outlined ${on ? "icon-fill" : ""}`}>insights</span>
      PM Insights
    </Link>
  );
}

function Nav({ href, icon, label }: { href: string; icon: string; label: string }) {
  const path = usePathname();
  const on = path === href;
  return (
    <Link href={href} className={`nav-item ${on ? "nav-active" : ""}`}>
      <span className={`material-symbols-outlined ${on ? "icon-fill" : ""}`}>{icon}</span>
      {label}
    </Link>
  );
}

export function Sidebar() {
  return (
    <aside className="sidebar h-screen flex flex-col shrink-0">
      <div className="flex items-center gap-3 px-4 py-4 border-b border-surface-border">
        <div className="w-8 h-8 flex items-center justify-center bg-accent-dim border border-accent">
          <span className="material-symbols-outlined icon-fill text-[16px]! text-white">analytics</span>
        </div>
        <div>
          <p className="text-[13px] font-semibold leading-none">Sentiment OS</p>
          <p className="section-label mt-0.5 normal-case tracking-widest text-[10px]">sentiment-os</p>
        </div>
      </div>

      <nav className="flex-1 py-3 px-2 space-y-0.5">
        <Nav href="/" icon="dashboard" label="Command Center" />
        <InsightsNav />
      </nav>

      <div className="p-3 border-t border-surface-border">
        <div className="flex items-center gap-3 p-2">
          <img src={AVATAR} alt="" className="w-8 h-8 object-cover border border-surface-border" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium truncate">Hemant Kadam</p>
            <p className="text-[11px] text-on-surface-faint truncate">hemantkadam112@gmail.com</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function TopBar({
  icon,
  title,
  range = "1D",
  busy,
  children,
}: {
  icon: string;
  title: string;
  range?: string;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="topbar flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <span className="material-symbols-outlined text-on-surface-muted">{icon}</span>
        <h1 className="text-[14px] font-semibold truncate">{title}</h1>
        {busy && <span className="text-[11px] text-accent animate-pulse">·</span>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {children}
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          <span className="material-symbols-outlined">refresh</span>
        </button>
      </div>
    </header>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="toast">{message}</div>;
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <Sidebar />
      <div className="main flex-1 flex flex-col h-screen overflow-hidden">{children}</div>
    </>
  );
}
