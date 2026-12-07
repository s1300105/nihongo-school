/** A weekly slot a teacher can take lessons in (weekday 0 = Sunday, times in the slot's own time zone). */
export type AvailabilitySlot = { weekday: number; start_time: string; end_time: string; timezone: string };

const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const WEEKDAY = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 } as Record<string, number>;

function localTime(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { weekday: WEEKDAY[get("weekday")], minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** Whether a lesson starting at `startsAt` and lasting `minutes` fits inside one of the slots. */
export function fitsAvailability(startsAt: string | Date, minutes: number, slots: AvailabilitySlot[]): boolean {
  const start = new Date(startsAt);
  return slots.some((s) => {
    const local = localTime(start, s.timezone);
    return local.weekday === s.weekday && local.minutes >= toMinutes(s.start_time) && local.minutes + minutes <= toMinutes(s.end_time);
  });
}

const ERRORS_JA: Record<string, string> = {
  "this request is no longer open": "この代講の依頼は、すでに締め切られています。",
  "the lesson has already started": "授業はすでに始まっています。",
  "the teacher already has a lesson at that time": "その時間には別の授業が入っています。",
  "the teacher who asked for cover cannot take the lesson": "依頼した講師は、自分の代講を引き受けられません。",
  "only an active teacher can cover a lesson": "この講師は代講を担当できません。",
};

/** Japanese message for an error raised by accept_substitution / cancel_substitution. */
export function substitutionErrorJa(message: string): string {
  const key = Object.keys(ERRORS_JA).find((k) => message.includes(k));
  return key ? ERRORS_JA[key] : "代講の処理ができませんでした。もう一度お試しください。";
}

/** A row of the open_substitutions() function. */
export type OpenSubstitution = {
  id: string;
  lesson_id: string;
  starts_at: string;
  duration_minutes: number;
  group_name: string;
  level: string;
  set_code: string | null;
  set_title: string | null;
  requested_by: string;
  requested_by_name: string | null;
  created_at: string;
};
