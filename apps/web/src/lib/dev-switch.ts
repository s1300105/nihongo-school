/** Shared by the server and the switcher: the three seats of the development account switcher. */
export type Seat = "student" | "teacher" | "admin";
export const SEATS: { seat: Seat; label: string; home: string }[] = [
  { seat: "student", label: "生徒", home: "/home" },
  { seat: "teacher", label: "講師", home: "/teach" },
  { seat: "admin", label: "管理者", home: "/admin" },
];
export type DevAccount = { id: string; name: string; rank: string | null };
export type DevAccounts = Record<Seat, DevAccount[]>;

/** Which seat a page belongs to. */
export function seatOf(path: string): Seat {
  if (path === "/teach" || path.startsWith("/teach/")) return "teacher";
  if (/^\/(admin|studio|lead|support)(\/|$)/.test(path)) return "admin";
  return "student";
}
