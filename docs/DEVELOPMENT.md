# AI Agent Development Protocol

AI coding agents must behave like cautious maintainers, not autonomous architects.

## Before coding
Read AGENTS.md, docs/PRODUCT.md, docs/PRD.md, docs/ARCHITECTURE.md, relevant feature/security docs, then inspect the actual implementation.

## Required plan
For non-trivial work record:
- goal;
- current behavior;
- desired behavior;
- affected files;
- schema/data impact;
- authorization impact;
- privacy/safety impact;
- external side effects;
- testing plan;
- rollback/migration concerns.

## Implementation
- Make the smallest safe change.
- Preserve production behavior unless requirements explicitly change it.
- Do not rewrite working modules merely for style.
- Do not add dependencies without reason.
- Do not add infrastructure without approval.
- Do not change URLs without a migration plan.
- Do not change Appwrite schema without documenting it.
- Do not weaken permissions.
- Do not suppress critical errors.
- Never commit secrets.

## Quality
Run relevant lint/build/tests. For user-facing work check mobile, desktop, loading, empty, error, unauthorized, moderation-restricted, accessibility and localization states.

The `X-Kranti-Revision` response header identifies the Git commit used to build the running site. Check `curl -I https://www.kranti.org.in/` and compare its value with the merged commit before attributing live behavior to a fix. A value of `unavailable` means the builder supplied neither Git metadata nor `VERCEL_GIT_COMMIT_SHA` or `GITHUB_SHA`.

`GET /api/health` is public JSON with `revision` and `builtAt` from the build. It does not query Clerk or Appwrite. A revision of `unavailable` means the builder supplied no commit identity; the build time alone cannot identify source code.

## Security review
Check IDOR, unauthorized mutation/access, private-field leakage, evidence URL bypass, replay/double-submit, malformed files, injection/XSS/SSRF, rate-limit bypass and sensitive logging.

## Git
Use focused branches, small commits and PRs. Never force-push/rewrite shared history unless explicitly requested.

## Stop for human review
Stop when a destructive migration, broad permission relaxation, new paid service, ambiguous safety/legal decision, autonomous external communication, sensitive-data exposure risk, or large architecture rewrite is required.

## Done
Code, tests, documentation and operational considerations must agree.
