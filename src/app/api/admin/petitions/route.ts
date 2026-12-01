import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import {
  AppwriteRequestError,
  appwriteDatabaseId,
  appwriteModerationLogsCollectionId,
  appwritePetitionsCollectionId,
  createDatabaseTransaction,
  finishDatabaseTransaction,
  getDocument,
  listDocuments,
  Query,
  stageDatabaseOperations,
} from "@/lib/appwrite";
import { getUserRole } from "@/lib/role-lookup";
import { verifiedPrimaryEmailForAccount } from "@/lib/account-sync";
import { readJsonWithLimit, RequestBodyTooLargeError } from "@/lib/limited-json";
import { createNotification } from "@/lib/notifications";

export const runtime = "nodejs";

async function reviewerId(): Promise<{ userId: string | null; status: number }> {
  let userId: string | null;
  try {
    ({ userId } = await auth());
  } catch {
    return { userId: null, status: 503 };
  }
  if (!userId) return { userId: null, status: 401 };
  try {
    const role = await getUserRole(userId, null, undefined, async () => {
      const user = await currentUser();
      if (!user) throw new Error("Clerk user unavailable");
      return verifiedPrimaryEmailForAccount(user, userId);
    });
    const allowed = role === "admin" || role === "moderator";
    return { userId: allowed ? userId : null, status: allowed ? 200 : 403 };
  } catch {
    return { userId: null, status: 503 };
  }
}

function denied(status: number) {
  return NextResponse.json({ error: status === 401 ? "Unauthorized" : status === 403 ? "Forbidden" : "Unable to check reviewer access. Please try again." }, { status });
}

export async function GET(request: Request) {
  const reviewer = await reviewerId();
  if (!reviewer.userId) return denied(reviewer.status);
  const rawOffset = new URL(request.url).searchParams.get("offset") ?? "0";
  if (!/^(0|[1-9]\d*)$/.test(rawOffset) || Number(rawOffset) > 10000) {
    return NextResponse.json({ error: "Invalid offset" }, { status: 400 });
  }
  try {
    const response = await listDocuments(appwriteDatabaseId, appwritePetitionsCollectionId, [
      Query.equal("status", ["pending_review"]), Query.orderDesc("created_at"),
      Query.limit(26), Query.offset(Number(rawOffset)),
    ]);
    const documents = (response as { documents?: Array<Record<string, unknown>> }).documents ?? [];
    return NextResponse.json({
      petitions: documents.slice(0, 25).map((document) => ({
        $id: document.$id,
        slug: document.slug,
        title: document.title,
        description: document.description,
        demand: document.demand,
        targetAuthority: document.target_authority,
        category: document.category,
        state: document.state,
        district: document.district,
        createdAt: document.created_at,
      })),
      hasMore: documents.length > 25,
    });
  } catch (error) {
    console.error("Petition review queue failed:", error instanceof AppwriteRequestError ? `Appwrite status ${error.status}` : "Unexpected error");
    return NextResponse.json({ error: "Petition reviews could not load. Please try again." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const reviewer = await reviewerId();
  if (!reviewer.userId) return denied(reviewer.status);
  let body: { petitionId?: unknown; action?: unknown; reason?: unknown };
  try {
    body = await readJsonWithLimit(request, 16 * 1024) as typeof body;
  } catch (error) {
    return NextResponse.json({ error: error instanceof RequestBodyTooLargeError ? "Review details are too large." : "Invalid JSON body" }, { status: error instanceof RequestBodyTooLargeError ? 413 : 400 });
  }
  const { petitionId, action, reason } = body ?? {};
  if (typeof petitionId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(petitionId)
    || (action !== "approve" && action !== "reject") || (reason !== undefined && typeof reason !== "string")) {
    return NextResponse.json({ error: "Invalid petition review" }, { status: 400 });
  }
  if (action === "reject" && (!reason || !reason.trim())) {
    return NextResponse.json({ error: "A rejection reason is required." }, { status: 400 });
  }
  let petition: Record<string, unknown>;
  try {
    petition = await getDocument(appwriteDatabaseId, appwritePetitionsCollectionId, petitionId) as Record<string, unknown>;
  } catch (error) {
    console.error("Petition review read failed:", error instanceof AppwriteRequestError ? `Appwrite status ${error.status}` : "Unexpected error");
    return NextResponse.json({ error: "Could not confirm the petition status. Refresh before trying again." }, { status: 503 });
  }
  if (petition.status !== "pending_review") {
    return NextResponse.json({ error: "This petition is no longer awaiting review. Refresh the list." }, { status: 409 });
  }
  const newStatus = action === "approve" ? "open" : "rejected";
  const logId = `log${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`.slice(0, 32);
  const logData = {
    action, admin_id: reviewer.userId, content_id: petitionId,
    reason: `Petition review: ${String(reason || (action === "approve" ? "Approved after review." : "Rejected after review.")).trim()}`,
  };
  // The status must never change without its review record, so both commit together or not at all.
  let transactionId: string | null = null;
  let commitStarted = false;
  try {
    const transaction = await createDatabaseTransaction();
    transactionId = transaction.$id;
    await stageDatabaseOperations(transactionId, [
      { action: "update", databaseId: appwriteDatabaseId, collectionId: appwritePetitionsCollectionId, documentId: petitionId, data: { status: newStatus } },
      { action: "create", databaseId: appwriteDatabaseId, collectionId: appwriteModerationLogsCollectionId, documentId: logId, data: logData },
    ]);
    // From here the outcome is unknown, so a failure is not rolled back: the commit may have been applied.
    commitStarted = true;
    await finishDatabaseTransaction(transactionId, true);
  } catch (error) {
    if (transactionId && !commitStarted) {
      try {
        await finishDatabaseTransaction(transactionId, false);
      } catch {
        console.warn("Uncommitted petition review transaction rollback failed");
      }
    }
    console.error("Petition review transaction failed:", error instanceof AppwriteRequestError ? `Appwrite status ${error.status}` : "Unexpected error");
    return NextResponse.json({ error: "Could not confirm the review. Refresh the list and check the petition before trying again." }, { status: 503 });
  }
  let notificationSaved: boolean | null = null;
  if (typeof petition.created_by === "string" && petition.created_by) {
    try {
      notificationSaved = await createNotification({
        userId: petition.created_by, type: "moderation", title: "Petition review updated",
        message: `Your petition status is now ${newStatus}.`,
        link: typeof petition.slug === "string" ? `/petitions/${encodeURIComponent(petition.slug)}` : undefined,
      });
    } catch {
      notificationSaved = false;
      console.error("Petition review alert failed");
    }
  }
  return NextResponse.json({ ok: true, petitionId, newStatus, notificationSaved });
}
