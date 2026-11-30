# Civic Action Engine: schema and migration design

Status: **partly applied on 27 November 2026, with the owner's approval (live project, no staging).** Applied: `authorities`, `case_filings`, `case_events` and `issues.stage`, from `scripts/appwrite/civic-engine-schema.json`. Not created yet: `official_replies`, `case_verifications`, `takedown_requests` (takedown is parked with the Grievance Officer page).

Owner decisions recorded: pilot is **Madhubani, rural roads, no partner yet**; evidence is **private**; moderator self-approval and the Grievance Officer page are **parked**.

Applying the schema: the Appwrite CLI needs `--required=false` for optional attributes (it rejects a missing `--required`). Run it from a folder outside the repo, because `appwrite client --project-id` writes an `appwrite.config.json` to the current folder. For an index on several columns, repeat `--attributes` (and `--orders`) once per column. A single flag with several values keeps only the first column without any error, so always read each index back with `get-index`. The three collections have `enabled=true`, `documentSecurity=true` and no permissions, matching the existing collections.

This follows the repo's required plan (`docs/DEVELOPMENT.md`) and migration checklist (`docs/DATA_MODEL.md`) for the core build in the Kranti Improvement Plan (November 2026, Pillar 3 and 4): authority directory, complaint and RTI drafts, reference-number capture, follow-up, and verified resolution.

## 1. Goal

A citizen can take an approved case through one loop: **find the right office, review a draft built only from their own facts, file it themselves, save the reference number, get follow-up prompts, and record the reply and the result.** Every state change leaves a record.

Scope for the pilot: one district, one category, authority entries verified by hand.

## 2. Current behaviour (inspected in Appwrite 1.9.10, November 2026)

- All 12 collections have **no collection-level permissions** and no document-level permissions. Only the server API key reads and writes. This is the model to keep.
- `issues` (16 attributes): title, slug, description, category, state, district, status, risk_score, created_by, supporter_count, evidence_count, language, visibility, featured, source_url, landmark. There is no coordinates attribute.
- `issues.status` values in code: `pending_review`, `open`, `in_progress`, `escalated`, `resolved`, `rejected`. Public statuses are `open`, `in_progress`, `escalated`, `resolved`.
- `moderation_logs`: action, admin_id, reason, content_id, content_type, outcome, severity, metadata.
- `evidence`: issue_id, type, file_url, file_name, mime_type, size_bytes, verified, hash, caption, source_url.
- The `evidence-files` bucket is **disabled** and has no permissions. Browser uploads and public file links depend on it (see section 7).
- Status changes and their moderation log already commit together in one Appwrite transaction.

## 3. Principles

1. **Additive only.** New collections and one optional attribute. No existing field is renamed, retyped or removed. Existing statuses keep their meaning.
2. **Server-only access.** New collections get no collection or document permissions. Public API routes return a fixed list of fields.
3. **One transaction per state change.** The new stage and its `case_events` row commit together, like moderation does today.
4. **Kranti never files for the citizen** and never holds portal passwords. A draft is text the citizen copies and sends.
5. **Facts come from the citizen.** Drafts use only fields a moderator approved. A missing fact appears as a visible blank.
6. **No automatic resolution.** `verified_resolved` needs evidence plus a citizen confirmation or a moderator verification.

## 4. Lifecycle

Existing `issues.status` stays the public visibility switch. A new optional `issues.stage` carries the plan's eight states. Cases with `stage = null` are treated as **Published, not yet in the filing loop**, so no backfill is needed.

| Stage | Meaning | Moves it |
|---|---|---|
| `in_review` | Submitted, not public | system (matches `pending_review`) |
| `needs_info` | Moderator asked for one thing | moderator |
| `ready_to_file` | Approved, authority matched, draft ready | moderator, then citizen |
| `filed` | Citizen filed and saved the reference number | citizen |
| `awaiting_reply` | Clock running | system |
| `action_taken` | Authority replied or claims work done (their claim, labelled so) | citizen or moderator |
| `verified_resolved` | Fresh evidence plus confirmation or moderator check | citizen and moderator |
| `closed_no_action` | Authority declined; reason and next legal step shown | citizen or moderator |
| `withdrawn_duplicate` | Merged into a canonical case | moderator |

`draft` stays client-side; nothing is saved until submission.

Allowed moves are a table in code, covered by tests. Any other move is rejected with 409.

## 5. New collections (proposed)

