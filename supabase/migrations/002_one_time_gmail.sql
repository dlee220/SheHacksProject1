-- Run once in Supabase SQL Editor if you created the database before one-time Gmail access.
-- Gmail tokens are no longer stored, so the column goes.
alter table public.mailbox_secrets drop column if exists refresh_token_enc;
