import assert from "node:assert/strict";
import { test } from "node:test";

test("petition reviews require a reviewer and only act on pending petitions", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.APPWRITE_API_KEY;
  const clerkPath = require.resolve("@clerk/nextjs/server");
  const rolePath = require.resolve("@/lib/role-lookup");
  const originalClerk = require.cache[clerkPath];
  const originalRole = require.cache[rolePath];
  process.env.APPWRITE_API_KEY = "synthetic-test-key";
  let userId: string | null = null;
  let role = "citizen";
  let status = "pending_review";
  let commitFails = false;
  let staged: Array<{ action: string; collectionId: string; documentId: string; data: Record<string, unknown> }> = [];
  const committed: string[] = [];
  const outsideTransactionWrites: string[] = [];
  require.cache[clerkPath] = { exports: { auth: async () => ({ userId }), currentUser: async () => ({ id: userId }) } } as NodeModule;
  require.cache[rolePath] = { exports: { getUserRole: async () => role } } as NodeModule;
  try {
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      const collection = url.pathname.split("/collections/")[1]?.split("/")[0] ?? "";
      if (url.pathname.endsWith("/databases/transactions") && init?.method === "POST") {
        return Response.json({ $id: "synthetic-transaction" }, { status: 201 });
      }
      if (url.pathname.endsWith("/databases/transactions/synthetic-transaction/operations")) {
        staged = (JSON.parse(String(init?.body)) as { operations: typeof staged }).operations;
        return Response.json({ operations: staged });
      }
      if (url.pathname.endsWith("/databases/transactions/synthetic-transaction") && init?.method === "PATCH") {
        const body = JSON.parse(String(init?.body)) as { commit?: boolean };
        if (body.commit && commitFails) return Response.json({ message: "Synthetic commit outage" }, { status: 503 });
        if (body.commit) {
          for (const operation of staged) {
            committed.push(`${operation.collectionId}:${operation.action}`);
            if (operation.collectionId === "petitions") status = String(operation.data.status);
          }
        }
        staged = [];
        return Response.json({ $id: "synthetic-transaction" });
      }
      if (init?.method === "PATCH" || init?.method === "POST") {
        outsideTransactionWrites.push(`${collection}:${init.method}`);
        return Response.json({ $id: "synthetic-record" });
      }
      if (collection === "petitions" && url.pathname.endsWith("synthetic-petition")) {
        return Response.json({ $id: "synthetic-petition", status, created_by: "synthetic-owner", slug: "synthetic-slug" });
      }
      return Response.json({ documents: collection === "petitions" ? [{ $id: "synthetic-petition", status, title: "Synthetic title" }] : [] });
    };
    const { GET, POST } = await import("./route");
    const request = (action = "approve") => new Request("https://example.test/api/admin/petitions", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ petitionId: "synthetic-petition", action, reason: "Reviewed synthetic case." }),
    });
    assert.equal((await GET(new Request("https://example.test/api/admin/petitions"))).status, 401);
    assert.equal((await POST(request())).status, 401);
    userId = "synthetic-citizen";
    assert.equal((await GET(new Request("https://example.test/api/admin/petitions"))).status, 403);
    assert.equal((await POST(request())).status, 403);
    assert.deepEqual(committed, []);
    userId = "synthetic-reviewer";
    role = "moderator";
    const queue = await GET(new Request("https://example.test/api/admin/petitions"));
    assert.equal(queue.status, 200);
    assert.equal((await queue.json()).petitions[0].title, "Synthetic title");

    // A failed commit must leave the petition pending, with no review record saved.
    commitFails = true;
    const failed = await POST(request());
    assert.equal(failed.status, 503);
    assert.equal(status, "pending_review", "failed transaction must leave the petition pending");
    assert.deepEqual(committed, [], "failed transaction must not save a review record");
    commitFails = false;

    const approved = await POST(request());
    assert.equal(approved.status, 200);
    assert.equal((await approved.json()).newStatus, "open");
    assert.deepEqual(committed, ["petitions:update", "moderation_logs:create"], "status and review record commit together");
    assert.equal((await POST(request())).status, 409);
    assert.equal(committed.filter((write) => write === "moderation_logs:create").length, 1, "a repeat review must not add another record");
    assert.ok(
      outsideTransactionWrites.every((write) => write.startsWith("notifications:")),
      `only the creator alert may be written outside the transaction, saw ${outsideTransactionWrites.join(", ")}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.APPWRITE_API_KEY;
    else process.env.APPWRITE_API_KEY = originalKey;
    if (originalClerk) require.cache[clerkPath] = originalClerk;
    else delete require.cache[clerkPath];
    if (originalRole) require.cache[rolePath] = originalRole;
    else delete require.cache[rolePath];
  }
});
