const TRADES = [
  { code: "PT-101", title: "Laughing Without Smiling Laboratory", status: "Now enrolling", isOpen: true },
  { code: "PT-102", title: "Sneezing With Your Eyes Open Seminar", status: "Pending ethics review" },
  { code: "PT-103", title: "Nodding in Disagreement Night School", status: "Under dispute" },
  { code: "PT-104", title: "Imitating a Horse’s Neigh Intensive", status: "Stable" },
  { code: "PT-105", title: "Winking With Both Eyes Workshop", status: "Closed" },
  { code: "PT-106", title: "Tiptoeing Loudly Tutorial", status: "Suspended after noise complaint" },
];

/** The one trade on offer, and what's holding up the rest. */
export function CourseCatalog() {
  return (
    <footer className="catalog">
      <h2>Course catalog</h2>
      <ul>
        {TRADES.map(({ code, title, status, isOpen }) => (
          <li key={code}>
            <p className="trade-code">{code}</p>
            <p className="trade-title">{title}</p>
            <p className="trade-status">
              Status <span className={isOpen ? "chip lit" : "chip"}>{status}</span>
            </p>
          </li>
        ))}
      </ul>
    </footer>
  );
}
