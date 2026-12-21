import { Seal } from "@/components/Seal";
import { TRADES } from "@/lib/trades";
import { TradeCards } from "./TradeCards";

export default function GuildHall() {
  return (
    <main className="page">
      <header className="masthead">
        <Seal className="seal" />
        <p className="eyebrow">The Guild Hall</p>
        <h1>Jack of Peculiar Trades</h1>
        <p className="tagline">Master of none. Assessed on all.</p>
      </header>

      <p>
        Choose a trade. Perform it once for the microphone. The guild will measure it, compare it with your
        last effort, and offer one note for next time. Ranks are awarded with full ceremony and no practical
        value.
      </p>

      <TradeCards trades={TRADES} />
    </main>
  );
}
