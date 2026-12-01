import { NextResponse } from "next/server";

import {
  appwriteAuthoritiesCollectionId,
  appwriteDatabaseId,
  listDocuments,
  Query,
} from "@/lib/appwrite";
import { describeAppwriteError } from "@/lib/appwrite-transaction";
import { publicAuthority } from "@/lib/authority";

export const runtime = "nodejs";

const place = /^[\p{L}\p{M}0-9 .,'()\-]{2,100}$/u;
const categoryToken = /^[a-z][a-z_]{1,39}$/;

/**
 * GET /api/authorities?state=Bihar&district=Madhubani&category=rural_roads
 *
 * Public. Returns only entries an administrator has activated, with fixed public fields.
 * If nothing is verified for the place, the list is empty and the page must say so instead of guessing.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = (params.get("state") ?? "").trim();
  const district = (params.get("district") ?? "").trim();
  const category = (params.get("category") ?? "").trim();

  if (!place.test(state) || !place.test(district) || (category && !categoryToken.test(category))) {
    return NextResponse.json({ error: "Give a valid state and district." }, { status: 400 });
  }

  try {
    const response = await listDocuments(appwriteDatabaseId, appwriteAuthoritiesCollectionId, [
      Query.equal("state", [state]),
      Query.equal("district", [district]),
      Query.equal("active", [true]),
      Query.limit(50),
    ]);
    const documents = (response as { documents?: Array<Record<string, unknown>> }).documents ?? [];
    const authorities = documents
      .filter((document) => document.active === true)
      .map(publicAuthority)
      .filter((authority) => !category || authority.categories.includes(category));
    return NextResponse.json({ authorities });
  } catch (error) {
    console.error("Authority lookup failed:", describeAppwriteError(error));
    return NextResponse.json({ error: "We could not load offices right now. Please try again." }, { status: 503 });
  }
}
