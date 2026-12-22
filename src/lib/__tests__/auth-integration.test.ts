import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import nodemailer, { type SMTPTransportOptions, type SendMailOptions } from "gmail-mailer";
import bcrypt from "bcryptjs";
import { prisma } from "../prisma";
import { createHouseholdOwner, googleUser, sessionUser } from "../auth-users";
import { redeemResetGrant, resetConfigured, sendResetCode, verifyResetCode } from "../reset-service";

// Opt in only on the local development database. No provider calls leave this process.
test("Google identities and one-time email recovery", {
  skip: process.env.BARAKAH_AUTH_TEST !== "1",
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/barakah_dev");
  const mail: string[] = [];
  const original = { ...process.env };
  process.env.AUTH_SECRET = randomUUID();
  process.env.GMAIL_USER = "sender@example.invalid";
  process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
  const users: string[] = [];
  const households: string[] = [];
  const email = randomUUID() + "@example.invalid";
  const profile = { sub: randomUUID(), email, email_verified: true, name: "Test Owner" };
  // Exercise the real MIME composer without ever connecting to Gmail.
  const spool = nodemailer.createTransport({ streamTransport: true, buffer: true });
  let failDelivery = false;
  t.mock.method(nodemailer, "createTransport", (options: SMTPTransportOptions) => {
    assert.equal(options.host, "smtp.gmail.com");
    assert.equal(options.port, 465);
    assert.equal(options.secure, true);
    assert.deepEqual(options.auth, { user: "sender@example.invalid", pass: "abcdefghijklmnop" });
    return {
      async sendMail(message: SendMailOptions) {
        if (failDelivery) throw new Error("Simulated SMTP failure");
        const result = await spool.sendMail(message);
        assert.equal(result.envelope.from, "sender@example.invalid");
        assert.deepEqual(result.envelope.to, [email]);
        assert.match(String(message.subject), /Barakah/);
        const code = String(message.text).match(/\b[0-9]{6}\b/)?.[0];
        assert.ok(code);
        mail.push(code);
      },
    };
  });
  try {
    assert.equal(resetConfigured(), true);
    process.env.GMAIL_APP_PASSWORD = "   ";
    assert.equal(resetConfigured(), false);
    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    assert.equal(await googleUser({ ...profile, email_verified: false }, profile.sub, "en"), null);
    assert.equal(await googleUser(profile, "different", "en"), null);
    const owner = await googleUser(profile, profile.sub, "fr");
    assert.ok(owner && typeof owner !== "string");
    users.push(owner.id);
    households.push(owner.memberships[0].householdId);
    assert.equal(sessionUser(owner).role, "OWNER");
    assert.equal(owner.passwordHash, null);
    assert.ok(await prisma.category.count({ where: { householdId: households[0] } }));
    const repeat = await googleUser(profile, profile.sub, "en");
    assert.ok(repeat && typeof repeat !== "string");
    assert.equal(repeat.id, owner.id);
    assert.equal(repeat.locale, "fr");

    const local = await createHouseholdOwner({
      name: "Existing", email: randomUUID() + "@example.invalid", locale: "en",
      passwordHash: await bcrypt.hash(randomUUID(), 4),
    });
    users.push(local.id);
    households.push(local.memberships[0].householdId);
    const second = { ...profile, sub: randomUUID(), email: local.email };
    assert.equal(await googleUser(second, second.sub, "en"), "link-required");
    assert.equal(await googleUser(second, second.sub, "en", owner), null);
    const linked = await googleUser(second, second.sub, "en", local);
    assert.ok(linked && typeof linked !== "string");
    assert.equal(linked.id, local.id);
    assert.equal(linked.memberships[0].householdId, households[1]);

    await sendResetCode(randomUUID() + "@example.invalid");
    assert.equal(mail.length, 0);
    await sendResetCode(email);
    await sendResetCode(email);
    assert.equal(mail.length, 1);
    const wrong = mail[0] === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++) assert.equal(await verifyResetCode(email, wrong), null);
    assert.equal(await verifyResetCode(email, mail[0]), null);
    const age = () => prisma.passwordResetToken.updateMany({
      where: { userId: owner.id }, data: { createdAt: new Date(Date.now() - 61000) },
    });
    await age();
    await sendResetCode(email);
    await prisma.passwordResetToken.updateMany({
      where: { userId: owner.id }, data: { expiresAt: new Date(0) },
    });
    assert.equal(await verifyResetCode(email, mail[1]), null);
    await age();
    await sendResetCode(email);
    assert.equal(mail.length, 3);
    assert.equal(await verifyResetCode(local.email, mail[2]), null);
    assert.equal(await redeemResetGrant(mail[2], randomUUID()), false);
    const grants = await Promise.all([verifyResetCode(email, mail[2]), verifyResetCode(email, mail[2])]);
    const grant = grants.find(Boolean);
    assert.ok(grant);
    assert.equal(grants.filter(Boolean).length, 1);
    const password = randomUUID();
    const results = await Promise.all([redeemResetGrant(grant, password), redeemResetGrant(grant, password)]);
    assert.equal(results.filter(Boolean).length, 1);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
    assert.equal(saved.authVersion, 1);
    assert.ok(await bcrypt.compare(password, saved.passwordHash!));

    await age();
    failDelivery = true;
    const errors = t.mock.method(console, "error", () => {});
    await sendResetCode(email);
    assert.equal(errors.mock.callCount(), 1);
    assert.equal(await prisma.passwordResetToken.count({
      where: { userId: owner.id, usedAt: null },
    }), 0);
    await sendResetCode(email);
    assert.equal(errors.mock.callCount(), 1, "failed delivery still respects the cooldown");
  } finally {
    for (const key of ["AUTH_SECRET", "GMAIL_USER", "GMAIL_APP_PASSWORD"]) {
      if (original[key] == null) delete process.env[key];
      else process.env[key] = original[key];
    }
    await prisma.household.deleteMany({ where: { id: { in: households } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.$disconnect();
  }
});
