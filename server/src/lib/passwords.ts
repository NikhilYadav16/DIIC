import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 2 ** 15, r = 8, p = 1, KEY = 32;
const scrypt = (password: string, salt: Buffer, o: ScryptOptions) =>
  new Promise<Buffer>((ok, no) => scryptCb(password.normalize(), salt, KEY, { ...o, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, n, rr, pp, salt, key] = stored.split("$");
  const expected = Buffer.from(key ?? "", "base64");
  const actual = await scrypt(password, Buffer.from(salt ?? "", "base64"), { N: Number(n), r: Number(rr), p: Number(pp) });
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Compared against when the email is unknown, so both cases take the same time. */
export const decoyHash = hashPassword(randomBytes(24).toString("hex"));
