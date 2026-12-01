-- ============================================================================
-- MIRA V2026.GOLD — HARDENING DE DIGEST, RLS REPUTATION_LOGS & REGRAS XP
-- Data: 2026-12-01
-- Idempotente: sim
-- ============================================================================

-- 1. Índice único para deduplicação atómica de Daily/Weekly Digests em notifications
-- Remove eventuais duplicados históricos antes de criar o índice único
WITH ranked AS (
    SELECT
        id,
        ROW_NUMBER() OVER (PARTITION BY user_id, type, link ORDER BY created_at ASC, id ASC) AS rn
    FROM public.notifications
    WHERE type = 'jobs' AND link LIKE '%digest=%'
)
DELETE FROM public.notifications
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_digest
    ON public.notifications (user_id, type, link)
    WHERE type = 'jobs' AND link LIKE '%digest=%';

-- 2. Lockdown de RLS em public.reputation_logs (bloquear leitura anónima pública)
ALTER TABLE public.reputation_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    v_pol RECORD;
BEGIN
    FOR v_pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'reputation_logs'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.reputation_logs;', v_pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "Users read own reputation logs"
    ON public.reputation_logs
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Admins manage all reputation logs"
    ON public.reputation_logs
    FOR ALL
    TO authenticated
    USING (
        LOWER(auth.jwt()->>'email') = 'amandasabreu89@gmail.com'
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

REVOKE ALL ON public.reputation_logs FROM anon;
GRANT SELECT ON public.reputation_logs TO authenticated;
GRANT ALL ON public.reputation_logs TO service_role;

-- 3. Regras canónicas adicionais de gamificação (Cursos, Documentos, Serviços)
INSERT INTO public.gamification_rules (action_key, action_name, points, description)
VALUES
    ('course_accessed',    'Acesso a Curso',               10, 'Exploração de curso formativo IEFP/DGES'),
    ('document_generated', 'Geração de Documento/Minuta',  50, 'Preenchimento e geração de documento oficial'),
    ('service_reviewed',   'Avaliação de Serviço Local',   15, 'Avaliação de serviço de apoio ao imigrante'),
    ('simulator_completed','Simulação Concluída',          10, 'Conclusão de simulador laboral/fiscal/cidadania'),
    ('job_viewed',         'Consulta de Vaga',              5, 'Consulta de oportunidade de emprego'),
    ('service_viewed',     'Consulta de Serviço Local',    10, 'Consulta de ponto de apoio no Guia de Serviços'),
    ('chat_daily_query',   'Consulta Diária MIRA Chat',     5, 'Primeira consulta diária ao Assistente MIRA')
ON CONFLICT (action_key) DO NOTHING;
