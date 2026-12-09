CREATE SCHEMA IF NOT EXISTS plms;

CREATE TYPE plms.app_role AS ENUM (
  'admin', 'loan_officer', 'loan_manager', 'accounts_officer', 'management'
);

CREATE TABLE plms.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role plms.app_role NOT NULL DEFAULT 'loan_officer',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plms.sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES plms.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON plms.sessions(user_id);

CREATE TABLE plms.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK(length(trim(name)) > 1),
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  identification text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plms.loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('LN-' || upper(substr(gen_random_uuid()::text, 1, 8))),
  customer_id uuid NOT NULL REFERENCES plms.customers(id),
  principal numeric(14,2) NOT NULL CHECK(principal > 0),
  interest_rate numeric(7,2) NOT NULL CHECK(interest_rate >= 0 AND interest_rate <= 100),
  months integer NOT NULL CHECK(months BETWEEN 1 AND 120),
  total_due numeric(14,2) GENERATED ALWAYS AS (round(principal * (1 + interest_rate / 100), 2)) STORED,
  paid numeric(14,2) NOT NULL DEFAULT 0 CHECK(paid >= 0),
  status text NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Active','Completed','Overdue','Rejected','Returned')),
  purpose text NOT NULL DEFAULT '',
  disbursed_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plms.repayments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id uuid NOT NULL REFERENCES plms.loans(id),
  amount numeric(14,2) NOT NULL CHECK(amount > 0),
  payment_date date NOT NULL DEFAULT current_date,
  method text NOT NULL DEFAULT 'Bank transfer',
  reference text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
