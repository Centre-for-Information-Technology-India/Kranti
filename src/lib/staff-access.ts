import { auth, currentUser } from "@clerk/nextjs/server";

import { verifiedPrimaryEmailForAccount } from "@/lib/account-sync";
import { getUserRole } from "@/lib/role-lookup";

export type StaffRole = "admin" | "moderator";

export type StaffAccess =
  | { ok: true; userId: string; role: StaffRole }
  | { ok: false; status: 401 | 403 | 503 };

/**
 * Checks the signed-in account on the server. `adminOnly` limits the route to administrators.
 * A failed account or role lookup is a 503, so an outage never grants or hides access by accident.
 */
export async function requireStaff(options: { adminOnly?: boolean } = {}): Promise<StaffAccess> {
  let userId: string | null;
  try {
    ({ userId } = await auth());
  } catch {
    return { ok: false, status: 503 };
  }
  if (!userId) return { ok: false, status: 401 };

  try {
    const role = await getUserRole(userId, null, undefined, async () => {
      const user = await currentUser();
      if (!user) throw new Error("Clerk user unavailable");
      return verifiedPrimaryEmailForAccount(user, userId);
    });
    if (role === "admin") return { ok: true, userId, role };
    if (role === "moderator" && !options.adminOnly) return { ok: true, userId, role };
    return { ok: false, status: 403 };
  } catch {
    return { ok: false, status: 503 };
  }
}

export function staffDeniedMessage(status: 401 | 403 | 503): string {
  if (status === 401) return "Unauthorized";
  if (status === 403) return "Forbidden";
  return "Unable to check your access. Please try again.";
}
