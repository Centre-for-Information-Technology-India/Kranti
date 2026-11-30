/**
 * Follow-up reminders for a filed case, computed from the filing date when a citizen opens
 * their dashboard. No scheduled job is needed.
 *
 * Dates use Indian Standard Time, because the citizens and offices involved are in India.
 */
export const reminderDays = [7, 15, 30] as const;
export type ReminderDay = (typeof reminderDays)[number];
export type ReminderState = "upcoming" | "due" | "overdue";

export interface CaseReminder {
  day: ReminderDay;
  /** Calendar date in India, as YYYY-MM-DD. */
  dueOn: string;
  state: ReminderState;
  kind: "check_in" | "polite_reminder" | "escalate";
}

const reminderKinds: Record<ReminderDay, CaseReminder["kind"]> = {
  7: "check_in",
  15: "polite_reminder",
  30: "escalate",
};

const IST_OFFSET_MINUTES = 330;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The India calendar date of an instant, as a UTC midnight timestamp. */
function indiaDayStart(instant: Date): number {
  const shifted = instant.getTime() + IST_OFFSET_MINUTES * 60 * 1000;
  return Math.floor(shifted / DAY_MS) * DAY_MS;
}

function formatDay(dayStart: number): string {
  return new Date(dayStart).toISOString().slice(0, 10);
}

export function computeReminders(filedAt: Date | string, now: Date = new Date()): CaseReminder[] {
  const filed = filedAt instanceof Date ? filedAt : new Date(filedAt);
  if (Number.isNaN(filed.getTime()) || Number.isNaN(now.getTime())) return [];

  const filedDay = indiaDayStart(filed);
  const today = indiaDayStart(now);

  return reminderDays.map((day) => {
    const due = filedDay + day * DAY_MS;
    const state: ReminderState = today < due ? "upcoming" : today === due ? "due" : "overdue";
    return { day, dueOn: formatDay(due), state, kind: reminderKinds[day] };
  });
}

/** The reminders a citizen should act on now: due today or overdue. */
export function actionableReminders(reminders: readonly CaseReminder[]): CaseReminder[] {
  return reminders.filter((reminder) => reminder.state !== "upcoming");
}
