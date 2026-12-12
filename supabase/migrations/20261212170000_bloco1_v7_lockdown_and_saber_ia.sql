-- ============================================================================
-- BLOCO 1 (V7): LOCKDOWN RLS + HARDENING mira_track_event + RECUPERAÇÃO SABER IA
-- Projeto: zqoxqkyfzaywsgngiydx (Mira Imigrante)
-- Pré-condição obrigatória (verificada no catálogo + Critério 1):
--   has_schema_privilege(role, 'public', 'CREATE') = false para public, anon, authenticated, service_role
-- Atomicidade explícita: BEGIN; ... COMMIT; (executar em sessão SQL simples com ON_ERROR_STOP=1;
--   NÃO encapsular em BEGIN/COMMIT externo redundante de wrappers que proíbam transações aninhadas)
-- Hardening search_path em TODAS as funções: SET search_path = pg_catalog, public, pg_temp
-- Sintaxe PostgreSQL estrita: palavra-chave COALESCE da gramática SQL (não função pg_proc)
-- Proveniência blindada: coluna created_by_migration sem GRANT INSERT/UPDATE a anon/authenticated
--   e protegida por trigger BEFORE INSERT OR UPDATE (SET LOCAL mira.active_migration = 'bloco1_saber_ia_v7')
-- Idempotente: sim | Comandos destrutivos (DROP/DELETE): 0
-- ============================================================================

BEGIN;

-- 1. public.ai_knowledge: colunas updated_at (backfill histórico) e created_by_migration (proveniência blindada) + trigger + RLS
ALTER TABLE public.ai_knowledge ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ai_knowledge
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_by_migration TEXT;

UPDATE public.ai_knowledge
SET updated_at = COALESCE(created_at, pg_catalog.now())
WHERE updated_at IS NULL;

ALTER TABLE public.ai_knowledge
    ALTER COLUMN updated_at SET DEFAULT pg_catalog.now(),
    ALTER COLUMN updated_at SET NOT NULL;

CREATE OR REPLACE FUNCTION public.trg_set_ai_knowledge_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Impede qualquer atribuição de created_by_migration fora desta migration autorizada
        IF NEW.created_by_migration IS NOT NULL THEN
            IF current_user NOT IN ('postgres', 'supabase_admin')
               OR pg_catalog.current_setting('mira.active_migration', true) IS DISTINCT FROM 'bloco1_saber_ia_v7'
            THEN
                RAISE EXCEPTION 'MIRA_FORBIDDEN_MIGRATION_PROVENANCE: created_by_migration is reserved for authorized migrations'
                    USING ERRCODE = '42501';
            END IF;
        END IF;
        NEW.created_at := COALESCE(NEW.created_at, pg_catalog.now());
        NEW.updated_at := COALESCE(NEW.updated_at, NEW.created_at, pg_catalog.now());
        RETURN NEW;
    END IF;

    NEW.updated_at := pg_catalog.now();
    -- Preserva a imutabilidade da marca de proveniência da migration em atualizações
    NEW.created_by_migration := OLD.created_by_migration;
    RETURN NEW;
END;
$$;

-- Neutraliza explicitamente o pg_default_acl de funções (objtype='f') em public
REVOKE ALL ON FUNCTION public.trg_set_ai_knowledge_updated_at() FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE TRIGGER trg_ai_knowledge_updated_at
BEFORE INSERT OR UPDATE ON public.ai_knowledge
FOR EACH ROW
EXECUTE FUNCTION public.trg_set_ai_knowledge_updated_at();

ALTER POLICY "Admin Supreme Access"
    ON public.ai_knowledge
    TO authenticated
    USING (
        pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
    )
    WITH CHECK (
        pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
    );

ALTER POLICY "ai_knowledge_select_public"
    ON public.ai_knowledge
    TO anon, authenticated
    USING (is_verified IS TRUE);

ALTER POLICY "ai_knowledge_all"
    ON public.ai_knowledge
    TO service_role
    USING (true)
    WITH CHECK (true);

ALTER POLICY "ai_knowledge_insert_public"
    ON public.ai_knowledge
    TO service_role
    WITH CHECK (true);

