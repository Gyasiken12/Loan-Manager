import { getRequestHeader } from "@tanstack/react-start/server";
import postgres from "postgres";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Role } from "./model";

const COOKIE = "plms_session";

export function database() {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not configured.");
  return postgres(url, { max: 10 });
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function readSessionToken() {
  const cookie = getRequestHeader("cookie");
  if (!cookie) return null;
  const match = cookie
    .split(/;\s*/)
    .map((part) => part.split("=", 2))
    .find(([name]) => name === COOKIE);
  return match?.[1] ?? null;
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const actual = scryptSync(password, parts[1], 64);
  const expected = Buffer.from(parts[2], "hex");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}

export function isRole(value: string): value is Role {
  return ["admin", "loan_officer", "loan_manager", "accounts_officer", "management"].includes(
    value,
  );
}

export async function currentUser() {
  const token = readSessionToken();
  if (!token) return null;
  const sql = database();
  const rows = await sql<{ id: string; email: string; role: string }[]>`
    select u.id, u.email, u.role from plms.sessions s
    join plms.users u on u.id = s.user_id
    where s.token_hash = ${hashToken(token)} and s.expires_at > now()
  `;
  await sql.end();
  return rows[0] ? { id: rows[0].id, email: rows[0].email, role: rows[0].role } : null;
}
