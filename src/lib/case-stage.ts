/**
 * Case stages for the Civic Action Engine (docs/CIVIC_ACTION_ENGINE_MIGRATION.md).
 *
 * `issues.status` keeps its meaning as the public visibility switch. `issues.stage` is an
 * optional second field. A missing stage means "published, not yet in the filing loop", so
 * no existing record needs a backfill.
 */
export const caseStages = [
  "in_review",
  "needs_info",
  "ready_to_file",
  "filed",
  "awaiting_reply",
  "action_taken",
  "verified_resolved",
  "closed_no_action",
  "withdrawn_duplicate",
] as const;

export type CaseStage = (typeof caseStages)[number];
export type StageActor = "citizen" | "moderator" | "system";

export const stageLabels: Record<CaseStage, string> = {
  in_review: "In review",
  needs_info: "Needs more information",
  ready_to_file: "Ready to file",
  filed: "Filed",
  awaiting_reply: "Awaiting reply",
  action_taken: "Action claimed",
  verified_resolved: "Verified resolved",
  closed_no_action: "Closed, no action",
  withdrawn_duplicate: "Withdrawn or duplicate",
};

type Moves = Partial<Record<CaseStage, readonly StageActor[]>>;

/** `null` is a published case that has not entered the filing loop. */
const movesFromNone: Moves = {
  ready_to_file: ["moderator"],
};

const moves: Record<CaseStage, Moves> = {
  in_review: {
    needs_info: ["moderator"],
    ready_to_file: ["moderator"],
    withdrawn_duplicate: ["moderator"],
  },
  needs_info: {
    in_review: ["citizen"],
    withdrawn_duplicate: ["moderator"],
  },
  ready_to_file: {
    filed: ["citizen"],
    needs_info: ["moderator"],
    withdrawn_duplicate: ["moderator"],
  },
  filed: {
    awaiting_reply: ["system"],
    withdrawn_duplicate: ["moderator"],
  },
  awaiting_reply: {
    action_taken: ["citizen", "moderator"],
    closed_no_action: ["citizen", "moderator"],
    withdrawn_duplicate: ["moderator"],
  },
  action_taken: {
    // Only a person can confirm a fix. Evidence is checked where the move is saved.
    verified_resolved: ["citizen", "moderator"],
    awaiting_reply: ["citizen", "moderator"],
    closed_no_action: ["citizen", "moderator"],
  },
  verified_resolved: {
    // A citizen can reopen a case that was not really fixed.
    awaiting_reply: ["citizen", "moderator"],
  },
  closed_no_action: {
    // The citizen filed an appeal or an RTI first appeal.
    filed: ["citizen"],
  },
  withdrawn_duplicate: {},
};

export function isCaseStage(value: unknown): value is CaseStage {
  return typeof value === "string" && (caseStages as readonly string[]).includes(value);
}

export type StageMoveResult = { ok: true } | { ok: false; reason: string };

export function checkStageMove(from: CaseStage | null, to: CaseStage, actor: StageActor): StageMoveResult {
  const allowed = (from === null ? movesFromNone : moves[from])[to];
  if (!allowed) {
    return { ok: false, reason: `A case cannot move from ${from ?? "published"} to ${to}.` };
  }
  if (!allowed.includes(actor)) {
    return { ok: false, reason: `A ${actor} cannot move a case from ${from ?? "published"} to ${to}.` };
  }
  return { ok: true };
}

/** Reads a stored stage safely. Unknown or empty values count as "not in the loop". */
export function readCaseStage(value: unknown): CaseStage | null {
  return isCaseStage(value) ? value : null;
}
