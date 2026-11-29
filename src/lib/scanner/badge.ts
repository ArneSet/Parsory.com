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
    <linearGradient id="parsoryRibbon" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#6A5CFF"/>
      <stop offset="55%" stop-color="#A855F7"/>
      <stop offset="100%" stop-color="#FF8A3D"/>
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
    <!-- Freestanding Ribbon P mark -->
    <g transform="translate(10, 5) scale(0.75)">
      <path d="M4 22 L9 5 C10 3 12 2 15 2 L19 2 C22.5 2 24.5 4.2 24 7.5 C23.5 10.8 20.8 13 17 13 L10.5 13 L8.5 22 Z" fill="url(#parsoryRibbon)"/>
      <path d="M12.2 6.2 L16.8 6.2 C18.4 6.2 19.3 7.1 19 8.4 C18.7 9.6 17.6 10.2 16 10.2 L11.4 10.2 Z" fill="#0B0B12"/>
    </g>
    <text x="33" y="18" fill="#E6E9F5" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="11.5" font-weight="700" letter-spacing="-0.2">${leftText}</text>
    <circle cx="${leftWidth + 13}" cy="14" r="3.5" fill="${accentColor}"/>
    <text x="${leftWidth + 23}" y="18" fill="#E6E9F5" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600">${escapeXml(rightText)}</text>
  </g>
</svg>`;
}
