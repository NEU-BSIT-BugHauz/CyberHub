-- Keep pending applications protected even if a superadmin rejects/blocks them.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS registration_requires_approval boolean NOT NULL DEFAULT false;

-- Existing active and unrelated blocked accounts are unchanged.
UPDATE public.users
SET registration_requires_approval = true
WHERE status = 'pending' OR requested_empno IS NOT NULL;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.users'::regclass
      AND conname = 'users_registration_approval_state_check'
  ) THEN
    ALTER TABLE public.users ADD CONSTRAINT users_registration_approval_state_check
      CHECK (NOT registration_requires_approval OR status IN ('pending', 'blocked'));
  END IF;
END
$migration$;
