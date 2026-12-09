# Loan Manager

Implement exactly the screenshot and nothing else

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## PostgreSQL

Copy `.env.example` to `.env` and set `DATABASE_URL`, then run:

```sh
bun run db:migrate
bun run dev
```

Customer passport photos can be uploaded as JPEG or PNG files up to 2 MB and are stored in
PostgreSQL.

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to bootstrap the first PostgreSQL staff account.

To reset an administrator password locally, run:

```sh
bun run admin:reset-password
```

The command lists administrator email addresses, prompts for the account to reset, and asks for
the new password twice without displaying it. If no administrator exists, it lists staff accounts
and lets you explicitly promote one. It updates the database configured by `DATABASE_URL` and
revokes existing sessions for that account.

## SMS notifications

Administrators can enable SMS and configure the webhook URL and sender name in Settings. Keep
`SMS_API_KEY` in the server environment; it is never shown in the interface. Until settings are
saved, SMS enablement, webhook URL, and sender name inherit the existing `SMS_ENABLED`,
`SMS_WEBHOOK_URL`, and `SMS_SENDER_NAME` environment values. The app sends JSON containing
`sender`, `to`, and `message` to the configured webhook. Text delivery is also recorded in
`plms.sms_log`.

## Workspace settings

Administrators can configure the currency (GHS, USD, or GBP), interest method (flat full-term or
reducing balance with an annual rate), repayment frequency, loan-term limits, and approval and
release roles in Settings. These defaults apply to new loan applications; existing loans retain
their saved currency, terms, frequency, and workflow roles.

## Staff invitation emails

Before adding staff, set `RESEND_API_KEY` in the server environment. `RESEND_FROM_EMAIL` is
optional and defaults to `onboarding@resend.dev` for testing; use a sender address on a domain
verified with Resend for staff invitations. Set the staff invitation website URL in Settings to
the site staff can reach (the default `http://127.0.0.1:5173` is only suitable for a local setup).
New staff receive a sign-in link and their assigned role; passwords are never emailed and should
be shared separately. If delivery fails after account creation, administrators can resend the
invitation from Staff & access.
