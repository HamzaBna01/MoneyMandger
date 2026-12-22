# Email verification, Google sign-in and password recovery

Add these server-only values to the project's local environment and to the corresponding Vercel environment. Restart the local server or redeploy after changing them. Keep the existing private `AUTH_SECRET` stable.

```dotenv
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""
GMAIL_USER=""
GMAIL_APP_PASSWORD=""
```

## Google

Create a Web application OAuth client in [Google Cloud](https://console.cloud.google.com/auth/clients). Set up the consent screen and add test users while the app is in testing. Register the exact redirect URIs for each environment as described in [Auth.js Google setup](https://authjs.dev/getting-started/providers/google).

- `http://localhost:3000/api/auth/callback/google`
- `https://barakah-money.vercel.app/api/auth/callback/google`

In Google Auth Platform → Clients, open the web client matching `AUTH_GOOGLE_ID`. Add each URL under **Authorized redirect URIs** and save. Set the client ID and secret above. Both are required for Google buttons to appear.

If Google reports `redirect_uri_mismatch`, open [the deployed providers endpoint](https://barakah-money.vercel.app/api/auth/providers) and copy the exact `google.callbackUrl` into the client's authorized redirect URIs. The old `money-mandger.vercel.app` address redirects to the current site. Registering only the old address will fail.

A verified Google identity creates a household on first use. Subsequent logins use its [stable Google subject](https://developers.google.com/identity/openid-connect/openid-connect) and require the same verified email. For an existing Barakah password account, sign in with the password first, open Settings, and choose **Connect Google** with the matching address. If the password was lost, use email recovery first.

## Gmail delivery

1. Choose the Gmail address that will send codes. Recipients see this address, so prefer a dedicated Barakah account for public use.
2. Turn on 2-Step Verification and create a [Google app password](https://myaccount.google.com/apppasswords) named Barakah.
3. Set `GMAIL_USER` to the full sender address and `GMAIL_APP_PASSWORD` to the generated app password. Spaces between groups are accepted. Keep both server-side. Never use your regular Google password.
4. Deploy the updated app with these variables in the Production environment. Request a code for a test Barakah account and check its inbox and spam folder.

The server uses [Nodemailer over TLS](https://nodemailer.com/smtp) to send via `smtp.gmail.com` on port 465. No custom domain is needed. Gmail delivery and Google sign-in are independent. Google [revokes app passwords](https://support.google.com/accounts/answer/185833) when you change your Google account password. If this happens, generate a replacement, update the environment variable and redeploy.

The app imports Nodemailer as `gmail-mailer` for its own SMTP transport. The pinned Auth.js packages declare an optional Nodemailer 7 peer for their email provider. Barakah uses only Google and credentials through Auth.js, so the pnpm peer rules allow Nodemailer 11 for these two package versions. Recheck those rules when updating Auth.js.

A reset code lasts 10 minutes. A new request invalidates earlier codes and grants. There are five guesses per code, a one-minute wait between sends and a maximum of five sends per account per hour. A successful verification opens a ten-minute single-use reset session. The new password is for Barakah only, including when a Google user sets their first local password. Old sessions lose access to household data.

## Email and password signup

The browser keeps the name and password in memory while it requests a code for the email address. Refreshing the page starts a new signup. The server stores keyed digests and verification metadata in `SignupCode`. It consumes the code and creates the user, household, owner membership and default categories in one transaction. Existing users keep their accounts. Verified Google signups skip the email code.

Signup codes expire after 10 minutes or five failed guesses. A new code replaces the previous one. Sends are limited to one per minute and five per hour per address, plus 20 per hour per source IP on Vercel. The next signup request removes records older than an hour. Signup and password reset codes are separate.

## Database

Production Vercel builds already run `prisma migrate deploy` before generating the PostgreSQL client. The new migration adds nullable `User.googleSub`, a unique index, `User.authVersion` and `PasswordResetToken.attempts`. Existing records need no backfill.

For another existing local MySQL installation, apply the following once if the columns are missing, then restart with `npm run dev`. Stop other Next.js processes for this project first if Windows locks the Prisma engine.

```sql
ALTER TABLE User
  ADD COLUMN googleSub VARCHAR(191) CHARACTER SET ascii COLLATE ascii_bin NULL,
  ADD UNIQUE INDEX User_googleSub_key (googleSub),
  ADD COLUMN authVersion INT NOT NULL DEFAULT 0;
ALTER TABLE PasswordResetToken ADD COLUMN attempts INT NOT NULL DEFAULT 0;
```

For an existing local MySQL installation, also create the signup table once. The production PostgreSQL migration runs through the same Vercel build as the other migrations.

```sql
CREATE TABLE IF NOT EXISTS SignupCode (
  id VARCHAR(191) PRIMARY KEY,
  emailKey VARCHAR(191) NOT NULL,
  sourceKey VARCHAR(191),
  codeHash VARCHAR(191) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expiresAt DATETIME(3) NOT NULL,
  usedAt DATETIME(3),
  INDEX SignupCode_emailKey_createdAt_idx (emailKey, createdAt),
  INDEX SignupCode_sourceKey_createdAt_idx (sourceKey, createdAt),
  INDEX SignupCode_createdAt_idx (createdAt)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## Local checks

Run the integration test against local `barakah_dev` only. It mocks email and Google identity claims, creates temporary households, and cleans them up.

```powershell
$env:BARAKAH_AUTH_TEST = "1"
node --env-file=.env --import tsx --test src/lib/__tests__/auth-integration.test.ts src/lib/__tests__/password-reset.test.ts
```

With live credentials, test the Google consent redirect, repeat login, and delivery to a test inbox before opening signups.
