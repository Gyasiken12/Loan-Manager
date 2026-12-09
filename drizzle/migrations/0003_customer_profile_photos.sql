CREATE TABLE plms.customer_photos (
  customer_id uuid PRIMARY KEY REFERENCES plms.customers(id) ON DELETE CASCADE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png')),
  content bytea NOT NULL,
  uploaded_by uuid REFERENCES plms.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
