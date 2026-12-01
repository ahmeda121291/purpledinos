-- Raptordle "save your streak" card: an unticked-by-default box to also join the email list.
-- Applied to production 2026-12-01. Additive only.
alter table public.email_logins add column if not exists subscribe boolean not null default false;