-- Defesa em profundidade ao nível de coluna: anon só SELECT; authenticated não possui INSERT/UPDATE em created_by_migration (nem UPDATE em id/created_at)
REVOKE ALL ON public.ai_knowledge FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_knowledge TO anon, authenticated;
GRANT INSERT (id, topic, information, category, url, is_verified, created_at, updated_at) ON public.ai_knowledge TO authenticated;
GRANT UPDATE (topic, information, category, url, is_verified, updated_at) ON public.ai_knowledge TO authenticated;
GRANT DELETE ON public.ai_knowledge TO authenticated;
GRANT ALL ON public.ai_knowledge TO service_role;

-- 2. public.ai_api_telemetry: bloqueada a anon e não-admins; SELECT só admin; escrita só service_role
ALTER TABLE public.ai_api_telemetry ENABLE ROW LEVEL SECURITY;

ALTER POLICY "Service role full access on ai_api_telemetry"
    ON public.ai_api_telemetry
    TO service_role
    USING (true)
    WITH CHECK (true);

ALTER POLICY "Admins can view ai_api_telemetry"
    ON public.ai_api_telemetry
    TO authenticated
    USING (
        pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
    );

REVOKE ALL ON public.ai_api_telemetry FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_api_telemetry TO authenticated;
GRANT ALL ON public.ai_api_telemetry TO service_role;

-- 3. public.activity_logs: fecho RGPD; união OR das policies garante que TODO INSERT direto por authenticated
--    exige admin E user_id = (SELECT auth.uid()) (impede até admin via browser de gravar UID de terceiros)
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

ALTER POLICY "Admin CEO access"
    ON public.activity_logs
    TO authenticated
    USING (
        pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('mira.app@hotmail.com', 'amandasabreu89@gmail.com')
    )
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('mira.app@hotmail.com', 'amandasabreu89@gmail.com')
    );

ALTER POLICY "Admin Supreme Access"
    ON public.activity_logs
    TO authenticated
    USING (
        pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
    )
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
            OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
        )
    );

ALTER POLICY "mira_admin_read_all"
    ON public.activity_logs
    TO authenticated
    USING (
        pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
        OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
    );

