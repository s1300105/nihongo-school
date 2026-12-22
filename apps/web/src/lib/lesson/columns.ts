/**
 * On a low phone screen, options short enough stand two to a row, so all four show above the Check button:
 * up to about three kana on the narrowest phones, four from 360 px. Longer ones keep a row each, and so do all once the
 * text is made so large that two no longer fit (the widths are in rem; 34% keeps it at two on a wide screen).
 */
export function optionColumns(shown: string[]): string {
  // in kana widths: a Latin letter (romaji) is about half of one
  const width = Math.max(...shown.map((o) => [...o].reduce((n, c) => n + (c.charCodeAt(0) < 0x250 ? 0.55 : 1), 0)));
  return width <= 3.3 ? "low:grid-cols-[repeat(auto-fit,minmax(min(100%,max(8.2rem,34%)),1fr))]" : width <= 4.4 ? "low:grid-cols-[repeat(auto-fit,minmax(min(100%,max(9.4rem,34%)),1fr))]" : "";
}
