import { randomInt } from "node:crypto";
import nodemailer from "gmail-mailer";

export const MAX_CODE_ATTEMPTS = 5;
export const CODE_LIFETIME_MS = 10 * 60 * 1000;

export function generateEmailCode() {
  return randomInt(1_000_000).toString().padStart(6, "0");
}

function gmailCredentials() {
  const user = process.env.GMAIL_USER?.trim();
  // Google displays app passwords in groups of four characters.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  return user && pass ? { user, pass } : null;
}

export function emailCodesConfigured() {
  return Boolean(process.env.AUTH_SECRET && gmailCredentials());
}

export async function sendCodeEmail(email: string, subject: string, text: string) {
  const auth = gmailCredentials();
  if (!auth) throw new Error("Gmail is not configured");
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transport.sendMail({
    from: { name: "Barakah", address: auth.user },
    to: { name: "", address: email },
    subject,
    text,
  });
}
