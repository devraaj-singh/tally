import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_MODE, DEMO_USER_ID } from "./constants.ts";
import { SESSION_COOKIE, getSessionUserId } from "./auth.ts";

/**
 * Returns the authenticated user's UUID, or DEMO_USER_ID in local DEMO_MODE.
 * Returns null if not authenticated. Server actions should check this and return
 * `{ error: "Not authorized" }` when null.
 */
export async function getUserId(): Promise<string | null> {
  if (DEMO_MODE) return DEMO_USER_ID;
  const store = await cookies();
  return getSessionUserId(store.get(SESSION_COOKIE)?.value);
}

/**
 * Returns the authenticated user's UUID or redirects to /login.
 * Use in Server Components under app/(app)/.
 */
export async function requireUserId(): Promise<string> {
  const uid = await getUserId();
  if (!uid) redirect("/login");
  return uid;
}
