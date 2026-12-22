import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";

export const RESET_COOKIE = "barakah-reset";
export const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

export function generateResetCode() {
  return randomInt(1_000_000).toString().padStart(6, "0");
}

export function hashResetCode(id: string, code: string, secret: string) {
  return "code:" + createHmac("sha256", secret).update(`reset:${id}:${code}`).digest("hex");
}

export function generateResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update("grant:" + token).digest("hex");
}

export function resetTokenExpiresAt(now = new Date()): Date {
  return new Date(now.getTime() + RESET_TOKEN_TTL_MS);
}

export function isResetTokenUsable(
  row: { expiresAt: Date; usedAt: Date | null },
  now = new Date()
): boolean {
  return row.usedAt == null && row.expiresAt.getTime() > now.getTime();
}
