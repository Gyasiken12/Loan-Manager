# Security review

## Scope

Review of authentication and sessions, server-function authorization, SQL access,
repayment integrity, uploads, SMS/email integrations, and configuration. This is
a source review, not a penetration test or deployment review.

## Findings

### Medium: Repayment dates are not validated server-side

**Location:** `src/lib/plms/loans.functions.ts` (repayment handler, lines 127-183)

The server validates that the repayment date is a string and stores it as a SQL
date, but does not check that it is on or after the loan's disbursement date and
not in the future. The client checks these bounds, but an authenticated accounts
officer can call the server function directly and bypass client validation.
This can create inaccurate repayment chronology and reports.

**Remediation:** Validate the date on the server against the loan's
`disbursed_at` date and the server's current date; reject malformed or
out-of-range values before writing.

### Medium: Concurrent repayments can exceed the loan balance

**Location:** `src/lib/plms/loans.functions.ts` (repayment handler, lines 165-189)

The handler reads the loan's outstanding balance and checks the requested
payment before starting a transaction. The transaction then inserts the
repayment and increments `paid` without locking the loan row or atomically
checking the remaining balance. Concurrent requests can both pass the original
check and collectively record more than the amount due.

**Remediation:** Lock the loan row and validate the balance inside the
transaction, or perform a conditional atomic update that rejects a payment
which would exceed `total_due`.

## Security controls observed

- Passwords are hashed with scrypt.
- Session tokens are random; only token hashes are stored in the database.
- Session cookies are HttpOnly and SameSite=Lax, and Secure in production.
- Server functions check authentication and relevant staff roles.
- SQL queries use parameterized values.
- Customer image uploads validate size, MIME type, and file signature.
- SMS credentials are read from server environment variables; email values are
  escaped before rendering.
- Server-function CSRF middleware is configured in `src/start.ts`.

These observations are not a guarantee that the controls are sufficient in
every deployment configuration.

## Non-security follow-ups

- The `plms.activity` table exists, but the reviewed customer, loan, and
  repayment operations do not write business events to it. This is an
  accountability and operations gap, not a confirmed exploitable vulnerability.
- `drizzle/schema.ts` is empty while the database is defined through SQL
  migrations and accessed with raw SQL. This is a schema-maintenance concern,
  not a security finding.

## Recommended verification

Add focused tests for invalid repayment dates, concurrent payments against a
single remaining balance, role restrictions on server functions, and upload
validation. Re-review after remediation and before deploying with real
customer data.
