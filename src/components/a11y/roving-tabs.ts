/**
 * WAI-ARIA tabs keyboard model: arrows move between tabs (wrapping), Home/End
 * jump to the ends. Returns the next tab index, or null for unrelated keys.
 */
export function nextTabIndex(
  key: string,
  current: number,
  count: number,
): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