All have no permissions. `*` means required. Ids are strings up to 128 characters.

| Collection | Fields | Indexes |
|---|---|---|
| `authorities` | name*, state*, district*, categories* (string, comma separated), authority_type*, office_address, portal_url, channels*, officer_title, grievance_contact, **source_url\***, **verified_at\***, verified_by*, active* | (state, district), (active), unique (state, district, name) |
| `case_filings` | case_id*, case_type*, authority_id*, portal_name*, reference_number*, filed_at*, channel*, receipt_file_id, expected_reply_by, created_by*, created_at* | case_id, unique (case_id, reference_number) |
| `case_events` | case_id*, event_type*, actor_id*, actor_role*, from_stage, to_stage, public_note, private_note, created_at* | (case_id, created_at) |
| `official_replies` | case_id*, filing_id*, received_at*, summary*, document_file_id, citizen_outcome, created_by*, created_at* | case_id |
| `case_verifications` | case_id*, before_file_id, after_file_id, method*, verified_by*, created_at* | case_id |
| `takedown_requests` | requester_name*, requester_contact*, content_ref*, kind*, details*, received_at*, ack_due_at*, disposal_due_at*, status*, acknowledged_at, decided_at, decision, decision_reason, appeal_status | status, received_at |

Notes:

- An `authorities` row cannot be saved without `source_url` and `verified_at`. The API enforces this too.
- `public_note` is the only field a public timeline may show. `private_note` never leaves the server.
- Deadlines on `takedown_requests` and `case_filings.expected_reply_by` are stored values, not constants in code, so each authority's published timeline can differ.
- One optional attribute on `issues`: `stage` (string, 32). Nullable, no default.

## 6. Follow-up reminders

Day 7, 15 and 30 prompts can be **computed when the citizen opens their dashboard** from `filed_at`, with no scheduled job and no new infrastructure. Push or email reminders need a background job. The least costly option on this stack is an Appwrite Function on a schedule. Add it only once the loop works and the host is chosen.

## 7. Evidence storage (blocker, needs a decision)

- Today the `evidence-files` bucket is disabled. Citizen uploads likely fail, and saved links open for anyone who has them.
- `docs/EVIDENCE.md` says evidence is private by default and public only after moderation.
- Proposed: a private bucket with file security on. Originals are never public. The server streams or issues time-limited access to the citizen, assigned moderators and the redacted public copy.
- Changing the bucket and moving to server-issued access touches permissions and upload code. It must not happen without explicit approval.

## 8. Privacy and law checklist

- Tier C (sexual violence, minors, hate and communal incidents, self-harm) stays private, with coarse location only, until trained review and legal sign-off exist.
- Receipts, replies and `private_note` fall under the retention and erasure rules in the privacy notice. Erasure must delete files and rows.
- `takedown_requests` holds the requester's contact details. Restrict access to the Grievance Officer and administrators.
- Kranti moderation edits only privacy, safety and formatting. It never rewrites a citizen's allegation.
- Legal text and statutory timelines need a lawyer's review before they are shown as commitments.

## 9. Rollout and rollback

1. Add the collections and the `stage` attribute with a reviewed, idempotent CLI script. Run it on a staging project first.
2. Ship code behind `KRANTI_CASE_ENGINE_ENABLED` (off by default). Nothing public changes while it is off.
3. Seed one district's authorities by hand, each with source and verified date.
4. Turn it on for moderators first, then for the pilot.

Rollback: set the flag off. Delete the new collections and the `stage` attribute. No existing data references them, so nothing else changes.

## 10. Tests required before the pilot

- Every allowed and disallowed stage move, and the matching `case_events` row in the same transaction.
- A failed commit changes neither the stage nor the event log.
- Public routes return only whitelisted fields; Tier C and `private_note` never appear.
- Reference-number capture is idempotent and rejects a second filing with the same number.
- Draft generation leaves a blank for every missing fact and never adds a fact, law or name.
- Reminders are computed from `filed_at` in the citizen's own timezone.

## 11. Decisions needed from the owner

1. Pilot district and category, and the named partner.
2. Who is the Grievance Officer, and the exact timelines to publish.
3. Evidence: private by default with server-issued access, or public by link as today?
4. Whether moderators may approve their own submissions (a one-person team cannot test otherwise).
5. Who verifies authority entries, and how often they are re-checked.
6. Approval to create the collections above, on staging first.
