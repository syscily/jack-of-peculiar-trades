import type { Metadata } from "next";
import Link from "next/link";
import { CourseCatalog } from "@/components/CourseCatalog";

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

/** Where the reference specimens' head would be. Each shape hides the lines behind it, so only the outline shows. */
function MissingHead() {
  return (
    <svg viewBox="50 4 120 162" aria-hidden="true">
      <ellipse cx="62" cy="92" rx="7" ry="12" />
      <ellipse cx="158" cy="92" rx="7" ry="12" />
      <ellipse className="face" cx="110" cy="90" rx="48" ry="58" />
      <path d="M71 57 A48 58 0 0 0 62.5 88 M149 57 A48 58 0 0 1 157.5 88" />
      <path d="M63 90 Q60 150 110 162 Q160 150 157 90 Q152 106 142 108 Q128 102 110 103 Q92 102 78 108 Q68 106 63 90 Z" />
      <path d="M64 50 Q64 8 110 8 Q156 8 156 50 Z" />
      <path d="M54 51 Q110 41 166 51 Q168 58 156 58 Q110 50 64 58 Q52 58 54 51 Z" />
    </svg>
  );
}
