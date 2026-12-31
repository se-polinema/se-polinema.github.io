-- SECURITY: stop granting admin from the email domain at signup.
--
-- se.handle_new_user() gave role = 'admin' to any @polinema.ac.id address.
-- The project accepts email signups without confirmation, so anyone could
-- register a made-up address on that domain through the auth API and become
-- admin. Every new account now starts as 'user'; admins are granted from the
-- dashboard (015_admin_role_management.sql). Existing roles are not changed.

CREATE OR REPLACE FUNCTION se.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = se AS $$
BEGIN
  INSERT INTO se.profiles (id, role, full_name, email, github_username)
  VALUES (
    NEW.id,
    'user',
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'user_name'
    ),
    NEW.email,
    NEW.raw_user_meta_data->>'user_name'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
