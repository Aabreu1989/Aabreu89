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
BEGIN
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
        COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1), 'Membro'),
        NEW.email,
        NEW.raw_user_meta_data->>'avatar_url',
        'member',
        0,
        'Observador',
        'active'
    )
    ON CONFLICT (id) DO UPDATE SET
        email = COALESCE(profiles.email, EXCLUDED.email),
        name = COALESCE(profiles.name, EXCLUDED.name),
        avatar_url = COALESCE(profiles.avatar_url, EXCLUDED.avatar_url);

    INSERT INTO public.user_badges (user_id, badge_id)
    VALUES (NEW.id, 'pioneiro')
    ON CONFLICT (user_id, badge_id) DO NOTHING;

    RETURN NEW;
END;
$$;
