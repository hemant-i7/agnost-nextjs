"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { fetchInsights } from "@/lib/insights-client";

type Props = {
  className?: string;
  children: React.ReactNode;
};

export function InsightsLink({ className, children }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const warm = useCallback(() => {
    fetchInsights({ force: false });
  }, []);

  const onClick = useCallback(
    async (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      if (loading) return;
      setLoading(true);
      try {
        await fetchInsights({ force: true });
        router.push("/insights");
      } finally {
        setLoading(false);
      }
    },
    [loading, router]
  );

  return (
    <Link
      href="/insights"
      className={className}
      onMouseEnter={warm}
      onFocus={warm}
      onClick={onClick}
      aria-busy={loading}
    >
      {loading ? (
        <>
          <span className="material-symbols-outlined animate-spin">progress_activity</span>
          Loading…
        </>
      ) : (
        children
      )}
    </Link>
  );
}
