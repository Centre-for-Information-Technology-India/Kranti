import assert from "node:assert/strict";
import { test } from "node:test";

test("the public directory returns only active entries with public fields", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.APPWRITE_API_KEY;
  process.env.APPWRITE_API_KEY = "synthetic-test-key";
  let outage = false;
  const seenQueries: Array<Array<{ method: string; attribute?: string; values?: unknown[] }>> = [];
  const stored = (id: string, name: string, categories: string, active: boolean) => ({
    $id: id, name, state: "Bihar", district: "Madhubani", categories, authority_type: "Works department",
    channels: "online,post", source_url: "https://example.test/source", verified_at: "2026-11-20T00:00:00.000+05:30",
    verified_by: "synthetic_admin", active, private_note: "never public",
  });
  try {
    globalThis.fetch = async (input) => {
      if (outage) return Response.json({ message: "Synthetic outage detail" }, { status: 503 });
      seenQueries.push(new URL(String(input)).searchParams.getAll("queries[]").map((query) => JSON.parse(query)));
      return Response.json({ documents: [
        stored("a", "Roads Office", "rural_roads,infrastructure", true),
        stored("b", "Water Office", "water", true),
        stored("c", "Hidden Roads Office", "rural_roads", false),
      ] });
    };
    const { GET } = await import("./route");
    const get = (query: string) => GET(new Request(`https://example.test/api/authorities?${query}`));

    const all = await (await get("state=Bihar&district=Madhubani")).json();
    assert.deepEqual(all.authorities.map((a: { name: string }) => a.name), ["Roads Office", "Water Office"], "inactive entries never appear");
    assert.doesNotMatch(JSON.stringify(all), /synthetic_admin|never public|verified_by|private_note/);

    const roads = await (await get("state=Bihar&district=Madhubani&category=rural_roads")).json();
    assert.deepEqual(roads.authorities.map((a: { name: string }) => a.name), ["Roads Office"]);

    const sent = seenQueries[0];
    assert.ok(sent.some((query) => query.method === "equal" && query.attribute === "active" && query.values?.[0] === true), "asks Appwrite for active entries only");
    assert.ok(sent.some((query) => query.method === "limit" && query.values?.[0] === 50), "result size is bounded");

    for (const bad of ["", "state=Bihar", "district=Madhubani", "state=B&district=Madhubani", "state=Bihar&district=Madhubani&category=Rural%20Roads", "state=%3Cscript%3E&district=Madhubani"]) {
      assert.equal((await get(bad)).status, 400, bad);
    }

    outage = true;
    const failed = await get("state=Bihar&district=Madhubani");
    assert.equal(failed.status, 503);
    assert.doesNotMatch(JSON.stringify(await failed.json()), /Synthetic outage detail/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.APPWRITE_API_KEY;
    else process.env.APPWRITE_API_KEY = originalKey;
  }
});
