import assert from "node:assert/strict";
import test from "node:test";

import { caseStages, checkStageMove, isCaseStage, readCaseStage, stageLabels, type StageActor } from "./case-stage";

const actors: StageActor[] = ["citizen", "moderator", "system"];

test("every stage has a label and is recognised", () => {
  for (const stage of caseStages) {
    assert.ok(stageLabels[stage].length > 0);
    assert.equal(isCaseStage(stage), true);
  }
  for (const value of ["", "open", "resolved", null, undefined, 3]) assert.equal(isCaseStage(value), false);
});

test("a published case with no stage can only be made ready to file, by a moderator", () => {
  assert.deepEqual(checkStageMove(null, "ready_to_file", "moderator"), { ok: true });
  for (const actor of ["citizen", "system"] as const) {
    assert.equal(checkStageMove(null, "ready_to_file", actor).ok, false, actor);
  }
  for (const to of caseStages.filter((stage) => stage !== "ready_to_file")) {
    for (const actor of actors) assert.equal(checkStageMove(null, to, actor).ok, false, `${to} by ${actor}`);
  }
});

test("only a citizen can file, and only from ready to file or after a no-action closure", () => {
  assert.deepEqual(checkStageMove("ready_to_file", "filed", "citizen"), { ok: true });
  assert.deepEqual(checkStageMove("closed_no_action", "filed", "citizen"), { ok: true });
  for (const actor of ["moderator", "system"] as const) {
    assert.equal(checkStageMove("ready_to_file", "filed", actor).ok, false, actor);
  }
  assert.equal(checkStageMove("in_review", "filed", "citizen").ok, false, "review cannot be skipped");
});

test("the system can never verify a resolution, from any stage", () => {
  for (const from of [null, ...caseStages]) {
    assert.equal(checkStageMove(from, "verified_resolved", "system").ok, false, String(from));
  }
});

test("a case is only verified resolved after action is claimed", () => {
  for (const from of [null, ...caseStages].filter((stage) => stage !== "action_taken")) {
    for (const actor of actors) assert.equal(checkStageMove(from, "verified_resolved", actor).ok, false, `${from} by ${actor}`);
  }
  assert.deepEqual(checkStageMove("action_taken", "verified_resolved", "citizen"), { ok: true });
  assert.deepEqual(checkStageMove("action_taken", "verified_resolved", "moderator"), { ok: true });
});

test("a citizen cannot approve their own case for filing", () => {
  assert.equal(checkStageMove("in_review", "ready_to_file", "citizen").ok, false);
  assert.deepEqual(checkStageMove("in_review", "ready_to_file", "moderator"), { ok: true });
});

test("a fixed case can be reopened, and a duplicate is final", () => {
  assert.deepEqual(checkStageMove("verified_resolved", "awaiting_reply", "citizen"), { ok: true });
  for (const to of caseStages) {
    for (const actor of actors) assert.equal(checkStageMove("withdrawn_duplicate", to, actor).ok, false, `${to} by ${actor}`);
  }
});

test("filing moves to awaiting reply by the system only", () => {
  assert.deepEqual(checkStageMove("filed", "awaiting_reply", "system"), { ok: true });
  assert.equal(checkStageMove("filed", "awaiting_reply", "citizen").ok, false);
});

test("a rejected move explains why", () => {
  const result = checkStageMove("in_review", "verified_resolved", "moderator");
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.reason, /cannot move/);
});

test("stored stages are read safely", () => {
  assert.equal(readCaseStage("filed"), "filed");
  for (const value of [undefined, null, "", "FILED", "open", 5]) assert.equal(readCaseStage(value), null);
});
