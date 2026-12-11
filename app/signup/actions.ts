"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionCookieValue,
  isSessionConfigured,
} from "../../lib/auth.ts";
import { DEMO_MODE } from "../../lib/constants.ts";
import { claimLegacyRows, registerUser } from "../../lib/data/users.ts";

export async function signUp(_prev: string | null, formData: FormData): Promise<string | null> {
  if (DEMO_MODE) return "Sign-up is not needed in demo mode.";
  if (!isSessionConfigured()) {
    return "Sign-up is not configured on this server (missing AUTH_SECRET).";
  }

  const name = formData.get("name");
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
    return "Please fill in your name, email, and password.";
  }

  const res = await registerUser({ name, email, password });
  if ("error" in res) return res.error;

  if (res.user.isAdmin) {
    await claimLegacyRows(res.user.id);
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionCookieValue(res.user.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  redirect("/");
}
