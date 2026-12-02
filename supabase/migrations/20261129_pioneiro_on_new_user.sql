-- ============================================================================
-- MIRA V2026: ATRIBUIÇÃO AUTOMÁTICA DO SELO "PIONEIRO" NO HANDLE_NEW_USER
-- ============================================================================
-- Garante que todo novo utilizador (Email/Password ou Google OAuth) receba
-- o perfil inicial E o selo canónico 'pioneiro' em public.user_badges
-- atomicamente no momento do registo.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    clean_email   TEXT;
    is_confirmed  BOOLEAN;
    active_exists BOOLEAN;
    pending_count INT;
BEGIN
    clean_email  := LOWER(TRIM(NEW.email));
    is_confirmed := (NEW.email_confirmed_at IS NOT NULL) OR (NEW.raw_app_meta_data->>'provider' = 'google');
    IF is_confirmed AND clean_email IS NOT NULL AND clean_email <> '' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE LOWER(TRIM(email)) = clean_email AND account_status = 'active' AND id <> NEW.id
        ) INTO active_exists;
        IF active_exists THEN
            RAISE EXCEPTION 'MIRA_SECURITY_CONFLICT: Perfil ativo já existe para %. Reconciliação automática abortada.', clean_email
                USING ERRCODE = 'unique_violation';
        END IF;
        SELECT COUNT(*) INTO pending_count
        FROM public.profiles
        WHERE LOWER(TRIM(email)) = clean_email AND account_status = 'pending_reconciliation' AND id <> NEW.id;
        IF pending_count > 0 THEN
            INSERT INTO public.identity_audit_log (profile_id, old_email, new_email, operation_type, reason, performed_by_auth_uid, performed_by_db_role)
            VALUES (NEW.id, clean_email, clean_email, 'PENDING_RECONCILIATION_DETECTED',
                    format('Detectados %s perfis históricos pendentes. Linhagens PENDING aguardam RPC administrativa.', pending_count),
                    auth.uid()::text, session_user);
        END IF;
    END IF;

    INSERT INTO public.profiles (
        id,
        name,
        email,
        avatar_url,
        role,
        reputation,
        trust_level,
        account_status
    )
    VALUES (
        NEW.id,
        COALESCE(
            NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
            NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
            NULLIF(SPLIT_PART(NEW.email, '@', 1), ''),
            'Membro'
        ),
        clean_email,
        NEW.raw_user_meta_data->>'avatar_url',
        'member',
        0,
        'Observador',
        'active'
    )
    ON CONFLICT (id) DO UPDATE SET
        email          = CASE WHEN profiles.account_status = 'active' THEN EXCLUDED.email ELSE profiles.email END,
        name           = COALESCE(NULLIF(TRIM(profiles.name), ''), EXCLUDED.name),
        avatar_url     = COALESCE(profiles.avatar_url, EXCLUDED.avatar_url),
        account_status = COALESCE(profiles.account_status, 'active');

    INSERT INTO public.user_badges (user_id, badge_id)
    VALUES (NEW.id, 'pioneiro')
    ON CONFLICT (user_id, badge_id) DO NOTHING;

    RETURN NEW;
END;
$$;
