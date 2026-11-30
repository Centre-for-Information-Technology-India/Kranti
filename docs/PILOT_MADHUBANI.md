# Pilot: Madhubani, rural roads

Decided 27 November 2026: district **Madhubani (Bihar)**, category **rural roads**, **no partner yet**.

The Kranti Improvement Plan says not to launch a pilot without a partner who refers cases weekly. Treat this as build and test only until one is named. Do not invite the public.

## The authority directory starts empty on purpose

Kranti never guesses where a complaint goes. An entry reaches citizens only after an administrator adds it with a source link and a verification date, then activates it. No Madhubani office has been added, because the details below could not be verified from an official citizen-facing page.

### What was checked

| Item | Finding | Source |
|---|---|---|
| Madhubani district website | Exists, run by the district administration. The home page text gives no office contacts | https://madhubani.nic.in/ |
| CPGRAMS (central grievance portal) | Connects ministries, departments and states. Complaints get a registration ID, can be tracked, and can be appealed. It does not take RTI matters, court matters or religious matters | https://pgportal.gov.in/ |
| Bihar Rural Works Department | A department of the Government of Bihar. A tender notice gives its head office as the 5th floor, Vishweshwaraiya Bhawan, Bailey Road, Patna 800001. This is the state head office, not a Madhubani office | Tender notice RWD/HQ/AI/2025-26/01 on state.bihar.gov.in |
| `rwd.bihar.gov.in` | Does not resolve. Do not use it | n/a |

### What the owner must supply for each office

1. The office that handles rural roads for Madhubani (for example the works division or the road-programme unit), found on an official Bihar government page or confirmed by phone.
2. Its address, its officer's title, and how it takes complaints (portal, in person, post, helpline).
3. The link to the official page that shows this (`sourceUrl`) and the date you checked it (`verifiedAt`).
4. Whether it handles RTI applications itself or through a separate portal.

## Adding an entry

An administrator signs in and sends one `POST /api/admin/authorities` request (admin only, never a moderator). The entry is saved **inactive**. Check it with `GET /api/admin/authorities`, then activate it with `PATCH` and `{ "authorityId": "<id>", "active": true }`. Deactivate with `"active": false`. Every change writes a moderation log entry in the same transaction.

Template (replace every value; categories are lowercase words joined by underscores):

```json
{
  "name": "REPLACE: office name exactly as the official page shows it",
  "state": "Bihar",
  "district": "Madhubani",
  "categories": ["rural_roads"],
  "authorityType": "REPLACE: for example Works department",
  "officeAddress": "REPLACE",
  "portalUrl": "REPLACE: https link, optional",
  "channels": ["online", "in_person"],
  "officerTitle": "REPLACE: optional",
  "grievanceContact": "REPLACE: optional",
  "sourceUrl": "REPLACE: https link to the official page you checked",
  "verifiedAt": "REPLACE: YYYY-MM-DD, today or earlier"
}
```

Citizens read active entries from `GET /api/authorities?state=Bihar&district=Madhubani&category=rural_roads`. If the list is empty, the page must say no verified office is listed and must not suggest one.

## Drafts for rural roads

`ruralRoadRtiQuestions()` in `src/lib/case-draft.ts` suggests five record-based RTI questions in English and Hindi: the sanction, cost and contractor, completion dates, inspection reports, and the officer responsible for maintenance. They ask for documents, not opinions. The application fee is always left as a blank, because it depends on the office.

## Still needed before real cases

- A partner (resident welfare association, NGO, journalist or legal-aid clinic) and weekly review time.
- At least one verified, active Madhubani office.
- Private evidence storage (see `CIVIC_ACTION_ENGINE_MIGRATION.md`, section 7).
- Filing, reference-number and follow-up screens, which are not built yet.
