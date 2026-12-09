ALTER TABLE plms.workspace_settings
  ADD COLUMN app_base_url text NOT NULL DEFAULT 'http://127.0.0.1:5173';

ALTER TABLE plms.users
  ADD COLUMN onboarding_email_sent_at timestamptz;
