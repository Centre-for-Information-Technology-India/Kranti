import assert from "node:assert/strict";
import { test } from "node:test";

test("only administrators change the directory, and every change keeps its audit record", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.APPWRITE_API_KEY;
  const clerkPath = require.resolve("@clerk/nextjs/server");
  const rolePath = require.resolve("@/lib/role-lookup");
  const originalClerk = require.cache[clerkPath];
  const originalRole = require.cache[rolePath];
  process.env.APPWRITE_API_KEY = "synthetic-test-key";

  let userId: string | null = null;
  let role = "citizen";
  let commitFails = false;
  let commitFailStatus = 503;
  let staged: Array<{ action: string; collectionId: string; documentId: string; data: Record<string, unknown> }> = [];
  const committed: Array<{ collection: string; action: string; data: Record<string, unknown> }> = [];
  const outsideTransaction: string[] = [];
  const directory = new Map<string, Record<string, unknown>>();

  require.cache[clerkPath] = { exports: { auth: async () => ({ userId }), currentUser: async () => ({ id: userId }) } } as NodeModule;
  require.cache[rolePath] = { exports: { getUserRole: async () => role } } as NodeModule;

  try {
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      const path = url.pathname;
      const collection = path.split("/collections/")[1]?.split("/")[0] ?? "";
      if (path.endsWith("/databases/transactions") && init?.method === "POST") return Response.json({ $id: "synthetic-transaction" }, { status: 201 });
      if (path.endsWith("/databases/transactions/synthetic-transaction/operations")) {
        staged = (JSON.parse(String(init?.body)) as { operations: typeof staged }).operations;
        return Response.json({ operations: staged });
      }
      if (path.endsWith("/databases/transactions/synthetic-transaction") && init?.method === "PATCH") {
        const body = JSON.parse(String(init?.body)) as { commit?: boolean };
        if (body.commit && commitFails) return Response.json({ message: "Synthetic commit outage" }, { status: commitFailStatus });
        if (body.commit) {
          for (const operation of staged) {
            committed.push({ collection: operation.collectionId, action: operation.action, data: operation.data });
            if (operation.collectionId === "authorities") {
              directory.set(operation.documentId, { ...(directory.get(operation.documentId) ?? { $id: operation.documentId }), ...operation.data });
            }
          }
        }
        staged = [];
        return Response.json({ $id: "synthetic-transaction" });
      }
      if (init?.method === "POST" || init?.method === "PATCH" || init?.method === "DELETE") {
        outsideTransaction.push(`${collection}:${init.method}`);
        return Response.json({ $id: "synthetic-record" });
      }
      if (collection === "authorities" && path.includes("/documents/")) {
        const found = directory.get(decodeURIComponent(path.split("/documents/")[1]));
        return found ? Response.json(found) : Response.json({ message: "Not found" }, { status: 404 });
      }
      if (collection === "authorities") return Response.json({ documents: [...directory.values()] });
      return Response.json({ documents: [] });
    };

    const { GET, POST, PATCH } = await import("./route");
    const valid = {
      name: "Synthetic Rural Works Office", state: "Bihar", district: "Madhubani", categories: ["rural_roads"],
      authorityType: "Works department", channels: ["online"], sourceUrl: "https://example.test/official", verifiedAt: "2026-11-20",
    };
    const post = (body: unknown) => POST(new Request("https://example.test/api/admin/authorities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    const patch = (body: unknown) => PATCH(new Request("https://example.test/api/admin/authorities", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    const list = () => GET();

    // Access: signed out, citizen, moderator.
    assert.equal((await list()).status, 401);
    assert.equal((await post(valid)).status, 401);
    userId = "synthetic-citizen";
    assert.equal((await list()).status, 403);
    assert.equal((await post(valid)).status, 403);
    userId = "synthetic-moderator";
    role = "moderator";
    assert.equal((await list()).status, 200, "moderators can read the directory");
    assert.equal((await post(valid)).status, 403, "moderators cannot add entries");
    assert.equal((await patch({ authorityId: "x1", active: true })).status, 403, "moderators cannot activate entries");
    assert.equal(committed.length, 0);

    // Validation: no write happens.
    userId = "synthetic-admin";
    role = "admin";
    const { sourceUrl: _omit, ...noSource } = valid;
    void _omit;
    for (const bad of [noSource, { ...valid, sourceUrl: "javascript:alert(1)" }, { ...valid, verifiedAt: "2099-01-01" }, { ...valid, channels: [] }, "not an object"]) {
      assert.equal((await post(bad)).status, 400);
    }
    assert.equal(committed.length, 0, "invalid entries save nothing");

    // A failed commit saves neither the entry nor its audit record.
    commitFails = true;
    assert.equal((await post(valid)).status, 503);
    assert.equal(committed.length, 0);
    // A simultaneous duplicate is stopped by the unique index and reported as a conflict.
    commitFailStatus = 409;
    assert.equal((await post(valid)).status, 409);
    assert.equal(committed.length, 0);
    commitFailStatus = 503;
    commitFails = false;

    // A good entry is saved inactive, with its audit record, in one transaction.
    const created = await post(valid);
    assert.equal(created.status, 201);
    const createdBody = await created.json();
    assert.equal(createdBody.authority.active, false);
    assert.equal(createdBody.authority.verifiedBy, "synthetic-admin");
    assert.deepEqual(committed.map((write) => `${write.collection}:${write.action}`), ["authorities:create", "moderation_logs:create"]);
    assert.equal(committed[0].data.active, false);
    assert.equal(committed[1].data.content_type, "authority");
    assert.equal(committed[1].data.admin_id, "synthetic-admin");

    // The same office cannot be added twice.
    assert.equal((await post({ ...valid, name: "synthetic rural works office" })).status, 409);
    assert.equal(committed.length, 2);

    // Activation and deactivation are separate, audited steps.
    const authorityId = createdBody.authority.id as string;
    assert.equal((await patch({ authorityId, active: true })).status, 200);
    assert.equal(directory.get(authorityId)?.active, true);
    assert.equal(committed.at(-1)?.data.action, "approve");
    assert.equal((await patch({ authorityId, active: true })).status, 409, "repeating a change is refused");
    assert.equal((await patch({ authorityId, active: false })).status, 200);
    assert.equal(committed.at(-1)?.data.action, "hide");
    assert.equal((await patch({ authorityId: "missing-entry", active: true })).status, 404);
    for (const bad of [{ authorityId: "../x", active: true }, { authorityId, active: "yes" }, { active: true }]) {
      assert.equal((await patch(bad)).status, 400);
    }

    // Staff list shows inactive entries too.
    const listed = await (await list()).json();
    assert.equal(listed.authorities.length, 1);
    assert.equal(outsideTransaction.length, 0, "every write went through a transaction");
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
