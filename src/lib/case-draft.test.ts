import assert from "node:assert/strict";
import test from "node:test";

import { buildComplaintDraft, buildRtiDraft, ruralRoadRtiQuestions, type DraftFacts } from "./case-draft";

const description = "The road from the school to the main market is broken. Water collects in the holes & children cannot walk. \"Please fix it.\"";

const complete: DraftFacts = {
  title: "Broken village road near the school",
  description,
  state: "Bihar",
  district: "Madhubani",
  landmark: "School road, Synthetic Village",
  dateNoticed: "10 October 2026",
  evidenceNames: ["road-photo-1.jpg", "road-photo-2.jpg"],
  citizenName: "Synthetic Citizen",
  citizenContact: "synthetic-contact",
  reliefAsked: "Repair the road before the next rains.",
  authority: { name: "Synthetic Works Office", officeAddress: "Synthetic office address", officerTitle: "The Executive Engineer" },
};

const minimal: DraftFacts = { title: "Broken village road", description, state: "Bihar", district: "Madhubani" };

test("a complete complaint has no blanks and uses only the supplied facts", () => {
  const draft = buildComplaintDraft(complete);
  assert.deepEqual(draft.blanks, []);
  assert.ok(!draft.body.includes("[ADD"));
  for (const supplied of ["Synthetic Works Office", "Synthetic office address", "The Executive Engineer", "10 October 2026", "School road, Synthetic Village", "Madhubani, Bihar", "Repair the road before the next rains.", "1. road-photo-1.jpg", "2. road-photo-2.jpg", "Synthetic Citizen", "synthetic-contact"]) {
    assert.ok(draft.body.includes(supplied), supplied);
  }
  assert.equal(draft.subject, "Broken village road near the school");
});

test("the citizen's description is used word for word", () => {
  for (const draft of [buildComplaintDraft(complete), buildComplaintDraft(minimal, "hi")]) {
    assert.ok(draft.body.includes(description));
  }
});

test("every missing fact becomes a visible blank, not a guess", () => {
  const draft = buildComplaintDraft(minimal);
  assert.deepEqual(draft.blanks, [
    "name of the office this goes to",
    "office address",
    "exact place, such as village and road name",
    "date the problem started or was noticed",
    "what you want the office to do",
    "list the photos or documents you attach",
    "your full name",
    "your phone number or address",
  ]);
  for (const label of draft.blanks) assert.ok(draft.body.includes(`[ADD: ${label}]`), label);
});

test("whitespace-only input counts as missing", () => {
  const draft = buildComplaintDraft({ ...complete, citizenName: "   ", dateNoticed: "\n", authority: { name: "  " }, evidenceNames: [" "] });
  for (const label of ["your full name", "date the problem started or was noticed", "name of the office this goes to", "list the photos or documents you attach"]) {
    assert.ok(draft.blanks.includes(label), label);
  }
});

test("a draft invents no money, law, deadline or name", () => {
  const body = buildComplaintDraft(minimal).body;
  assert.doesNotMatch(body, /₹|\bRs\.?\s?\d|\bsection\s+\d|\b(act|rules?),?\s+(19|20)\d\d|\bwithin \d+|\b\d+\s+days\b/i);
  assert.ok(body.includes("Please act on this complaint"), "the ordinary word act is still allowed");
});

test("the Hindi draft keeps the same blanks and shows Hindi markers", () => {
  const en = buildComplaintDraft(minimal, "en");
  const hi = buildComplaintDraft(minimal, "hi");
  assert.equal(hi.blanks.length, en.blanks.length);
  assert.equal(hi.language, "hi");
  assert.ok(hi.body.includes("[जोड़ें: "));
  assert.ok(!hi.body.includes("[ADD"));
  for (const label of hi.blanks) assert.ok(hi.body.includes(`[जोड़ें: ${label}]`), label);
  assert.ok(hi.body.includes("सेवा में,") && hi.body.includes("विषय:"));
});

test("an RTI draft names the Act and leaves the fee blank", () => {
  const draft = buildRtiDraft(complete, ruralRoadRtiQuestions("School road, Synthetic Village"));
  assert.match(draft.body, /Section 6\(1\) of the Right to Information Act, 2005/);
  assert.ok(draft.blanks.includes("application fee and how to pay it, from this office's RTI page"));
  assert.doesNotMatch(draft.body, /₹|\bRs\.?\s?\d|\b\d+\s*rupees/i, "the fee is never guessed");
  assert.ok(draft.body.includes("1. Please give the name of the scheme"));
  assert.ok(draft.body.includes("5. Please give the name and designation"));
});

test("RTI guidance for the citizen sits outside the letter", () => {
  const draft = buildRtiDraft(complete, ruralRoadRtiQuestions("a road"));
  assert.ok(draft.notes.some((note) => note.includes("30 days") && note.includes("48 hours")));
  assert.ok(draft.notes.some((note) => note.includes("first appeal") && note.includes("90 days")));
  assert.doesNotMatch(draft.body, /48 hours|first appeal|second appeal/i);
});

test("an RTI draft with no questions asks the citizen to add their own", () => {
  const draft = buildRtiDraft(minimal, []);
  assert.ok(draft.blanks.includes("your questions about records, one per line"));
  assert.ok(draft.body.includes("[ADD: your questions about records, one per line]"));
});

test("the same missing name is listed once even if it appears twice", () => {
  const draft = buildRtiDraft(minimal, ["Please give a copy of the work order."]);
  assert.equal(draft.blanks.filter((label) => label === "your full name").length, 1);
});

test("rural road RTI questions ask for records, not opinions, in both languages", () => {
  for (const language of ["en", "hi"] as const) {
    const questions = ruralRoadRtiQuestions("School road", language);
    assert.equal(questions.length, 5);
    assert.ok(questions[0].includes("School road"));
    for (const question of questions) assert.doesNotMatch(question, /corrupt|fraud|bribe|भ्रष्ट|घोटाला|रिश्वत/i);
  }
});

test("the Hindi RTI draft names the Act in Hindi", () => {
  const draft = buildRtiDraft(minimal, ruralRoadRtiQuestions("a road", "hi"), "hi");
  assert.ok(draft.body.includes("सूचना का अधिकार अधिनियम, 2005 की धारा 6(1)"));
  assert.ok(draft.body.includes("[जोड़ें: "));
});
