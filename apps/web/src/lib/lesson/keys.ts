/**
 * Whether Enter should press what is in focus, rather than check the answer or go on (components/play/player.tsx).
 * Only for someone going round with Tab; and once an answer is picked, Enter on that same answer checks it.
 */
export function enterPresses(focused: Element | null, tabbing: boolean, ready: boolean): boolean {
  if (!tabbing || !focused?.matches("button, a[href]")) return false;
  return !(ready && focused.getAttribute("aria-pressed") === "true");
}
