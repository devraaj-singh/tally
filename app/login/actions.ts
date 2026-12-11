"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionCookieValue,
  isSessionConfigured,
} from "../../lib/auth.ts";
import { authenticate } from "../../lib/data/users.ts";

// Shape required by React's useActionState: (previousState, formData).
// Returns an error string on failure; never throws for bad credentials.
export async function signIn(_prev: string | null, formData: FormData): Promise<string | null> {
  if (!isSessionConfigured()) {
    return "Sign-in is not configured on this server.";
  }

  const email = formData.get("email") ?? formData.get("username");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string") {
    return "Invalid email or password.";
  }

  const user = await authenticate(email, password);
  if (!user) {
    // Small fixed delay to slow down brute-force guessing on the public URL.
    await new Promise((resolve) => setTimeout(resolve, 400));
    return "Invalid email or password.";
  }

  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionCookieValue(user.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  // redirect() throws NEXT_REDIRECT internally, so it must stay outside any try/catch.
  redirect("/");
}
