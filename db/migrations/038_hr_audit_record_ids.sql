-- Preserve existing audit behavior and add department/job record identifiers.
CREATE OR REPLACE FUNCTION public.audit_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_old_data   JSONB := NULL;
  v_new_data   JSONB := NULL;
  v_record_id  TEXT  := NULL;
  v_changed_by BIGINT := NULL;
  v_setting    TEXT;
BEGIN
  -- Safely read optional app-level user ID if set by backend session/transaction
  BEGIN
    v_setting := NULLIF(current_setting('app.current_user_id', true), '');
    IF v_setting IS NOT NULL THEN
      v_changed_by := v_setting::BIGINT;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_changed_by := NULL;
  END;

  IF TG_OP = 'INSERT' THEN
    v_new_data := to_jsonb(NEW);
    -- Redact sensitive password hashes from audit payloads
    v_new_data := v_new_data - 'password_hash' - 'token_hash';
    v_record_id := COALESCE(
      v_new_data->>'id',
      v_new_data->>'empno',
      v_new_data->>'custno',
      v_new_data->>'prodcode',
      v_new_data->>'transno',
      v_new_data->>'deptcode',
      v_new_data->>'jobcode'
    );

    INSERT INTO public.audit_log (
      table_name,
      record_id,
      action,
      changed_by,
      db_user,
      old_data,
      new_data,
      changed_at
    )
    VALUES (
      TG_TABLE_NAME,
      v_record_id,
      'INSERT',
      v_changed_by,
      session_user,
      NULL,
      v_new_data,
      NOW()
    );
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    v_old_data := to_jsonb(OLD) - 'password_hash' - 'token_hash';
    v_new_data := to_jsonb(NEW) - 'password_hash' - 'token_hash';
    v_record_id := COALESCE(
      v_new_data->>'id',
      v_new_data->>'empno',
      v_new_data->>'custno',
      v_new_data->>'prodcode',
      v_new_data->>'transno',
      v_new_data->>'deptcode',
      v_new_data->>'jobcode'
    );

    INSERT INTO public.audit_log (
      table_name,
      record_id,
      action,
      changed_by,
      db_user,
      old_data,
      new_data,
      changed_at
    )
    VALUES (
      TG_TABLE_NAME,
      v_record_id,
      'UPDATE',
      v_changed_by,
      session_user,
      v_old_data,
      v_new_data,
      NOW()
    );
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    v_old_data := to_jsonb(OLD) - 'password_hash' - 'token_hash';
    v_record_id := COALESCE(
      v_old_data->>'id',
      v_old_data->>'empno',
      v_old_data->>'custno',
      v_old_data->>'prodcode',
      v_old_data->>'transno',
      v_old_data->>'deptcode',
      v_old_data->>'jobcode'
    );

    INSERT INTO public.audit_log (
      table_name,
      record_id,
      action,
      changed_by,
      db_user,
      old_data,
      new_data,
      changed_at
    )
    VALUES (
      TG_TABLE_NAME,
      v_record_id,
      'DELETE',
      v_changed_by,
      session_user,
      v_old_data,
      NULL,
      NOW()
    );
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;
