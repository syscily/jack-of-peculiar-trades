import type { Metadata } from "next";
import Link from "next/link";
import { CourseCatalog } from "@/components/CourseCatalog";
import { MissingHead } from "@/components/MissingHead";

export const metadata: Metadata = { title: "Specimen not found · Laughing Without Smiling Laboratory" };

export default function NotFound() {
  return (
    <>
      <header className="top-bar">
        <div>
          {/* Not a heading here: the page has its own. */}
          <p className="lab-name">Laughing Without Smiling Laboratory</p>
          <p className="trade-code">Peculiar Trades 101</p>
        </div>
        <p className="code">Trades offered: one (1)</p>
      </header>

      <main>
        <div className="panel missing">
          <p className="code">Error 404 · Case: unknown · Status: at large</p>
          <h1>Specimen not found.</h1>
          <MissingHead />
          <p>It may have smiled and fled. The Lab has filed a report and will not be pursuing the matter.</p>
          <Link className="button" href="/">
            Return to the Lab
          </Link>
        </div>
      </main>

      <CourseCatalog />
    </>
  );
}
