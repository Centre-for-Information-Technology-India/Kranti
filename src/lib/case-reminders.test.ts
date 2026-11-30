import assert from "node:assert/strict";
import test from "node:test";

import { actionableReminders, computeReminders } from "./case-reminders";

test("reminders fall on day 7, 15 and 30 after the filing date in India", () => {
  // 2026-11-01 20:00 UTC is 2026-11-02 01:30 in India.
  const reminders = computeReminders("2026-11-01T20:00:00Z", new Date("2026-11-02T06:00:00Z"));
  assert.deepEqual(reminders.map((reminder) => [reminder.day, reminder.dueOn, reminder.kind]), [
    [7, "2026-11-09", "check_in"],
    [15, "2026-11-17", "polite_reminder"],
    [30, "2026-12-02", "escalate"],
  ]);
});

test("the filing date follows the India calendar day, not UTC", () => {
  // 18:29:59 UTC is still 1 November in India. 18:30:00 UTC is 2 November.
  assert.equal(computeReminders("2026-11-01T18:29:59Z", new Date("2026-11-01T19:00:00Z"))[0].dueOn, "2026-11-08");
  assert.equal(computeReminders("2026-11-01T18:30:00Z", new Date("2026-11-01T19:00:00Z"))[0].dueOn, "2026-11-09");
});

test("a reminder is upcoming, due, then overdue", () => {
  const filed = "2026-11-02T05:00:00Z";
  const stateOn = (now: string) => computeReminders(filed, new Date(now))[0].state;
  assert.equal(stateOn("2026-11-08T12:00:00Z"), "upcoming");
  assert.equal(stateOn("2026-11-09T01:00:00Z"), "due");
  assert.equal(stateOn("2026-11-09T18:00:00Z"), "due");
  assert.equal(stateOn("2026-11-09T18:30:00Z"), "overdue");
});

test("only due or overdue reminders need action", () => {
  const reminders = computeReminders("2026-11-02T05:00:00Z", new Date("2026-11-20T05:00:00Z"));
  assert.deepEqual(actionableReminders(reminders).map((reminder) => reminder.day), [7, 15]);
  assert.deepEqual(actionableReminders(computeReminders("2026-11-02T05:00:00Z", new Date("2026-11-03T05:00:00Z"))), []);
});

test("an invalid date gives no reminders instead of wrong ones", () => {
  assert.deepEqual(computeReminders("not a date"), []);
  assert.deepEqual(computeReminders("2026-11-02T05:00:00Z", new Date("nope")), []);
});
