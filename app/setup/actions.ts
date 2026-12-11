"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionCookieValue,
  isAuthConfigured,
  verifyPassword,
} from "../../lib/auth.ts";
import { DEMO_MODE } from "../../lib/constants.ts";
import { claimLegacyRows, createFirstAdmin, updateProfile } from "../../lib/data/users.ts";

export async function completeSetup(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  if (DEMO_MODE) return "Setup is not available in demo mode.";
  if (!isAuthConfigured()) return "Setup is not configured on this server.";

  const setupPassword = formData.get("setupPassword");
  const username = formData.get("username");
  const displayName = formData.get("displayName");
  const password = formData.get("password");

  if (
    typeof setupPassword !== "string" ||
    typeof username !== "string" ||
    typeof password !== "string"
  ) {
    return "Fill in all required fields.";
  }

  if (!verifyPassword(setupPassword)) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return "Incorrect site setup password.";
  }

  const created = await createFirstAdmin({ username, password });
  if ("error" in created) return created.error;

  await claimLegacyRows(created.user.id);
  if (typeof displayName === "string" && displayName.trim()) {
    await updateProfile(created.user.id, { displayName: displayName.trim() });
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionCookieValue(created.user.id), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  redirect("/");
}
