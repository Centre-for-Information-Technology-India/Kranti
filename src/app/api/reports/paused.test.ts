import assert from "node:assert/strict";
import { test } from "node:test";

// The flag is not set here, so incident reports are paused.
delete process.env.NEXT_PUBLIC_KRANTI_INCIDENT_REPORTS_ENABLED;

test("paused incident reports are refused before auth, parsing, storage or any write", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.APPWRITE_API_KEY;
  const clerkPath = require.resolve("@clerk/nextjs/server");
  const originalClerk = require.cache[clerkPath];
  process.env.APPWRITE_API_KEY = "synthetic-test-key";
  let authCalls = 0;
  let fetchCalls = 0;
  require.cache[clerkPath] = {
    exports: {
      auth: async () => {
        authCalls += 1;
        return { userId: "synthetic_owner" };
      },
      currentUser: async () => ({ id: "synthetic_owner" }),
    },
  } as NodeModule;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return Response.json({});
  };
  try {
    const { POST } = await import("./route");
    const response = await POST(new Request("https://example.test/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Synthetic incident report", description: "x".repeat(120) }),
    }));
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /paused/i);
    assert.equal(authCalls, 0, "a paused report must not even check the account");
    assert.equal(fetchCalls, 0, "a paused report must not touch storage or the database");
  } finally {
    if (originalClerk) require.cache[clerkPath] = originalClerk;
    else delete require.cache[clerkPath];
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.APPWRITE_API_KEY;
    else process.env.APPWRITE_API_KEY = originalKey;
  }
});
