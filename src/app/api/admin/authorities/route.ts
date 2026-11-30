import { NextResponse } from "next/server";
import { ID } from "node-appwrite";

import {
  AppwriteRequestError,
  appwriteAuthoritiesCollectionId,
  appwriteDatabaseId,
  appwriteModerationLogsCollectionId,
  getDocument,
  listDocuments,
  Query,
} from "@/lib/appwrite";
import { commitTransaction, describeAppwriteError } from "@/lib/appwrite-transaction";
import { authorityDocument, authorityInputSchema, staffAuthority } from "@/lib/authority";
import { readJsonWithLimit, RequestBodyTooLargeError } from "@/lib/limited-json";
import { requireStaff, staffDeniedMessage } from "@/lib/staff-access";

export const runtime = "nodejs";

function logId(): string {
  return `log${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`.slice(0, 32);
}

function auditEntry(adminId: string, action: "approve" | "hide", authorityId: string, reason: string) {
  return {
    action: "create" as const,
    databaseId: appwriteDatabaseId,
    collectionId: appwriteModerationLogsCollectionId,
    documentId: logId(),
    data: { action, admin_id: adminId, content_id: authorityId, content_type: "authority", reason },
  };
}

/** Staff can read every entry, including inactive ones. */
export async function GET() {
  const access = await requireStaff();
  if (!access.ok) return NextResponse.json({ error: staffDeniedMessage(access.status) }, { status: access.status });

  try {
    const response = await listDocuments(appwriteDatabaseId, appwriteAuthoritiesCollectionId, [
      Query.orderDesc("$createdAt"),
      Query.limit(100),
    ]);
    const documents = (response as { documents?: Array<Record<string, unknown>> }).documents ?? [];
    return NextResponse.json({ authorities: documents.map(staffAuthority) });
  } catch (error) {
    console.error("Authority list failed:", describeAppwriteError(error));
    return NextResponse.json({ error: "Could not load the authority list. Please try again." }, { status: 503 });
  }
}

/** Adds an entry. It starts inactive, so a citizen only sees it after a separate activation. */
export async function POST(request: Request) {
  const access = await requireStaff({ adminOnly: true });
  if (!access.ok) return NextResponse.json({ error: staffDeniedMessage(access.status) }, { status: access.status });

  let body: unknown;
  try {
    body = await readJsonWithLimit(request, 16 * 1024);
  } catch (error) {
    const tooLarge = error instanceof RequestBodyTooLargeError;
    return NextResponse.json({ error: tooLarge ? "The entry is too large." : "Invalid JSON body" }, { status: tooLarge ? 413 : 400 });
  }

  const parsed = authorityInputSchema().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Check the entry. A source link and a real verification date are required.", issues: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })) },
      { status: 400 },
    );
  }
  const input = parsed.data;

  try {
    const existing = await listDocuments(appwriteDatabaseId, appwriteAuthoritiesCollectionId, [
      Query.equal("state", [input.state]),
      Query.equal("district", [input.district]),
      Query.limit(100),
    ]);
    const sameName = ((existing as { documents?: Array<Record<string, unknown>> }).documents ?? [])
      .some((document) => String(document.name ?? "").trim().toLowerCase() === input.name.toLowerCase());
    if (sameName) {
      return NextResponse.json({ error: "An office with this name already exists for this district." }, { status: 409 });
    }
  } catch (error) {
    console.error("Authority duplicate check failed:", describeAppwriteError(error));
    return NextResponse.json({ error: "Could not check for duplicates. Please try again." }, { status: 503 });
  }

  const authorityId = ID.unique();
  const document = authorityDocument(input, access.userId);
  try {
    await commitTransaction([
      { action: "create", databaseId: appwriteDatabaseId, collectionId: appwriteAuthoritiesCollectionId, documentId: authorityId, data: document },
      auditEntry(access.userId, "approve", authorityId, `Authority added, not yet active: ${input.name}`),
    ]);
  } catch (error) {
    // The unique index on state, district and name also stops two simultaneous adds.
    if (error instanceof AppwriteRequestError && error.status === 409) {
      return NextResponse.json({ error: "An office with this name may already exist for this district, or another change was in progress. Refresh the list and check before trying again." }, { status: 409 });
    }
    console.error("Authority save failed:", describeAppwriteError(error));
    return NextResponse.json({ error: "Could not confirm the entry was saved. Refresh the list before trying again." }, { status: 503 });
  }

  return NextResponse.json({ ok: true, authority: staffAuthority({ ...document, $id: authorityId }) }, { status: 201 });
}

/** Activates or deactivates an entry. A wrong entry can be pulled in one step. */
export async function PATCH(request: Request) {
  const access = await requireStaff({ adminOnly: true });
  if (!access.ok) return NextResponse.json({ error: staffDeniedMessage(access.status) }, { status: access.status });

  let body: { authorityId?: unknown; active?: unknown };
  try {
    body = (await readJsonWithLimit(request, 4 * 1024)) as typeof body;
  } catch (error) {
    const tooLarge = error instanceof RequestBodyTooLargeError;
    return NextResponse.json({ error: tooLarge ? "The request is too large." : "Invalid JSON body" }, { status: tooLarge ? 413 : 400 });
  }
  const { authorityId, active } = body ?? {};
  if (typeof authorityId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(authorityId) || typeof active !== "boolean") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  let current: Record<string, unknown>;
  try {
    current = (await getDocument(appwriteDatabaseId, appwriteAuthoritiesCollectionId, authorityId)) as Record<string, unknown>;
  } catch (error) {
    const notFound = (error as { status?: number })?.status === 404;
    if (!notFound) console.error("Authority read failed:", describeAppwriteError(error));
    return NextResponse.json(
      { error: notFound ? "Authority not found" : "Could not confirm the entry. Refresh before trying again." },
      { status: notFound ? 404 : 503 },
    );
  }
  if ((current.active === true) === active) {
    return NextResponse.json({ error: `This entry is already ${active ? "active" : "inactive"}. Refresh the list.` }, { status: 409 });
  }

  const name = String(current.name ?? "");
  try {
    await commitTransaction([
      { action: "update", databaseId: appwriteDatabaseId, collectionId: appwriteAuthoritiesCollectionId, documentId: authorityId, data: { active } },
      auditEntry(access.userId, active ? "approve" : "hide", authorityId, `Authority ${active ? "activated" : "deactivated"}: ${name}`),
    ]);
  } catch (error) {
    console.error("Authority update failed:", describeAppwriteError(error));
    return NextResponse.json({ error: "Could not confirm the change. Refresh the list before trying again." }, { status: 503 });
  }

  return NextResponse.json({ ok: true, authorityId, active });
}
