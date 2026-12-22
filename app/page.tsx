import { Seal } from "@/components/Seal";
import { Workshop } from "@/components/Workshop";

export default function Home() {
  return (
    <main>
      <header>
        <Seal className="seal" />
        <h1>Jack of Peculiar Trades</h1>
        <p className="tagline">Master of none. Assessed on all.</p>
        <p className="eyebrow">Currently offering one trade</p>
        <p className="trade">Laughing without smiling</p>
      </header>

      <Workshop />

      <footer>More trades coming never.</footer>
    </main>
  );
}
