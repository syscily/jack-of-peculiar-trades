import Link from "next/link";
import { notFound } from "next/navigation";
import { isDemoMode } from "@/lib/demo";
import { FEATURE_LABELS, findTrade, TRADES } from "@/lib/trades";
import { Workshop } from "./Workshop";

export function generateStaticParams() {
  return TRADES.map((trade) => ({ slug: trade.slug }));
}

export default async function TradePage({ params }: { params: Promise<{ slug: string }> }) {
  const trade = findTrade((await params).slug);
  if (!trade) notFound();

  return (
    <main className="page">
      <Link className="back" href="/">
        ← Back to the Guild Hall
      </Link>

      <p className="eyebrow">Trade</p>
      <h1>{trade.name}</h1>
      <p>{trade.description}</p>

      {trade.honestNote && <p className="honest-note">{trade.honestNote}</p>}

      <section className="panel" aria-labelledby="measured-heading">
        <h2 id="measured-heading">What the guild measures</h2>
        <ul className="measured">
          {trade.measured.map((key) => (
            <li key={key}>{FEATURE_LABELS[key].label}</li>
          ))}
        </ul>
      </section>

      <Workshop trade={trade} demoMode={isDemoMode()} />
    </main>
  );
}
