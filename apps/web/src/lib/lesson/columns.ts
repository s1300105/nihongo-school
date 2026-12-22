/**
 * On a low phone screen, options short enough stand two to a row, so all four show above the Check button:
 * up to about three kana on the narrowest phones, four from 360 px. Longer ones keep a row each.
 */
export function optionColumns(shown: string[]): string {
  // in kana widths: a Latin letter (romaji) is about half of one
  const width = Math.max(...shown.map((o) => [...o].reduce((n, c) => n + (c.charCodeAt(0) < 0x250 ? 0.55 : 1), 0)));
  return width <= 3.3 ? "low:grid-cols-2" : width <= 4.4 ? "low:min-[360px]:grid-cols-2" : "";
}
