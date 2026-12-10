// SERVER ONLY (Node runtime). Uses node:crypto scrypt, so it must never be imported
// by middleware (Edge) or by lib/auth.ts (Web-Crypto only). lib/auth.ts already
// exports `verifyPassword` for the legacy site password; the names here are
// deliberately different (`verifyPasswordHash`).
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

// Raw input longer than this cannot be a valid password even after NFC normalization:
// composing shrinks text only a little (at most a few code points become one), nowhere
// near 8x. Such input is refused without being normalized or hashed, so a huge value
// never reaches either.
const RAW_INPUT_CAP = PASSWORD_MAX_LENGTH * 8;

/**
 * Unicode NFC, applied before every length rule and every derivation, so the same
 * visible password hashes the same whether the keyboard/OS produced it composed
 * ("\u00e9") or decomposed ("e\u0301"). Callers must pass inputs <= RAW_INPUT_CAP.
 */
function normalizePassword(password: string): string {
  return password.normalize("NFC");
}

// Stored format: scrypt$N$r$p$<saltB64>$<hashB64>. Parameters are read back from
// the string, so they can be raised later without invalidating existing hashes.
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SALT_BYTES = 16;
const KEY_BYTES = 64;

// Sanity bounds applied when parsing a stored hash, so a corrupt/hostile value cannot
// make us allocate huge memory or loop for ages. scrypt needs about 128 * N * r bytes
// (the defaults above use 16 MiB); anything over 64 MiB is treated as malformed.
const MAX_SCRYPT_BYTES = 64 * 1024 * 1024;
const MAX_R = 32;
const MAX_P = 4;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  keyLen: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // Async scrypt runs on the libuv threadpool, so it does not block the event loop.
    // maxmem is raised above Node's 32MiB default only as far as these params need.
    scrypt(password, salt, keyLen, { N: n, r, p, maxmem: 256 * n * r }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

/** Strict base64: rejects anything that does not round-trip (Node's decoder is lenient). */
function decodeB64(s: string): Buffer | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  const buf = Buffer.from(s, "base64");
  return buf.toString("base64") === s ? buf : null;
}

type Parsed = { n: number; r: number; p: number; salt: Buffer; hash: Buffer };

function parseStored(stored: string | null | undefined): Parsed | null {
  if (typeof stored !== "string") return null;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [n, r, p] = [parts[1], parts[2], parts[3]].map((x) => (/^[1-9]\d{0,9}$/.test(x) ? Number(x) : NaN));
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
  if (r > MAX_R || p > MAX_P) return null;
  // Memory cap first: it also keeps n small enough (< 2^31) for the bitwise check below.
  if (128 * n * r > MAX_SCRYPT_BYTES) return null;
  if (n < 2 || (n & (n - 1)) !== 0) return null; // power of two
  const salt = decodeB64(parts[4]);
  const hash = decodeB64(parts[5]);
  if (!salt || salt.length < 8 || salt.length > 64) return null;
  if (!hash || hash.length < 16 || hash.length > 128) return null;
  return { n, r, p, salt, hash };
}

/** Hash a password (NFC-normalized) with a fresh random salt. Callers validate the rules first. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(normalizePassword(password), salt, SCRYPT_N, SCRYPT_R, SCRYPT_P, KEY_BYTES);
  return ["scrypt", SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString("base64"), key.toString("base64")].join("$");
}

// Fixed salt for the equal-work path below (the result is discarded, so it need not be secret).
const DUMMY_SALT = Buffer.alloc(SALT_BYTES, 0x5a);

/**
 * True only if `password` matches `stored`. When `stored` is null/undefined/malformed
 * (unknown username, the demo user's "!" hash, a corrupted row) it still performs a
 * full scrypt derivation and returns false, so login timing does not reveal which
 * usernames exist. The password is NFC-normalized first. One longer than
 * PASSWORD_MAX_LENGTH can never be valid: it gets the same dummy derivation, on a
 * truncated copy, and false, so scrypt never hashes an attacker-sized input.
 */
export async function verifyPasswordHash(
  password: string,
  stored: string | null | undefined,
): Promise<boolean> {
  // `password` is not a string only if a caller cast away the type (e.g. a missing
  // form field); treat it as a failed login rather than letting scrypt throw.
  let pw = "";
  let tooLong = false;
  if (typeof password === "string") {
    if (password.length > RAW_INPUT_CAP) {
      tooLong = true;
      pw = password.slice(0, PASSWORD_MAX_LENGTH);
    } else {
      pw = normalizePassword(password);
      if (pw.length > PASSWORD_MAX_LENGTH) {
        tooLong = true;
        pw = pw.slice(0, PASSWORD_MAX_LENGTH);
      }
    }
  }
  const parsed = typeof password === "string" && !tooLong ? parseStored(stored) : null;
  if (!parsed) {
    await derive(pw, DUMMY_SALT, SCRYPT_N, SCRYPT_R, SCRYPT_P, KEY_BYTES);
    return false;
  }
  try {
    const key = await derive(pw, parsed.salt, parsed.n, parsed.r, parsed.p, parsed.hash.length);
    // Same length by construction (keyLen = stored hash length), as timingSafeEqual requires.
    return timingSafeEqual(key, parsed.hash);
  } catch {
    return false;
  }
}

/**
 * Returns a user-facing error message, or null if the password is acceptable. Length is
 * measured on the NFC-normalized form, the same form that is hashed.
 */
export function validatePasswordRules(password: string): string | null {
  if (typeof password !== "string") return "Enter a password.";
  // .length (UTF-16 units) matches what the browser's minLength/maxLength attributes count.
  // A huge input is rejected before normalizing it.
  const length = password.length > RAW_INPUT_CAP ? password.length : normalizePassword(password).length;
  if (length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  }
  return null;
}
