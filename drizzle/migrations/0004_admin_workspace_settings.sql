ALTER TABLE plms.loans
  ALTER COLUMN total_due DROP EXPRESSION;

ALTER TABLE plms.loans
  ADD COLUMN currency_code text NOT NULL DEFAULT 'GHS'
    CHECK (currency_code IN ('GHS', 'USD', 'GBP')),
  ADD COLUMN interest_method text NOT NULL DEFAULT 'flat'
    CHECK (interest_method IN ('flat', 'reducing_balance')),
  ADD COLUMN repayment_frequency text NOT NULL DEFAULT 'monthly'
    CHECK (repayment_frequency IN ('monthly', 'biweekly', 'weekly')),
  ADD COLUMN approval_role plms.app_role NOT NULL DEFAULT 'loan_manager'
    CHECK (approval_role IN ('loan_manager', 'management')),
  ADD COLUMN release_role plms.app_role NOT NULL DEFAULT 'accounts_officer'
    CHECK (release_role IN ('accounts_officer', 'management'));

CREATE TABLE plms.workspace_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  currency_code text NOT NULL DEFAULT 'GHS'
    CHECK (currency_code IN ('GHS', 'USD', 'GBP')),
  interest_method text NOT NULL DEFAULT 'flat'
    CHECK (interest_method IN ('flat', 'reducing_balance')),
  repayment_frequency text NOT NULL DEFAULT 'monthly'
    CHECK (repayment_frequency IN ('monthly', 'biweekly', 'weekly')),
  min_term_months integer NOT NULL DEFAULT 1
    CHECK (min_term_months BETWEEN 1 AND 120),
  max_term_months integer NOT NULL DEFAULT 120
    CHECK (max_term_months BETWEEN 1 AND 120),
  approval_role plms.app_role NOT NULL DEFAULT 'loan_manager'
    CHECK (approval_role IN ('loan_manager', 'management')),
  release_role plms.app_role NOT NULL DEFAULT 'accounts_officer'
    CHECK (release_role IN ('accounts_officer', 'management')),
  sms_enabled boolean,
  sms_webhook_url text,
  sms_sender_name text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (min_term_months <= max_term_months)
);

INSERT INTO plms.workspace_settings (singleton) VALUES (true);
