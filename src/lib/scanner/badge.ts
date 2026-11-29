function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function renderParsoryBadgeSvg(params: {
  domain: string;
  score: number | null;
}): string {
  const hasScore = typeof params.score === "number" && !Number.isNaN(params.score);
  const clamped = hasScore ? Math.max(0, Math.min(100, Math.round(params.score!))) : null;

  let accentColor = "#6A5CFF"; // Electric Indigo
  let labelSuffix = "Not Scanned";

  if (clamped !== null) {
    if (clamped >= 80) {
      accentColor = "#34D399"; // Signal Mint
      labelSuffix = `${clamped}/100 Agent-Ready`;
    } else if (clamped >= 60) {
      accentColor = "#6A5CFF"; // Electric Indigo
      labelSuffix = `${clamped}/100 Agent-Ready`;
    } else if (clamped >= 40) {
      accentColor = "#FF8A3D"; // Ember Amber
      labelSuffix = `${clamped}/100 Needs Signals`;
    } else {
      accentColor = "#F43F5E"; // Signal Danger
      labelSuffix = `${clamped}/100 Agent-Blind`;
    }
  }

  const leftText = "Parsory";
  const rightText = labelSuffix;
  const leftWidth = 84;
  const rightWidth = Math.max(122, rightText.length * 7.2 + 24);
  const totalWidth = Math.round(leftWidth + rightWidth);
  const height = 28;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${height}" viewBox="0 0 ${totalWidth} ${height}" role="img" aria-label="Parsory ${escapeXml(params.domain)}: ${escapeXml(rightText)}">
  <title>Parsory — ${escapeXml(params.domain)}: ${escapeXml(rightText)}</title>
  <defs>
    <linearGradient id="parsoryTop" x1="0%" y1="30%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#6A5CFF"/>
      <stop offset="48%" stop-color="#A855F7"/>
      <stop offset="78%" stop-color="#FF9F6A"/>
      <stop offset="100%" stop-color="#FF8A3D"/>
    </linearGradient>
    <linearGradient id="parsoryBack" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#241052"/>
      <stop offset="55%" stop-color="#74318B"/>
      <stop offset="100%" stop-color="#FF8A3D"/>
    </linearGradient>
    <linearGradient id="parsoryTail" x1="0%" y1="20%" x2="100%" y2="80%">
      <stop offset="0%" stop-color="#3925C8"/>
      <stop offset="50%" stop-color="#6A5CFF"/>
      <stop offset="100%" stop-color="#D99AFF"/>
    </linearGradient>
    <clipPath id="badgeClip">
      <rect width="${totalWidth}" height="${height}" rx="6" fill="#fff"/>
    </clipPath>
  </defs>
  <g clip-path="url(#badgeClip)">
    <rect width="${leftWidth}" height="${height}" fill="#0B0B12"/>
    <rect x="${leftWidth}" width="${rightWidth}" height="${height}" fill="#131320"/>
    <rect x="${leftWidth}" width="2" height="${height}" fill="${accentColor}"/>
    <rect x="0.5" y="0.5" width="${totalWidth - 1}" height="${height - 1}" rx="5.5" fill="none" stroke="#9BA3B3" stroke-opacity="0.22"/>
    <!-- Official Sculptural Ribbon P mark -->
    <g transform="translate(8, 3.2) scale(0.0215) translate(-125, -105)">
      <path d="M 254 538 C 300 443 347 335 386 277 C 442 193 532 185 611 189 C 790 191 957 257 1009 358 C 1042 422 1015 496 969 573 C 946 616 901 652 840 678 C 747 716 637 739 552 759 C 530 802 512 842 493 865 C 480 880 460 889 435 903 L 226 1022 L 343 711 C 366 649 408 604 481 572 C 555 540 644 539 718 517 C 769 502 811 486 837 470 C 749 437 666 419 578 418 C 444 417 336 452 254 538 Z" fill="url(#parsoryBack)"/>
      <path d="M226 1022 L343 711 C366 649 408 604 481 572 C555 540 644 539 718 517 C683 529 659 550 640 588 L552 759 C530 802 512 842 493 865 C480 880 460 889 435 903 Z" fill="url(#parsoryTail)"/>
      <path d="M254 538 C300 443 347 335 386 277 C442 193 532 185 611 189 C790 191 957 257 1009 358 C1042 422 1015 496 969 573 C955 598 942 613 924 627 C974 569 942 526 882 493 C798 445 683 418 578 418 C444 417 336 452 254 538 Z" fill="url(#parsoryTop)"/>
    </g>
    <text x="33" y="18" fill="#E6E9F5" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="11.5" font-weight="700" letter-spacing="-0.2">${leftText}</text>
    <circle cx="${leftWidth + 13}" cy="14" r="3.5" fill="${accentColor}"/>
    <text x="${leftWidth + 23}" y="18" fill="#E6E9F5" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600">${escapeXml(rightText)}</text>
  </g>
</svg>`;
}
