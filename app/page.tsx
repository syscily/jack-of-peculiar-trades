import { Workshop } from "@/components/Workshop";

export default function Home() {
  return (
    <>
      <header className="top-bar">
        <div>
          <h1>Laughing Without Smiling Laboratory</h1>
          <p>A Jack of Peculiar Trades facility</p>
        </div>
        <p className="code">Trades offered: one (1)</p>
      </header>

      <main>
        <Workshop />
      </main>

      <footer>More trades coming never.</footer>
    </>
  );
}
