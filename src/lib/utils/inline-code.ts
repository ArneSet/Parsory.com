/**
 * Splits "a `code` b" into text / code segments. Copy marks code, paths and
 * file names with backticks so they render in JetBrains Mono while the prose
 * stays in Inter.
 */
export function splitInlineCode(text: string): Array<{ code: boolean; text: string }> {
  return text
    .split("`")
    .map((segment, index) => ({ code: index % 2 === 1, text: segment }))
    .filter((segment) => segment.text.length > 0);
}
