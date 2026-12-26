"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, inputClass, secondaryButtonClass } from "@/components/ui";
import { MASCOT_NAME } from "@/lib/mascot";
import { nativePlugin } from "@/lib/native";
import { APP_NAME } from "@/lib/brand";

const ID = 1;
const KEY = "daily-reminder"; // "HH:MM" while on

/**
 * iOS app only: a daily notice from the phone itself (no server, no push service) to keep the streak.
 * The student turns it on and picks the time; it is kept on this device.
 */
export function DailyReminder() {
  const [time, setTime] = useState("19:00");
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved) {
      setTime(saved);
      setOn(true);
    }
  }, []);

  async function turnOn() {
    const ln = nativePlugin("LocalNotifications");
    if (!ln) return;
    setProblem(null);
    const perm = await ln.requestPermissions();
    if (perm.display !== "granted") {
      setProblem(`Allow notifications for ${APP_NAME} in Settings to get the reminder.`);
      return;
    }
    const [hour, minute] = time.split(":").map(Number);
    await ln.cancel({ notifications: [{ id: ID }] });
    await ln.schedule({
      notifications: [
        {
          id: ID,
          title: `${MASCOT_NAME} is waiting`,
          body: "Five minutes of Japanese today keeps your streak going.",
          schedule: { on: { hour, minute }, allowWhileIdle: true },
        },
      ],
    });
    window.localStorage.setItem(KEY, time);
    setOn(true);
  }

  async function turnOff() {
    await nativePlugin("LocalNotifications")?.cancel({ notifications: [{ id: ID }] });
    window.localStorage.removeItem(KEY);
    setOn(false);
  }

  return (
    <Card title="Daily reminder">
      <div className="flex flex-wrap items-center gap-3">
        <Bell className="size-5 text-stone-400" aria-hidden />
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${inputClass} w-32`} aria-label="Reminder time" />
        {on ? (
          <>
            <button onClick={turnOn} className={secondaryButtonClass}>
              Change time
            </button>
            <button onClick={turnOff} className={secondaryButtonClass}>
              Turn off
            </button>
          </>
        ) : (
          <button onClick={turnOn} className={secondaryButtonClass}>
            Remind me every day
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-stone-500">{on ? `On: every day at ${time}.` : "Off."}</p>
      {problem ? <p className="mt-2 text-sm text-rose-700">{problem}</p> : null}
    </Card>
  );
}
