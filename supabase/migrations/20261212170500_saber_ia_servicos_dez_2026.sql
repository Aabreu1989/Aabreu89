-- ============================================================================
-- ATUALIZAÇÃO COMPLEMENTAR SABER IA — SERVIÇOS PÚBLICOS & LEIS (DEZEMBRO 2026)
-- Projeto Alvo: zqoxqkyfzaywsgngiydx (Mira Imigrante)
-- Estado: PROPOSTA READ-ONLY (aguarda autorização explícita antes de executar)
-- Pré-condição: Executar APÓS Bloco 1 V7 (ou em conjunto via transação única).
-- Todas as instruções incluem guarda exata do estado live pré-existente no catálogo.
-- ============================================================================

BEGIN;

-- 1. AIMA: Vistos e Atendimento 2026 (12a90388) — Portal de Renovações + fim de renovações no IRN
UPDATE public.ai_knowledge
SET information = 'Os agendamentos e renovações de títulos de residência na AIMA são realizados por via digital. A Manifestação de Interesse foi extinta; os novos pedidos exigem visto consular prévio ou enquadramento taxativo no Artigo 122.º. As renovações de autorização de residência decorrem no Portal de Renovações da AIMA (portal-renovacoes.aima.gov.pt), deixando os balcões do IRN de processar renovações comuns. Para atualização de NIF, NISS, morada ou suporte técnico de acesso, utilize contactenos.aima.gov.pt.',
    url = 'https://portal-renovacoes.aima.gov.pt'
WHERE id = '12a90388-fd9b-49c5-8086-ceadf3e2bae2'
  AND is_verified IS TRUE
  AND topic = 'AIMA: Vistos e Atendimento 2026'
  AND url IS NULL
  AND information = 'Os agendamentos e renovações de títulos de residência na AIMA são realizados de forma digital. A Manifestação de Interesse foi extinta; todos os novos processos exigem visto consular prévio ou enquadramento em regimes especiais como o Artigo 122.º.';

-- 2. NIF (0bf628bc) — Representação fiscal + e-Balcão + Balcão Único (Espaço Cidadão)
UPDATE public.ai_knowledge
SET information = 'O NIF é o identificador fiscal em Portugal. Para não residentes com morada fora da UE/EEE continua a ser exigida a nomeação de representante fiscal residente em Portugal (pedido à distância via e-Balcão da AT por representante com procuração); para residentes na UE/EEE é facultativa salvo rendimentos sujeitos em Portugal. Cidadãos estrangeiros com morada em Portugal (requerentes/titulares de AR, UE ou proteção internacional) podem solicitar NIF + NISS + Número Nacional de Utente (SNS) de uma só vez no Balcão Único dos Espaços Cidadão habilitados (passaporte + Chave Móvel Digital).',
    url = 'https://www.portaldasfinancas.gov.pt'
WHERE id = '0bf628bc-7ac0-4f0d-86fb-2f74955915d0'
  AND is_verified IS TRUE
  AND topic = 'NIF (Número de Identificação Fiscal)'
  AND url IS NULL
  AND information = 'O NIF é o identificador fiscal em Portugal. Para não residentes de países fora da UE/EEE, em 2026, continua a ser exigida a nomeação de um representante fiscal residente para a atribuição inicial do NIF.';

-- 3. NISS (8cfd6293) — NISS na Hora / Segurança Social Direta + Balcão Único + atualização na AIMA
UPDATE public.ai_knowledge
SET information = 'O NISS é essencial para exercer atividade profissional e obter proteção social em Portugal. Pode ser pedido online via Segurança Social Direta / NISS na Hora (passaporte válido e contrato, início de atividade ou promessa de contrato) ou conjuntamente com NIF e Número Nacional de Utente (SNS) no Balcão Único dos Espaços Cidadão habilitados (para estrangeiros com morada em Portugal). Após emissão, comunique/atualize o NISS na ficha da AIMA via contactenos.aima.gov.pt.',
    url = 'https://www.seg-social.pt'
WHERE id = '8cfd6293-c1de-4497-b427-9798dca809c4'
  AND is_verified IS TRUE
  AND topic = 'NISS (Número de Identificação de Segurança Social)'
  AND url IS NULL
  AND information = 'O NISS é essencial para exercer atividade profissional remunerada em Portugal. Pode ser obtido online (NISS na Hora) por cidadãos estrangeiros, exigindo a submissão de passaporte válido e contrato de trabalho, início de atividade ou declaração de promessa de contrato.';

-- 4. Troca de Carta de Condução IMT (4339c6d5) — IMT Online exclusivo + DL 46/2022 + QR Code CNH
UPDATE public.ai_knowledge
SET information = 'Todos os pedidos de troca de carta de condução estrangeira são submetidos exclusivamente online no Portal de Serviços do IMT (imtonline.pt), sem atendimento presencial inicial aos balcões. Condutores da CPLP e OCDE (Decreto-Lei n.º 46/2022) podem conduzir em Portugal sem troca obrigatória enquanto o título estiver válido, tiver menos de 15 anos desde a emissão/renovação e idade inferior a 60 anos (validade territorial restrita a Portugal). Países sem acordo exigem troca obrigatória após fixação de residência (prazos legais: 90 dias sem exame / até 2 anos; após 2 anos exame prático). O Atestado Médico Eletrónico é enviado diretamente pelo médico via DGS, e a CNH brasileira com Código QR dispensa em regra certidão consular de autenticidade.',
    url = 'https://www.imtonline.pt'
WHERE id = '4339c6d5-3b51-47de-bf8a-f390be45dcac'
  AND is_verified IS TRUE
  AND topic = 'Troca de Carta de Condução (IMT 2026)'
  AND url IS NULL
  AND information = 'Em 2026, cidadãos com cartas de países CPLP e OCDE podem conduzir em Portugal, devendo registar a carta no IMT no prazo de 2 anos. Cidadãos de outros países sem acordo bilateral devem obrigatoriamente requerer a troca de carta no prazo de 185 dias após obtenção de residência. O Atestado Médico Eletrónico emitido por médico português é obrigatório para o processo.';

-- 5. Utente SNS (ae5c90c5) — Centro de Saúde / RNU + Balcão Único + Certidão Domicílio Fiscal
UPDATE public.ai_knowledge
SET information = 'O Número Nacional de Utente (NNU) garante acesso ao Serviço Nacional de Saúde (SNS) e ao portal SNS 24. A inscrição no Registo Nacional de Utentes (RNU) pode ser efetuada no Centro de Saúde da área de residência (com passaporte/título, NIF e comprovativo de morada — contrato registado na AT, Certidão de Domicílio Fiscal ou atestado da junta) ou em pedido conjunto com NIF e NISS no Balcão Único dos Espaços Cidadão habilitados (para residentes/requerentes com morada em Portugal). Situações sem título definitivo seguem enquadramento específico para cuidados de saúde no SNS.',
    url = 'https://www.gov.pt'
WHERE id = 'ae5c90c5-0084-4931-bcc1-3cabcd2b415f'
  AND is_verified IS TRUE
  AND topic = 'Utente SNS (Número de Utente de Saúde)'
  AND url IS NULL
  AND information = 'O acesso ao Serviço Nacional de Saúde (SNS) exige a inscrição no Centro de Saúde da área de residência para atribuição do Número de Utente (RNUT). Requer apresentação de documento de identificação (passaporte/título de residência) e comprovativo de morada oficial (contrato de arrendamento ou atestado da junta).';

COMMIT;
