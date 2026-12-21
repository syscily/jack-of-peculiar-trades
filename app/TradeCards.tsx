"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getApprenticeId } from "@/lib/apprentice";
import type { Trade } from "@/lib/trades";
import type { Rank } from "@/lib/types";

export function TradeCards({ trades }: { trades: Trade[] }) {
  const [ranks, setRanks] = useState<Record<string, Rank> | null>(null);

  useEffect(() => {
    fetch(`/api/ranks?apprenticeId=${encodeURIComponent(getApprenticeId())}`)
      .then((res) => res.json())
      .then((data: { ranks: Record<string, Rank> }) => setRanks(data.ranks))
      .catch(() => setRanks({}));
  }, []);

  return (
    <ul className="trades">
      {trades.map((trade) => (
        <li key={trade.slug}>
          <Link className="trade-card" href={`/trade/${trade.slug}`}>
            <h2>{trade.name}</h2>
            <p>{trade.description}</p>
            <span className="rank-badge">
              <span className="visually-hidden">Your rank: </span>
              {ranks === null ? "…" : (ranks[trade.slug] ?? "Apprentice (unassessed)")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
