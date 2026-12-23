import { CourseCatalog } from "@/components/CourseCatalog";
import { Workshop } from "@/components/Workshop";

export default function Home() {
  return (
    <>
      <header className="top-bar">
        <div>
          <h1>Laughing Without Smiling Laboratory</h1>
          <p className="trade-code">Peculiar Trades - 101</p>
        </div>
        <p className="code">Trades offered: one (1)</p>
      </header>

      <main>
        <Workshop />
      </main>

      <CourseCatalog />
    </>
  );
}
