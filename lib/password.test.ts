import { test } from "node:test";
import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { hashPassword, verifyPasswordHash, validatePasswordRules, PASSWORD_MAX_LENGTH } from "./password.ts";

/** Builds a stored hash with explicit scrypt parameters (the format hashPassword emits). */
function storedWith(password: string, n: number, r: number, p: number) {
  const salt = Buffer.alloc(16, 7);
  const key = scryptSync(password, salt, 64, { N: n, r, p, maxmem: 1024 * 1024 * 1024 });
  return ["scrypt", n, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

test("hash then verify succeeds, and the format is self-describing", async () => {
  const stored = await hashPassword("correct horse battery");
  assert.match(stored, /^scrypt\$16384\$8\$1\$[A-Za-z0-9+/]+=*\$[A-Za-z0-9+/]+=*$/);
  assert.equal(await verifyPasswordHash("correct horse battery", stored), true);
});

test("wrong password is rejected", async () => {
  const stored = await hashPassword("correct horse battery");
  assert.equal(await verifyPasswordHash("correct horse batterz", stored), false);
  assert.equal(await verifyPasswordHash("", stored), false);
});

test("two hashes of the same password differ (random salt) but both verify", async () => {
  const a = await hashPassword("same-password-1");
  const b = await hashPassword("same-password-1");
  assert.notEqual(a, b);
  assert.equal(await verifyPasswordHash("same-password-1", a), true);
  assert.equal(await verifyPasswordHash("same-password-1", b), true);
});

test("tampered stored hash is rejected", async () => {
  const stored = await hashPassword("tamper-me-please");
  const parts = stored.split("$");
  const flip = (s: string) => (s[0] === "A" ? "B" : "A") + s.slice(1);

  // Flip the first char of the hash (always carries 6 significant bits).
  const badHash = [...parts.slice(0, 5), flip(parts[5])].join("$");
  assert.equal(await verifyPasswordHash("tamper-me-please", badHash), false);

  // Flip the salt.
  const badSalt = [...parts.slice(0, 4), flip(parts[4]), parts[5]].join("$");
  assert.equal(await verifyPasswordHash("tamper-me-please", badSalt), false);

  // Truncate the hash (length mismatch must not throw from timingSafeEqual).
  const short = [...parts.slice(0, 5), parts[5].slice(0, 20)].join("$");
  assert.equal(await verifyPasswordHash("tamper-me-please", short), false);
});

test("null, undefined and malformed stored values return false without throwing", async () => {
  const malformed = [
    null,
    undefined,
    "",
    "!",
    "plaintext",
    "scrypt$",
    "scrypt$16384$8$1$$",
    "scrypt$16384$8$1$AAAA",
    "scrypt$abc$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "scrypt$16385$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", // N not a power of 2
    "scrypt$1073741824$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", // absurd N (memory DoS)
    "bcrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=$extra",
  ];
  for (const stored of malformed) {
    assert.equal(await verifyPasswordHash("whatever-password", stored), false, String(stored));
  }
});

test("missing/malformed stored hash still does real scrypt work (no timing oracle)", async () => {
  const real = await hashPassword("timing-check-pw");
  // Minimum of several runs: robust against scheduler noise and the cold first call.
  const time = async (stored: string | null) => {
    const runs: number[] = [];
    for (let i = 0; i < 3; i++) {
      const t0 = process.hrtime.bigint();
      await verifyPasswordHash("timing-check-pw-x", stored);
      runs.push(Number(process.hrtime.bigint() - t0) / 1e6);
    }
    return Math.min(...runs);
  };
  const realMs = await time(real);
  const missingMs = await time(null);
  const malformedMs = await time("!");
  // A skipped scrypt would cost well under 1ms; real scrypt N=16384 costs tens of ms.
  assert.ok(missingMs > realMs * 0.5, `null path too fast: ${missingMs}ms vs ${realMs}ms`);
  assert.ok(malformedMs > realMs * 0.5, `malformed path too fast: ${malformedMs}ms vs ${realMs}ms`);
});

test("non-string passwords are rejected without throwing", async () => {
  const stored = await hashPassword("a-real-password");
  for (const bad of [undefined, null, 12345678, {}]) {
    assert.equal(await verifyPasswordHash(bad as unknown as string, stored), false);
    assert.equal(await verifyPasswordHash(bad as unknown as string, null), false);
  }
});

test("parameters are read from the stored string, within a memory cap", async () => {
  // Stronger-than-default params (32 MiB) still verify: they are honoured, not assumed.
  const ok = storedWith("param-honoured-pw", 32768, 8, 1);
  assert.equal(await verifyPasswordHash("param-honoured-pw", ok), true);
  assert.equal(await verifyPasswordHash("param-honoured-px", ok), false);

  // A row asking for ~134 MiB (N=65536, r=16) is rejected even with the RIGHT password:
  // a corrupt or hostile stored value must not make the server allocate that much.
  const huge = storedWith("param-honoured-pw", 65536, 16, 1);
  assert.equal(await verifyPasswordHash("param-honoured-pw", huge), false);
});

test("the same visible password verifies whether it is composed or decomposed (NFC)", async () => {
  const composed = "caf\u00e9-pass-\u00f1"; // e-acute and n-tilde as single code points
  const decomposed = "cafe\u0301-pass-n\u0303"; // e + combining acute, n + combining tilde
  assert.notEqual(composed, decomposed);
  assert.equal(composed.normalize("NFC"), decomposed.normalize("NFC"));

  const fromComposed = await hashPassword(composed);
  const fromDecomposed = await hashPassword(decomposed);
  for (const stored of [fromComposed, fromDecomposed]) {
    assert.equal(await verifyPasswordHash(composed, stored), true);
    assert.equal(await verifyPasswordHash(decomposed, stored), true);
  }
  // Normalizing must not make different passwords equal.
  assert.equal(await verifyPasswordHash("cafe-pass-n-", fromComposed), false);
});

test("passwords longer than the maximum are rejected without hashing the full value", async () => {
  // A hash made from a 200-char value (hashPassword trusts its caller) must NOT be
  // matched by that same 200-char value: over-length input is refused, not derived.
  const long = "a".repeat(200);
  const stored = await hashPassword(long);
  assert.equal(await verifyPasswordHash(long, stored), false);
  // Exactly at the limit still works; one over does not (even if the stored hash is for it).
  const atLimit = "b".repeat(PASSWORD_MAX_LENGTH);
  assert.equal(await verifyPasswordHash(atLimit, await hashPassword(atLimit)), true);
  const over = "b".repeat(PASSWORD_MAX_LENGTH + 1);
  assert.equal(await verifyPasswordHash(over, await hashPassword(over)), false);
  // A huge input is refused quickly and without throwing.
  const t0 = process.hrtime.bigint();
  assert.equal(await verifyPasswordHash("x".repeat(5_000_000), stored), false);
  assert.equal(await verifyPasswordHash("x".repeat(5_000_000), null), false);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  assert.ok(ms < 5000, `huge inputs took ${ms}ms`);
});

test("length rules apply to the NFC-normalized password", () => {
  // 5 visible characters written decomposed are 10 UTF-16 units but only 5 once normalized.
  assert.equal(typeof validatePasswordRules("e\u0301".repeat(5)), "string");
  // 100 decomposed characters are 200 units raw, 100 normalized: acceptable.
  assert.equal(validatePasswordRules("e\u0301".repeat(100)), null);
  // Too long even after normalizing; and a very large input is refused cheaply.
  assert.equal(typeof validatePasswordRules("e\u0301".repeat(200)), "string");
  assert.equal(typeof validatePasswordRules("a".repeat(5_000_000)), "string");
});

test("validatePasswordRules enforces 8..128 characters", () => {
  assert.equal(typeof validatePasswordRules("1234567"), "string"); // 7 -> error
  assert.equal(validatePasswordRules("12345678"), null); // 8 -> ok
  assert.equal(validatePasswordRules("a".repeat(128)), null); // 128 -> ok
  assert.equal(typeof validatePasswordRules("a".repeat(129)), "string"); // 129 -> error
  assert.equal(typeof validatePasswordRules(""), "string");
});
