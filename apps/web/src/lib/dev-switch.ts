/** Shared by the server and the switcher: the two seats of the development account switcher. */
export type Seat = "student" | "admin";
export const SEATS: { seat: Seat; label: string; home: string }[] = [
  { seat: "student", label: "生徒", home: "/home" },
  { seat: "admin", label: "管理者", home: "/admin" },
];
export type DevAccount = { id: string; name: string; rank: string | null };
export type DevAccounts = Record<Seat, DevAccount[]>;

/** Which seat a page belongs to. */
export function seatOf(path: string): Seat {
  if (/^\/(admin|studio|support)(\/|$)/.test(path)) return "admin";
  return "student";
}
