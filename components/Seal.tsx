/** The guild seal: a wax-red rosette with a J at its heart. Decorative only. */
export function Seal({ className }: { className?: string }) {
  const points = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    const radius = i % 2 === 0 ? 48 : 42;
    return `${50 + radius * Math.cos(angle)},${50 + radius * Math.sin(angle)}`;
  }).join(" ");

  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <polygon points={points} fill="#7d1f1f" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="#f5edd9" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="29" fill="none" stroke="#f5edd9" strokeWidth="0.75" strokeDasharray="2 2" />
      <text
        x="50"
        y="62"
        textAnchor="middle"
        fontSize="34"
        fill="#f5edd9"
        fontFamily="var(--font-fell), Georgia, serif"
      >
        J
      </text>
    </svg>
  );
}
