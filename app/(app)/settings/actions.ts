"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "../../../lib/auth.ts";
import { DEMO_MODE } from "../../../lib/constants.ts";
import { getUserId } from "../../../lib/current-user.ts";
import {
  changePassword,
  createUser,
  getUserById,
  updateProfile,
} from "../../../lib/data/users.ts";

export type SettingsActionState = { error?: string; ok?: string } | null;

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function saveProfile(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await updateProfile(userId, {
      displayName: str(formData.get("displayName")),
      email: str(formData.get("email")),
      avatarEmoji: str(formData.get("avatarEmoji")),
      paymentHandle: str(formData.get("paymentHandle")),
      currency: str(formData.get("currency")) || undefined,
      theme: str(formData.get("theme")) || undefined,
    });
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not save profile. Try again." };
  }
  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/groups");
  revalidatePath("/receipt");
  return { ok: "Profile & preferences saved." };
}

export async function updateOwnPassword(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  if (DEMO_MODE) return { error: "Password cannot be changed in demo mode." };
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  try {
    const res = await changePassword(
      userId,
      str(formData.get("currentPassword")),
      str(formData.get("newPassword")),
    );
    if ("error" in res) return { error: res.error };
  } catch {
    return { error: "Could not update password. Try again." };
  }
  return { ok: "Password updated." };
}

export async function addUserAccount(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  if (DEMO_MODE) return { error: "User management is unavailable in demo mode." };
  const userId = await getUserId();
  if (!userId) return { error: "Not authorized" };

  const actor = await getUserById(userId);
  if (!actor?.isAdmin) return { error: "Only admins can create user accounts." };

  const username = str(formData.get("username"));
  const password = str(formData.get("password"));
  const displayName = str(formData.get("displayName")).trim();

  try {
    const created = await createUser({ username, password, isAdmin: false });
    if ("error" in created) return { error: created.error };
    if (displayName) {
      await updateProfile(created.user.id, { displayName });
    }
  } catch {
    return { error: "Could not create user. Try again." };
  }
  revalidatePath("/settings");
  return { ok: `Created account @${username.trim().toLowerCase()}.` };
}

export async function signOut(): Promise<void> {
  // Intentionally skips auth check: it only clears the caller's own session cookie.
  // Demo mode has no real session to clear.
  if (DEMO_MODE) redirect("/");
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
  redirect("/login");
}