ALTER POLICY "mira_telemetry_insert_all"
    ON public.activity_logs
    TO authenticated
    WITH CHECK (
        user_id = (SELECT auth.uid())
        AND (
            pg_catalog.lower(COALESCE((SELECT auth.jwt())->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
            OR EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin')
        )
    );

REVOKE ALL ON public.activity_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;

-- 3.5 Sanitizador recursivo de metadata (remove chaves privilegiadas em todos os níveis; profundidade máx. 3)
CREATE OR REPLACE FUNCTION public.mira_sanitize_telemetry_metadata(
    p_val jsonb,
    p_depth int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
    v_type text;
    v_result jsonb;
    v_key text;
    v_item jsonb;
    v_blocked_keys constant text[] := ARRAY[
        'is_admin_activity', 'is_internal', 'guest_id', 'role', 'is_admin'
    ];
BEGIN
    IF p_val IS NULL THEN
        RETURN NULL;
    END IF;

    IF p_depth > 3 THEN
        RAISE EXCEPTION 'MIRA_METADATA_TOO_DEEP: nesting exceeds maximum depth (3)'
            USING ERRCODE = '22023';
    END IF;

    v_type := pg_catalog.jsonb_typeof(p_val);

    IF v_type = 'object' THEN
        v_result := '{}'::jsonb;
        FOR v_key, v_item IN SELECT key, value FROM pg_catalog.jsonb_each(p_val) LOOP
            IF NOT (pg_catalog.lower(v_key) = ANY(v_blocked_keys)) THEN
                v_result := v_result || pg_catalog.jsonb_build_object(
                    v_key,
                    public.mira_sanitize_telemetry_metadata(v_item, p_depth + 1)
                );
            END IF;
        END LOOP;
        RETURN v_result;
    ELSIF v_type = 'array' THEN
        SELECT COALESCE(
            pg_catalog.jsonb_agg(public.mira_sanitize_telemetry_metadata(elem, p_depth + 1)),
            '[]'::jsonb
        )
        INTO v_result
        FROM pg_catalog.jsonb_array_elements(p_val) AS elem;
        RETURN v_result;
    ELSE
        RETURN p_val;
    END IF;
END;
$$;

-- Neutraliza explicitamente o pg_default_acl de funções (objtype='f') em public
REVOKE ALL ON FUNCTION public.mira_sanitize_telemetry_metadata(jsonb, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mira_sanitize_telemetry_metadata(jsonb, int) TO service_role;

-- 3.6 Hardening integral de public.mira_track_event (pg_catalog, public, pg_temp + referências qualificadas)
CREATE OR REPLACE FUNCTION public.mira_track_event(
    p_action text,
    p_user_id text,
    p_category text,
    p_metadata jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
    v_auth_uid uuid := auth.uid();
    v_jwt_role text := COALESCE(auth.jwt()->>'role', pg_catalog.current_setting('role', true), '');
    v_is_service boolean := (v_jwt_role = 'service_role');
    v_is_admin boolean := false;
    v_is_admin_flag boolean := false;
    v_effective_uid uuid := NULL;
    v_action text;
    v_category text := NULLIF(pg_catalog.substr(pg_catalog.btrim(COALESCE(p_category, '')), 1, 80), '');
    v_metadata jsonb := '{}'::jsonb;
    v_public_actions constant text[] := ARRAY[
        'app_access', 'app_launch', 'view_changed', 'pwa_install', 'home_module_click',
        'ai_query', 'ai_feedback', 'generate_document', 'doc_generated',
        'use_simulator', 'simulation_completed', 'job_click', 'europass_click',
        'course_click', 'read_article', 'click_service', 'suggestion_submitted'
    ];
    v_auth_actions constant text[] := ARRAY[
        'post_created', 'post_deleted', 'post_like', 'post_fact_vote', 'comment_created'
    ];
    v_server_only_actions constant text[] := ARRAY[
        'points_earned', 'badge_awarded'
    ];
    v_admin_actions constant text[] := ARRAY[
        'admin_include', 'admin_topic_suggestion', 'admin_job_sync', 'admin_course_sync',
        'admin_delete_all_posts', 'admin_delete_all_comments', 'admin_delete_all_users',
        'delete_ai_knowledge', 'block_user', 'unblock_user'
    ];
BEGIN
    -- 1. Limite explícito de tamanho de p_action (1..64 chars)
    IF p_action IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_action)) = 0 OR pg_catalog.char_length(p_action) > 64 THEN
        RAISE EXCEPTION 'MIRA_INVALID_EVENT_ACTION: action length out of bounds'
            USING ERRCODE = '22023';
    END IF;
    v_action := pg_catalog.lower(pg_catalog.btrim(p_action));

    IF v_auth_uid IS NOT NULL THEN
        v_is_admin :=
            pg_catalog.lower(COALESCE(auth.jwt()->>'email', '')) IN ('amandasabreu89@gmail.com', 'mira.app@hotmail.com')
            OR EXISTS (SELECT 1 FROM public.profiles WHERE id = v_auth_uid AND role = 'admin');
    END IF;

    -- 2. Allowlist estrita por nível de confiança (visitante / autenticado / admin / service_role)
    IF v_action = ANY(v_public_actions) THEN
        NULL;
    ELSIF v_action = ANY(v_auth_actions) THEN
        IF v_auth_uid IS NULL AND NOT v_is_service THEN
            RAISE EXCEPTION 'MIRA_AUTH_REQUIRED: action % requires authenticated session', v_action
                USING ERRCODE = '42501';
        END IF;
    ELSIF v_action = ANY(v_server_only_actions) THEN
        IF NOT v_is_service THEN
            RAISE EXCEPTION 'MIRA_SERVER_ONLY_ACTION: action % requires service_role', v_action
                USING ERRCODE = '42501';
        END IF;
    ELSIF v_action = ANY(v_admin_actions) THEN
        IF NOT v_is_admin AND NOT v_is_service THEN
            RAISE EXCEPTION 'MIRA_ADMIN_REQUIRED: action % requires admin role', v_action
                USING ERRCODE = '42501';
        END IF;
    ELSE
        RAISE EXCEPTION 'MIRA_INVALID_EVENT_ACTION: action % is not permitted', v_action
            USING ERRCODE = '22023';
    END IF;

    -- 3. Identidade soberana: nunca confiar em p_user_id para clientes; apenas service_role pode indicar UUID
    IF v_is_service THEN
        IF p_user_id IS NOT NULL
           AND pg_catalog.char_length(p_user_id) = 36
           AND p_user_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN
            v_effective_uid := p_user_id::uuid;
        END IF;
    ELSE
        v_effective_uid := v_auth_uid;
    END IF;

    -- 3.5 Classificação coerente de is_admin_activity/is_internal (inclui ações admin invocadas por service_role)
    IF v_is_service THEN
        v_is_admin_flag :=
            (v_action = ANY(v_admin_actions))
            OR (
                v_effective_uid IS NOT NULL
                AND EXISTS (SELECT 1 FROM public.profiles WHERE id = v_effective_uid AND role = 'admin')
            );
    ELSE
        v_is_admin_flag := v_is_admin;
    END IF;

    -- 4. Sanitização recursiva e limite de tamanho do payload metadata (<= 4096 bytes)
    IF p_metadata IS NOT NULL THEN
        IF pg_catalog.jsonb_typeof(p_metadata) <> 'object' THEN
            RAISE EXCEPTION 'MIRA_INVALID_METADATA: metadata must be a JSON object'
                USING ERRCODE = '22023';
        END IF;
        IF pg_catalog.octet_length(p_metadata::text) > 4096 THEN
            RAISE EXCEPTION 'MIRA_PAYLOAD_TOO_LARGE: metadata exceeds 4096 bytes'
                USING ERRCODE = '22023';
        END IF;
        v_metadata := public.mira_sanitize_telemetry_metadata(p_metadata, 0);
    END IF;

    v_metadata := v_metadata || pg_catalog.jsonb_build_object(
        'category', v_category,
        'is_admin_activity', v_is_admin_flag,
        'is_internal', v_is_admin_flag
    );

    IF v_effective_uid IS NULL THEN
        v_metadata := v_metadata || pg_catalog.jsonb_build_object('guest_id', 'guest');
    END IF;

    INSERT INTO public.activity_logs (
        user_id,
        action,
        metadata,
        created_at
    )
    VALUES (
        v_effective_uid,
        v_action,
        v_metadata,
        pg_catalog.now()
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.mira_track_event(text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mira_track_event(text, text, text, jsonb) TO anon, authenticated, service_role;

-- 4. public.translation_cache: leitura pública (anon/authenticated), escrita EXCLUSIVA do backend (service_role)
ALTER TABLE public.translation_cache ENABLE ROW LEVEL SECURITY;

ALTER POLICY "Admin CEO access"
    ON public.translation_cache
    TO service_role
    USING (true)
    WITH CHECK (true);

ALTER POLICY "Admin Supreme Access"
    ON public.translation_cache
    TO service_role
    USING (true)
    WITH CHECK (true);

ALTER POLICY "Public translations"
    ON public.translation_cache
    TO anon, authenticated
    USING (true);

REVOKE ALL ON public.translation_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.translation_cache TO anon, authenticated;
GRANT ALL ON public.translation_cache TO service_role;

-- 5. SABER IA — Alinhamento estrito às fontes primárias do Diário da República

-- 5.1 Despublicar registo desatualizado (8e55dc68 — estado pré-migration comprovado: is_verified=true, url IS NULL)
UPDATE public.ai_knowledge
SET is_verified = false
WHERE id = '8e55dc68-2d27-4ece-a39b-c99cb07d3b26'
  AND is_verified IS TRUE
  AND topic = 'Morada & Atestado da Junta de Freguesia'
  AND category = 'Acomodação & Morada'
  AND url IS NULL
  AND information = 'Para comprovar morada em Portugal, o contrato de arrendamento deve estar registado no portal da AT pelo senhorio. Caso não possua contrato, o cidadão pode solicitar o Atestado de Residência na Junta de Freguesia local, apresentando duas testemunhas eleitorais registadas na mesma freguesia.';

-- 5.2 Atualizar d62d53e4 com requisitos legais verificados (Lei 23/2007 Arts. 52.º/57.º-A [120+60 dias, agendamento, carência 1 ano]/59.º/60.º/61.º/61.º-A/61.º-B, Lei 61/2025, DL 139/2025, DR 84/2007 Art. 31.º-A, Portaria 1563/2007 — sem IEFP não sustentado)
UPDATE public.ai_knowledge
SET information = E'Com a revogação definitiva das Manifestações de Interesse (Decreto-Lei n.º 37-A/2024 e Lei n.º 61/2025, de 22 de outubro, em vigor desde 23/10/2025), a regularização em Portugal a partir do estatuto de turista deixou de ser permitida, sendo necessário obter visto consular prévio no país de origem ou de residência legal (Lei n.º 23/2007):\n1. Visto D1 — Trabalho Subordinado (Art. 59.º da Lei n.º 23/2007): Requer contrato de trabalho ou promessa de contrato de trabalho emitida por entidade empregadora em Portugal e cumprimento dos requisitos gerais do Art. 52.º (incluindo meios de subsistência previstos na Portaria n.º 1563/2007, tendo por referência a RMMG continental vigente em 2026 de 920 €/mês, fixada pelo Decreto-Lei n.º 139/2025, de 29 de dezembro).\n2. Visto para Procura de Trabalho Qualificado (Art. 57.º-A da Lei n.º 23/2007, aditado pela Lei n.º 61/2025, de 22 de outubro): Substitui o anterior visto genérico de procura de trabalho e destina-se exclusivamente a detentores de competências técnicas especializadas. Requisitos legais expressos: cumprimento das condições gerais do Art. 52.º (incluindo meios de subsistência, alojamento e seguro de viagem), validade territorial limitada a Portugal, duração de 120 dias prorrogável por mais 60 dias para 1 entrada em Portugal e atribuição de data de agendamento nos serviços competentes dentro dos 120 dias (Art. 57.º-A, n.os 1, al. c), e 2). Se expirar sem início de atividade laboral, impõe abandono do País e carência de 1 ano para novo pedido (Art. 57.º-A, n.º 3). Dependência regulamentar: a definição concreta das competências técnicas especializadas e das profissões abrangidas depende de portaria conjunta governamental (Art. 57.º-A, n.º 5), devendo confirmar-se a regulamentação em vigor e a documentação exigida no portal consular oficial antes de submeter pedido.\n3. Visto D8 — Trabalho Remoto / Nómadas Digitais (Art. 61.º-B da Lei n.º 23/2007 e Art. 31.º-A do Decreto Regulamentar n.º 84/2007): Para trabalhadores subordinados ou independentes que exerçam atividade profissional remota para entidades situadas fora de Portugal; nos termos da regulamentação aplicável (Art. 31.º-A do Decreto Regulamentar n.º 84/2007 e Portaria n.º 1563/2007), exige comprovação de rendimentos mensais médios equivalentes a pelo menos 4 vezes a RMMG vigente (3.680 €/mês em 2026, com base na RMMG de 920 € do Decreto-Lei n.º 139/2025).\n4. Visto D2 — Atividade Independente / Empreendedores (Art. 60.º) e Visto D3 — Atividade Altamente Qualificada (Art. 61.º e Art. 61.º-A): Destinam-se a profissionais independentes com contrato ou proposta de prestação de serviços, imigrantes empreendedores/investidores (Art. 60.º) e profissionais docentes, culturais ou altamente qualificados (Art. 61.º e Art. 61.º-A), sujeitos aos requisitos legais gerais do Art. 52.º e à documentação regulamentada no Decreto Regulamentar n.º 84/2007.',
    url = 'https://diariodarepublica.pt/dr/detalhe/lei/61-2025-941547426'
WHERE id = 'd62d53e4-fe31-44fa-b04c-89bde53c17ff'
  AND is_verified IS TRUE
  AND topic = 'Vistos de Trabalho Consulares (D1, D2, D3, D8 e Procura de Trabalho)'
  AND category = 'Residência & Vistos'
  AND url = 'https://vistos.mne.gov.pt'
  AND information = E'Com a revogação definitiva das Manifestações de Interesse (Art. 88.º n.º 2 e 89.º n.º 2), é proibida a regularização a partir do estatuto de turista em Portugal. É OBRIGATÓRIO obter visto no Consulado de Portugal no país de origem antes de viajar:\n1. Visto D1 (Trabalho Subordinado): Requer contrato ou promessa de trabalho formal (mínimo Salário Mínimo Nacional 920€) emitida por empresa em Portugal (com canal prioritário Via Verde para Empresas).\n2. Visto de Procura de Trabalho: Válido por 120 dias (+60 dias prorrogáveis). Exige registo prévio no portal do IEFP (iefp.pt) e comprovação de 3 vezes o Salário Mínimo (2.760€) ou Termo de Responsabilidade de residente.\n3. Visto D8 (Nómadas Digitais): Para trabalhadores remotos e freelancers com clientes fora de Portugal. Exige comprovação de rendimentos médios mensais de pelo menos 4 vezes o Salário Mínimo (3.680€/mês).\n4. Visto D2 (Empreendedores) e Visto D3 (Altamente Qualificados / Tech Visa): Para investidores, startups e quadros técnicos especializados.';

-- 5.3 Alinhar 7a16630b delimitando o prazo de 90 + 30 dias estritamente a pedidos de concessão de AR (Art. 82.º, n.º 5 da Lei n.º 62/2026)
UPDATE public.ai_knowledge
SET information = E'A 31 de agosto de 2026, o Presidente da República promulgou o diploma histórico que altera os regimes de entrada, permanência, saída e afastamento de estrangeiros e o regime de concessão de asilo em Portugal, após validação pelo Tribunal Constitucional (TC):\n\n1. CRITÉRIOS VINCULATIVOS DO TRIBUNAL CONSTITUCIONAL (Acórdão de 28 de Agosto de 2026):\n- SUPERIOR INTERESSE DA CRIANÇA: Salvaguarda e proteção absoluta contra a expulsão de crianças nascidas em Portugal e proibição de qualquer procedimento que resulte na separação forçada de famílias com menores a cargo.\n- PROPORCIONALIDADE DA DETENÇÃO: Ficam estritamente vedadas privações desproporcionadas de liberdade de cidadãos estrangeiros sem antecedentes criminais. A retenção administrativa em centros de instalação temporária só é admissível em situações extremas e sob rigoroso escrutínio judicial.\n- SALVAGUARDA DE REFUGIADOS: Reforço dos direitos de proteção internacional, assegurando o princípio de não repulsão (non-refoulement) e assistência jurídica e humanitária.\n\n2. PILARES ESSENCIAIS DA LEI PROMULGADA:\n- REAGRUPAMENTO FAMILIAR (Art. 98.º): Regra geral de residência legal prévia, com isenção e prioridade para menores, dependentes diretos e cônjuges com filhos em comum ou uniões de facto comprovadas.\n- PRAZOS DECISÓRIOS PARA CONCESSÃO DE AR (ART. 82.º, N.º 5 — LEI N.º 62/2026): Prazo de 90 dias para pedidos de concessão de autorização de residência, prorrogável por 30 dias em circunstâncias excecionais e justificadas (renovações seguem regime próprio).\n- VISTOS CONSULARES PRÉVIOS OBRIGATÓRIOS: Confirmação definitiva da extinção da Manifestação de Interesse (Art. 88/89 sem visto). Todas as entradas para trabalho, estudo ou investimento exigem vistos consulares prévios obtidos antes da viagem (Vistos D1, D2, D3, D7, D8 ou Visto de Procura de Trabalho).\n- AUTORIZAÇÃO CPLP: Consolidação da aceitação e mobilidade no espaço europeu Schengen mediante apresentação de título físico ou passaporte com visto consular.'
WHERE id = '7a16630b-dd30-4e65-85dd-66f5e5ed9642'
  AND is_verified IS TRUE
  AND topic = 'Promulgação do Novo Pacote da Lei de Estrangeiros e Asilo (31 de Agosto de 2026)'
  AND category = 'Residência & Vistos'
  AND url = 'https://presidencia.pt'
  AND information = E'A 31 de agosto de 2026, o Presidente da República promulgou o diploma histórico que altera os regimes de entrada, permanência, saída e afastamento de estrangeiros e o regime de concessão de asilo em Portugal, após validação pelo Tribunal Constitucional (TC):\n\n1. CRITÉRIOS VINCULATIVOS DO TRIBUNAL CONSTITUCIONAL (Acórdão de 28 de Agosto de 2026):\n- SUPERIOR INTERESSE DA CRIANÇA: Salvaguarda e proteção absoluta contra a expulsão de crianças nascidas em Portugal e proibição de qualquer procedimento que resulte na separação forçada de famílias com menores a cargo.\n- PROPORCIONALIDADE DA DETENÇÃO: Ficam estritamente vedadas privações desproporcionadas de liberdade de cidadãos estrangeiros sem antecedentes criminais. A retenção administrativa em centros de instalação temporária só é admissível em situações extremas e sob rigoroso escrutínio judicial.\n- SALVAGUARDA DE REFUGIADOS: Reforço dos direitos de proteção internacional, assegurando o princípio de não repulsão (non-refoulement) e assistência jurídica e humanitária.\n\n2. PILARES ESSENCIAIS DA LEI PROMULGADA:\n- REAGRUPAMENTO FAMILIAR (Art. 98.º): Regra geral de residência legal prévia, com isenção e prioridade para menores, dependentes diretos e cônjuges com filhos em comum ou uniões de facto comprovadas.\n- PRAZOS DECISÓRIOS (90 DIAS): Imposição de prazos máximos não prorrogáveis para a decisão de processos administrativos para combater a inércia e pendências na AIMA.\n- VISTOS CONSULARES PRÉVIOS OBRIGATÓRIOS: Confirmação definitiva da extinção da Manifestação de Interesse (Art. 88/89 sem visto). Todas as entradas para trabalho, estudo ou investimento exigem vistos consulares prévios obtidos antes da viagem (Vistos D1, D2, D3, D7, D8 ou Visto de Procura de Trabalho).\n- AUTORIZAÇÃO CPLP: Consolidação da aceitação e mobilidade no espaço europeu Schengen mediante apresentação de título físico ou passaporte com visto consular.';

-- 6. Inserção idempotente dos 2 nodos novos com marca de proveniência blindada (created_by_migration = 'bloco1_saber_ia_v7')
--    SET LOCAL autoriza apenas esta transação; se algum UUID/tópico já existisse, WHERE NOT EXISTS evita sobreescrita.
SET LOCAL mira.active_migration = 'bloco1_saber_ia_v7';

INSERT INTO public.ai_knowledge (id, topic, information, category, url, is_verified, created_by_migration)
SELECT v.id::uuid, v.topic, v.information, v.category, v.url, true, 'bloco1_saber_ia_v7'
FROM (VALUES
  (
    '00000001-b10c-4a01-8001-000000000001',
    'Lei da Nacionalidade — Lei Orgânica n.º 1/2026 (7 e 10 anos)',
    'Lei Orgânica n.º 1/2026, de 18 de maio (Diário da República, 1.ª série, n.º 95; em vigor desde 19/05/2026; altera a Lei n.º 37/81): (1) Naturalização por residência legal (Art. 6.º, n.º 1, al. b) e Art. 15.º, n.º 3): exige 7 anos de residência legal para cidadãos nacionais de países de língua oficial portuguesa (CPLP) e de Estados-membros da União Europeia, e 10 anos para restantes nacionalidades. Nos termos do Art. 15.º, n.º 3, a soma dos períodos de residência legal pode abranger períodos seguidos ou interpolados dentro de um intervalo máximo de 9 anos (CPLP/UE) e de 12 anos (restantes nacionalidades); (2) Filhos de estrangeiros nascidos em Portugal — duas vias distintas: (a) Atribuição de nacionalidade originária (Art. 1.º, n.º 1, al. f)): exige que um dos progenitores resida legalmente em Portugal há pelo menos 5 anos no momento do nascimento; (b) Naturalização de menores nascidos em Portugal (Art. 6.º, n.º 2): regime próprio em que os 5 anos de residência legal de um progenitor são aferidos no momento do pedido, exigindo-se igualmente a frequência regular da escolaridade obrigatória, quando aplicável; (3) Revogação expressa dos n.os 5, 7 e 13 do Art. 6.º (extinção da via para descendentes de judeus sefarditas para novos pedidos); (4) Requisitos de integração e adesão democrática (Art. 6.º, n.º 1, alíneas c), d) e e)): comprovação de conhecimento suficiente da língua portuguesa, cultura, história e símbolos nacionais (al. c)), conhecimento dos direitos e deveres fundamentais e da organização política do Estado português (al. d)) e declaração solene de adesão aos princípios fundamentais do Estado de direito democrático (al. e)); (5) Idoneidade e registo criminal (Art. 6.º, n.º 1, al. f) e Art. 6.º, n.º 11, retificado pela Declaração de Retificação n.º 17/2026/1, DR 1.ª série, n.º 95, de 18 de maio de 2026): a Declaração de Retificação n.º 17/2026/1 corrigiu especificamente o limiar de prova no Art. 6.º, n.º 11 para a inexistência de condenação transitada em julgado com pena de prisão efetiva superior a 3 anos (em vez da referência inicial a pena igual ou superior a 2 anos); (6) Norma transitória (Art. 7.º, n.º 2): aos procedimentos administrativos pendentes à data de entrada em vigor (19/05/2026) continua a aplicar-se a Lei n.º 37/81 na redação anterior.',
    'Residência & Vistos',
    'https://diariodarepublica.pt/dr/detalhe/lei-organica/1-2026-1123539996'
  ),
  (
    '00000001-b10c-4a01-8001-000000000002',
    'Lei n.º 62/2026 — Fim do Deferimento Tácito e Prazos AIMA',
    'Lei n.º 62/2026, de 10 de setembro (Diário da República, 1.ª série, n.º 176; em vigor desde 11/09/2026; altera a Lei n.º 23/2007 e a Lei n.º 27/2008): (1) Revogação do deferimento tácito (Art. 82.º, n.º 7): revogado expressamente o n.º 7 do Art. 82.º da Lei n.º 23/2007; (2) Prazo para concessão de autorização de residência (Art. 82.º, n.º 5): prazo de 90 dias, prorrogável por 30 dias em circunstâncias excecionais e justificadas (delimitado estritamente a pedidos de concessão de AR; o regime de renovação tem tratamento próprio); (3) Prazos de abandono voluntário — dois regimes distintos: (a) Art. 138.º, n.º 1: prazo de 20 a 30 dias em situações de indeferimento de pedidos de permanência ou residência, ou cancelamento de visto ou título de residência, prorrogável nos termos do Art. 138.º, n.º 3; (b) Art. 160.º, n.º 1: prazo de 10 a 20 dias para decisões de afastamento ou expulsão, igualmente prorrogável nos termos do Art. 138.º, n.º 3; (4) Articulação com o regime consular e o visto de procura de trabalho qualificado: o reforço das vias consulares prévias e o Visto para Procura de Trabalho Qualificado (Art. 57.º-A) assentam igualmente na Lei n.º 61/2025, de 22 de outubro (e no Decreto-Lei n.º 37-A/2024), articulando-se com o quadro atualizado pela Lei n.º 62/2026.',
    'Residência & Vistos',
    'https://diariodarepublica.pt/dr/detalhe/lei/62-2026-1168979170'
  )
) AS v(id, topic, information, category, url)
WHERE NOT EXISTS (
    SELECT 1 FROM public.ai_knowledge k
    WHERE k.id = v.id::uuid OR k.topic = v.topic
)
ON CONFLICT (id) DO NOTHING;

SET LOCAL mira.active_migration = '';

COMMIT;
