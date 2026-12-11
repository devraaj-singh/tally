import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  verifyPassword,
  createSessionCookieValue,
  getSessionUserId,
  isValidSession,
} from "./auth.ts";

const PASSWORD = "correct horse battery";
const SECRET = "test-auth-secret-0123456789";
const UID = "11111111-1111-4111-8111-111111111111";

const saved = { APP_PASSWORD: process.env.APP_PASSWORD, AUTH_SECRET: process.env.AUTH_SECRET };

beforeEach(() => {
  process.env.APP_PASSWORD = PASSWORD;
  process.env.AUTH_SECRET = SECRET;
});

afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

test("isValidSession and getSessionUserId accept a value produced by createSessionCookieValue", async () => {
  const cookie = await createSessionCookieValue(UID);
  assert.equal(await isValidSession(cookie), true);
  assert.equal(await getSessionUserId(cookie), UID);
});

test("isValidSession rejects empty and missing values", async () => {
  assert.equal(await isValidSession(""), false);
  assert.equal(await isValidSession(undefined), false);
  assert.equal(await getSessionUserId(undefined), null);
});

test("isValidSession rejects garbage", async () => {
  assert.equal(await isValidSession("garbage.sig"), false);
  assert.equal(await isValidSession("garbage"), false);
  assert.equal(await isValidSession("a.b.c"), false);
});

test("isValidSession rejects a value signed with a different secret", async () => {
  process.env.AUTH_SECRET = "some-other-secret";
  const foreign = await createSessionCookieValue(UID);
  process.env.AUTH_SECRET = SECRET;
  assert.equal(await isValidSession(foreign), false);
  assert.equal(await getSessionUserId(foreign), null);
});

test("isValidSession rejects a tampered payload", async () => {
  const cookie = await createSessionCookieValue(UID);
  const [, sig] = cookie.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ uid: UID, exp: Date.now() + 1e12 })).toString(
    "base64url",
  );
  assert.equal(await isValidSession(`${forgedPayload}.${sig}`), false);
});

test("getSessionUserId rejects signed cookies without uid or with non-UUID uid", async () => {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  async function sign(obj: object) {
    const payload = Buffer.from(JSON.stringify(obj)).toString("base64url");
    const sig = Buffer.from(
      await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)),
    ).toString("base64url");
    return `${payload}.${sig}`;
  }
  const legacy = await sign({ exp: Date.now() + 60_000 });
  const badUid = await sign({ uid: "not-a-uuid", exp: Date.now() + 60_000 });
  assert.equal(await getSessionUserId(legacy), null);
  assert.equal(await isValidSession(legacy), false);
  assert.equal(await getSessionUserId(badUid), null);
  assert.equal(await isValidSession(badUid), false);
});

test("isValidSession rejects an expired session", async () => {
  const realNow = Date.now;
  Date.now = () => realNow() - 31 * 24 * 60 * 60 * 1000;
  let cookie: string;
  try {
    cookie = await createSessionCookieValue(UID);
  } finally {
    Date.now = realNow;
  }
  assert.equal(await isValidSession(cookie), false);
  assert.equal(await getSessionUserId(cookie), null);
});

test("isValidSession fails closed when AUTH_SECRET is unset", async () => {
  const cookie = await createSessionCookieValue(UID);
  delete process.env.AUTH_SECRET;
  assert.equal(await isValidSession(cookie), false);
});

test("createSessionCookieValue throws when AUTH_SECRET is unset or userId is invalid", async () => {
  await assert.rejects(createSessionCookieValue("not-a-uuid"));
  delete process.env.AUTH_SECRET;
  await assert.rejects(createSessionCookieValue(UID));
});

test("verifyPassword matches only the correct APP_PASSWORD", () => {
  assert.equal(verifyPassword(PASSWORD), true);
  for (const bad of ["", "wrong", PASSWORD + " ", PASSWORD.toUpperCase(), PASSWORD.slice(1)]) {
    assert.equal(verifyPassword(bad), false, `expected false for "${bad}"`);
  }
});

test("verifyPassword rejects everything when APP_PASSWORD is unset", () => {
  delete process.env.APP_PASSWORD;
  assert.equal(verifyPassword(""), false);
  assert.equal(verifyPassword("anything"), false);
});
