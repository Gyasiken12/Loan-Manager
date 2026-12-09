CREATE TABLE plms.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES plms.customers(id) ON DELETE CASCADE,
  loan_id uuid REFERENCES plms.loans(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  file_size integer NOT NULL CHECK (file_size > 0 AND file_size <= 5242880),
  content bytea NOT NULL,
  uploaded_by uuid NOT NULL REFERENCES plms.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((customer_id IS NOT NULL AND loan_id IS NULL) OR (customer_id IS NULL AND loan_id IS NOT NULL))
);

CREATE INDEX documents_customer_id_idx ON plms.documents(customer_id);
CREATE INDEX documents_loan_id_idx ON plms.documents(loan_id);
