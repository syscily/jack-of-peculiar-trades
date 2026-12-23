/** Where the reference specimens' head would be. Each shape hides the lines behind it, so only the outline shows. */
export function MissingHead() {
  return (
    <svg className="missing-head" viewBox="50 4 120 162" aria-hidden="true">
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
