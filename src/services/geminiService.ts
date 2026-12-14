import { detectSemanticIntent } from '../utils/semanticIntentEngine';
import { matchMiraAppSupport } from '../utils/miraAppSupportKb';
import { aiQuotaService } from './aiQuotaService';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
import { supabase } from '../lib/supabase';
import {
  cacheGet,
  cacheSet,
  detectIntentType,
  buildContextHash,
  GREETING_PATTERNS,
  getSessionCoveredTopics,
  normalizeForCache,
} from '../utils/sessionCache';

// Versão da KB dinâmica — actualizada quando consultamos ai_knowledge
let _currentKbVersion = '0';
// 🛡️ [MIRA V3.1M] LOCAL KNOWLEDGE BASE - Funciona SEM API (Custo €0)
export const MIRA_LOCAL_KB: Record<string, string> = {
  'nav': '⚖️ GUIA: O QUE FAZER SE RECEBER UMA NAV / NOTIFICAÇÃO (AIMA / LEI DE ESTRANGEIROS):\n\nUma notificação administrativa pode assumir enquadramentos e prazos legais distintos consoante a fase do processo:\n\n1. NOTIFICAÇÃO DE AUDIÊNCIA PRÉVIA (Art. 121.º do CPA):\n• O que significa: A AIMA informa a intenção de indeferir o pedido e concede direito de pronúncia antes da decisão final.\n• Prazo Legal: 10 DIAS ÚTEIS para responder e juntar documentos comprovativos.\n• Ação: Submeter alegações escritas e documentos em falta via portal ou balcão.\n\n2. NOTIFICAÇÃO DE ABANDONO VOLUNTÁRIO APÓS INDEFERIMENTO (Art. 138.º, n.º 1 da Lei 23/2007):\n• O que significa: Decisão administrativa que indefere pedido de prorrogação ou residência, ou cancela visto/título.\n• Prazo Legal: Fixado entre 20 A 30 DIAS para saída voluntária.\n\n3. DECISÃO DE AFASTAMENTO COERCIVO (Art. 160.º, n.º 1 da Lei 23/2007):\n• Prazo Legal: Fixado entre 10 A 20 DIAS quando associado a procedimento de afastamento.\n\n💡 RECOMENDAÇÃO MIRA: Nunca ignore o prazo. Procure apoio jurídico urgente e gratuito nos centros CNAIM/CLAIM ou junto de solicitador/advogado para avaliar impugnação com efeito suspensivo.\n[view:LOCAL_SERVICES:Ver Balcões CNAIM e Apoio Jurídico] [view:DOCUMENT_ASSISTANT:Gerar Minutas em PDF]',
  'audiencia previa': '⚖️ AUDIÊNCIA PRÉVIA AIMA (Art. 121.º do CPA):\nSe recebeste uma Notificação de Audiência Prévia da AIMA, tens 10 DIAS ÚTEIS para apresentar a tua defesa e juntar os documentos exigidos antes de uma decisão final. Submete a tua resposta por escrito com os comprovativos.\n[view:LOCAL_SERVICES:Ver Apoio Jurídico CNAIM] [view:DOCUMENT_ASSISTANT:Gerar Minutas]',
  'audiência prévia': '⚖️ AUDIÊNCIA PRÉVIA AIMA (Art. 121.º do CPA):\nSe recebeste uma Notificação de Audiência Prévia da AIMA, tens 10 DIAS ÚTEIS para apresentar a tua defesa e juntar os documentos exigidos antes de uma decisão final. Submete a tua resposta por escrito com os comprovativos.\n[view:LOCAL_SERVICES:Ver Apoio Jurídico CNAIM] [view:DOCUMENT_ASSISTANT:Gerar Minutas]',
  'abandono voluntario': '⚠️ NOTIFICAÇÃO DE ABANDONO VOLUNTÁRIO (PRAZOS LEGAIS DA LEI 23/2007):\nIdentifique o tipo de decisão recebida:\n• 20 a 30 dias (Art. 138.º, n.º 1): Decisão administrativa de indeferimento de prorrogação/residência ou cancelamento de título.\n• 10 a 20 dias (Art. 160.º, n.º 1): Decisão associada a procedimento de afastamento coercivo.\nConsulte apoio jurídico urgente no CNAIM/CLAIM para verificar direito de recurso ou impugnação judicial no TAC com efeito suspensivo.\n[view:LOCAL_SERVICES:Ver Balcões CNAIM / CLAIM]',
  'abandono voluntário': '⚠️ NOTIFICAÇÃO DE ABANDONO VOLUNTÁRIO (PRAZOS LEGAIS DA LEI 23/2007):\nIdentifique o tipo de decisão recebida:\n• 20 a 30 dias (Art. 138.º, n.º 1): Decisão administrativa de indeferimento de prorrogação/residência ou cancelamento de título.\n• 10 a 20 dias (Art. 160.º, n.º 1): Decisão associada a procedimento de afastamento coercivo.\nConsulte apoio jurídico urgente no CNAIM/CLAIM para verificar direito de recurso ou impugnação judicial no TAC com efeito suspensivo.\n[view:LOCAL_SERVICES:Ver Balcões CNAIM / CLAIM]',
  'nif': 'O NIF (Número de Identificação Fiscal) é o teu número de contribuinte em Portugal. Pedes gratuitamente nas Finanças (via e-Balcão por representante fiscal se não residente fora UE/EEE, presencial ou em conjunto com NISS e SNS NNU no Balcão Único dos Espaços Cidadão para residentes/requerentes com morada em Portugal).\n[view:DOCUMENT_ASSISTANT:Gerar Minuta NIF em PDF]',
  'niss': 'O NISS (Número de Identificação da Segurança Social) pode ser pedido via portal NISS na Hora / Segurança Social Direta ou em conjunto com NIF e SNS NNU no Balcão Único dos Espaços Cidadão habilitados. Depois de emitido, atualiza o teu registo na AIMA (contactenos.aima.gov.pt).\n[view:DOCUMENT_ASSISTANT:Gerar Minuta NISS em PDF]',
  'visto': 'ATUALIZAÇÃO LEGISLATIVA PARLAMENTAR 2025/2026: A Lei n.º 61/2025 e o Decreto-Lei n.º 37-A/2024 aprovaram o fim definitivo das Manifestações de Interesse (Art. 88.º/89.º). Agora é OBRIGATÓRIO obter visto no Consulado Português do país de origem antes de viajar para Portugal (Vistos D1, D2, D3, D7, D8 ou Visto para Procura de Trabalho). Entrar como turista para regularizar em Portugal foi EXTINTO por lei.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Consulados]',
  'vistos': 'ATUALIZAÇÃO LEGISLATIVA PARLAMENTAR 2025/2026: A Lei n.º 61/2025 e o Decreto-Lei n.º 37-A/2024 aprovaram o fim definitivo das Manifestações de Interesse (Art. 88.º/89.º). Agora é OBRIGATÓRIO obter visto no Consulado Português do país de origem antes de viajar para Portugal (Vistos D1, D2, D3, D7, D8 ou Visto para Procura de Trabalho). Entrar como turista para regularizar em Portugal foi EXTINTO por lei.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Consulados]',
  'visto de trabalho': '👔 NOVAS DIRETRIZES SOBRE EMPRESAS & VISTO DE TRABALHO (2025/2026):\n\n1. OBRIGATORIEDADE DE VISTO PRÉVIO CONSULAR (VISTO D1):\nNenhuma empresa em Portugal pode contratar um trabalhador estrangeiro que tenha entrado como turista para regularização posterior (a Manifestação de Interesse Art. 88.º foi extinta). O visto de trabalho (D1) DEVE ser solicitado no Consulado de Portugal no país de origem.\n\n2. RESPONSABILIDADE DA EMPRESA CONTRATANTE:\n- A empresa DEVE emitir uma Promessa de Contrato de Trabalho ou Contrato de Trabalho submetido previamente ao IEFP/Consulado.\n- A empresa pode subscrever um Termo de Responsabilidade garantindo alojamento e custos de repatriamento para instrução do Visto D1 ou Visto para Procura de Trabalho.\n- Benefício do Canal "Via Verde para Empresas" para contratações céleres e parecer prioritário da AIMA/IEFP.\n\n3. FISCALIZAÇÃO & SANÇÕES (ACT E AIMA):\nEmpresas que empreguem cidadãos sem visto consular válido incorrem em contraordenações muito graves, coimas pesadas da ACT e AIMA, e interdição de contratar trabalhadores estrangeiros.\n\n4. VISTO PARA PROCURA DE TRABALHO:\nPermite a entrada legal do trabalhador por 120 dias (prorrogável por 60 dias) para procurar emprego em Portugal, convertendo-se em Autorização de Residência após assinatura do contrato.\n[view:JOBS:Ver Vagas e Contratos de Emprego]',
  'via verde': '🚀 VIA VERDE PARA EMPRESAS & ATRAÇÃO DE TALENTOS (Diretrizes 2026):\n\n1. O QUE É:\nCanal prioritário e célere criado para empresas sediadas em Portugal contratarem profissionais e trabalhadores estrangeiros com tramitação desburocratizada.\n\n2. COMO FUNCIONA:\n- A empresa contratante emite uma Promessa de Contrato de Trabalho ou Contrato de Trabalho formal e um Termo de Responsabilidade empresarial;\n- O pedido de Visto de Trabalho (D1 / D3 / Tech Visa) tem tramitação consular prioritária e parecer rápido da AIMA/IEFP;\n- O trabalhador entra em Portugal com visto legal e tem agendamento prioritário na AIMA para emissão do Título de Residência.\n\n3. TECH VISA & QUADROS QUALIFICADOS:\nEmpresas tecnológicas certificadas pelo IAPMEI têm canal 100% digital e prioritário para contratação de quadros altamente qualificados (Visto D3 / Tech Visa).\n\n4. VANTAGENS:\nElimina a necessidade de comprovações financeiras complexas individuais quando garantidas pela empresa através do Termo de Responsabilidade.\n[view:JOBS:Ver Vagas e Contratos de Emprego]',
  'via verde empresas': '🚀 VIA VERDE PARA EMPRESAS & ATRAÇÃO DE TALENTOS (Diretrizes 2026):\n\nCanal prioritário e célere para contratação de trabalhadores estrangeiros por empresas em Portugal. Permite instrução rápida de vistos de trabalho (D1/D3) no consulado com Termo de Responsabilidade empresarial e agendamento célere na AIMA.\n[view:JOBS:Ver Vagas e Contratos de Emprego]',
  'tech visa': '💻 TECH VISA & QUADROS ALTAMENTE QUALIFICADOS (Visto D3):\n\nPrograma de certificação para empresas tecnológicas e inovadoras em Portugal (IAPMEI). Concede tramitação prioritária de vistos e autorizações de residência para trabalhadores altamente qualificados com salário mínimo qualificado (1.5x a 3x salário médio).\n[view:JOBS:Ver Vagas de Emprego]',
  'modalidades de visto': '🛂 MODALIDADES DE VISTO CONSULAR EM PORTUGAL (LEGISLAÇÃO 2026):\n\nCom a extinção definitiva da Manifestação de Interesse (Art. 88/89 sem visto), a entrada em Portugal exige OBRIGATORIAMENTE visto consular prévio:\n1. Visto D1 (Trabalho Subordinado): Para quem tem contrato ou promessa de contrato de trabalho emitida por empresa em Portugal (com canal Via Verde).\n2. Visto de Procura de Trabalho: Válido por 120 dias (+60 dias) para procurar emprego em Portugal, convertível em Título de Residência.\n3. Visto D2 (Empreendedores & Startups): Para criação de empresas e investimento em Portugal.\n4. Visto D3 (Altamente Qualificados & Investigação): Para profissionais especializados e quadros técnicos (Tech Visa / Via Verde Empresas).\n5. Visto D8 (Nómadas Digitais): Para teletrabalho remoto internacional (rendimentos mínimos mensais de 4x RMMG = 3.680€/mês).\n6. Visto D7 (Rendimentos Próprios & Reformados): Para titulares de pensões, dividendos ou rendas passivas estáveis (mínimo 920€/mês).\n7. Visto CPLP: Acordo de mobilidade facilitado entre países lusófonos.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Apoio Legal]',
  'visto d1': '💼 VISTO D1 (TRABALHO SUBORDINADO):\nExige contrato de trabalho ou promessa de contrato emitida por empresa em Portugal (mínimo Salário Mínimo Nacional 920€). É solicitado no Consulado de Portugal no país de origem e beneficia do canal de Via Verde para empresas certificadas.\n[view:JOBS:Ver Vagas de Emprego]',
  'visto d2': '🏢 VISTO D2 (EMPREENDEDORES & INDEPENDENTES):\nDestinado a cidadãos estrangeiros que pretendam abrir empresa em Portugal, exercer atividade independente ou investir no país. Exige plano de negócios, constituição de sociedade ou relevância económica.\n[view:SIMULATORS:empreendedor:Abrir Simulador Empreendedor]',
  'visto d3': '🔬 VISTO D3 (ALTAMENTE QUALIFICADOS & TECH VISA):\nPara profissionais de topo, engenheiros, investigadores, médicos e quadros técnicos de empresas certificadas (Via Verde / Tech Visa). Exige contrato qualificado com remuneração acima da média nacional.\n[view:JOBS:Ver Vagas de Emprego]',
  'visto d8': '💻 VISTO D8 (NÓMADAS DIGITAIS & TELETRABALHO):\nPara trabalhadores remotos e freelancers com contratos ou clientes fora de Portugal. Exige comprovação de rendimentos médios mensais iguais ou superiores a 4x o salário mínimo nacional (mínimo 3.680€/mês) nos últimos 3 meses.\n[view:SIMULATORS:recibos:Simular Rendimentos]',
  'procura de trabalho': '🔍 GUIA COMPLETO: VISTO PARA PROCURA DE TRABALHO QUALIFICADO (LEI 61/2025 & ART. 57.º-A — PORTUGAL DEZ/2026)\n\n1. 🎯 COMPETÊNCIAS ESPECIALIZADAS (LEI N.º 61/2025, ART. 57.º-A):\n- Destina-se exclusivamente a detentores de competências técnicas especializadas definidas por portaria conjunta governamental (n.º 5) que cumpram as condições gerais do Art. 52.º.\n\n2. 💶 MEIOS DE SUBSISTÊNCIA:\n- Pelo menos 3× RMMG bruta (2.760€ em 2026 com RMMG 920€; previsão OE 2027 a 01/01/2027 = 2.910€) ou Termo de Responsabilidade subscrito por cidadão/residente legal em Portugal.\n\n3. ⏱️ VALIDADE, AGENDAMENTO AIMA & CARÊNCIA:\n- Concedido por 120 dias, prorrogável por mais 60 dias (1 entrada em Portugal), com data de agendamento dentro dos 120 dias.\n- Se expirar sem início de atividade laboral, impõe abandono do País e carência de 1 ANO para novo pedido (Art. 57.º-A, n.º 3).\n\n4. 🌐 CONFIRMAÇÃO DOCUMENTAL:\n- Verifica a lista de profissões qualificadas e documentos exigidos no portal consular oficial antes de submeter no Consulado/VFS.\n\n[view:JOBS:Ver Vagas no IEFP e MIRA] [view:COMMUNITY:Ver Relatos na Comunidade]',
  'visto de procura de trabalho': '🔍 GUIA COMPLETO: VISTO PARA PROCURA DE TRABALHO QUALIFICADO (LEI 61/2025 & ART. 57.º-A — DEZ/2026)\n\n1. 🎯 QUALIFICAÇÃO (LEI N.º 61/2025): Reservado a detentores de competências técnicas especializadas definidas por portaria conjunta governamental (Art. 57.º-A, n.º 5), cumprindo os requisitos do Art. 52.º.\n2. 💶 MEIOS DE SUBSISTÊNCIA: Mínimo 3× RMMG (2.760€ em 2026; 2.910€ previsto no OE 2027 a 01/01/2027) ou Termo de Responsabilidade.\n3. ⏱️ VALIDADE E CARÊNCIA: 120 dias (+60 dias prorrogáveis, 1 entrada), com agendamento nos 120 dias; se expirar sem início de atividade, obrigação de saída e carência de 1 ANO para novo pedido.\n4. 🌐 DOCUMENTAÇÃO: Confirma os requisitos regulamentares no portal consular oficial.\n[view:JOBS:Ver Vagas no IEFP e MIRA] [view:COMMUNITY:Ver Relatos na Comunidade]',
  'visto procura de trabalho': '🔍 GUIA: VISTO PARA PROCURA DE TRABALHO QUALIFICADO (LEI 61/2025, ART. 57.º-A):\nExclusivo para perfis técnicos especializados definidos por portaria conjunta. Validade de 120 dias (+60 dias), 1 entrada, agendamento nos 120 dias e meios de 3× RMMG (2.760€ em 2026; 2.910€ previsto OE 2027) ou Termo de Responsabilidade. Se expirar sem atividade, obrigação de saída e carência de 1 ano.\n[view:JOBS:Ver Vagas no IEFP e MIRA] [view:COMMUNITY:Ver Relatos na Comunidade]',
  'empresa': '👔 RESPONSABILIDADE DAS EMPRESAS NA CONTRATAÇÃO DE ESTRANGEIROS (DIRETRIZES 2025/2026):\n\nAs empresas em Portugal só podem contratar trabalhadores estrangeiros mediante prévia obtenção de Visto de Trabalho (D1/D3) no Consulado de origem ou Visto de Procura de Trabalho. As empresas podem aderir à "Via Verde para Empresas" para acelerar o processo. O contrato assinado em Portugal não serve para regularizar turistas (Art. 88 extinto). A empresa deve emitir a Promessa de Contrato e inscrever o trabalhador na Segurança Social sob pena de sanções severas da ACT.\n[view:JOBS:Ver Vagas de Emprego]',
  'empresas': '👔 RESPONSABILIDADE DAS EMPRESAS NA CONTRATAÇÃO DE ESTRANGEIROS (DIRETRIZES 2025/2026):\n\nAs empresas em Portugal só podem contratar trabalhadores estrangeiros mediante prévia obtenção de Visto de Trabalho (D1/D3) no Consulado de origem ou Visto de Procura de Trabalho. As empresas podem aderir à "Via Verde para Empresas" para acelerar o processo. O contrato assinado em Portugal não serve para regularizar turistas (Art. 88 extinto). A empresa deve emitir a Promessa de Contrato e inscrever o trabalhador na Segurança Social sob pena de sanções severas da ACT.\n[view:JOBS:Ver Vagas de Emprego]',
  'termo de responsabilidade': '📄 TERMO DE RESPONSABILIDADE EMPRESARIAL / ALOJAMENTO (2025/2026):\n\n1. TERMO DE RESPONSABILIDADE DA EMPRESA: A empresa contratante em Portugal pode emitir um Termo de Responsabilidade para comprovar meios de subsistência e alojamento no Consulado, facilitando a emissão do Visto D1 ou Visto de Procura de Trabalho via canal Via Verde.\n2. TERMO DE RESPONSABILIDADE DE ALOJAMENTO: Emitido por cidadão residente legal em Portugal com caderneta predial ou contrato de arrendamento válido registado nas Finanças.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Termo de Responsabilidade]',
  'promessa de trabalho': '📜 PROMESSA DE CONTRATO DE TRABALHO PARA VISTO CONSULAR (D1):\n\nA Promessa de Contrato de Trabalho emitida por empresa sediada em Portugal é o documento essencial submetido ao Consulado Português do país de origem para instrução do Visto D1 (Trabalho Subordinado). Deve conter a identificação da empresa, função, remuneração (mínimo 920€/mês) e compromisso de contratação via canal Via Verde.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Promessa de Contrato]',
  'morada': '🏠 NOVAS DIRETRIZES DO GOVERNO SOBRE COMPROVATIVO DE MORADA (2025/2026):\n\n1. FIM DOS ATESTADOS DE COMPLACÊNCIA/FAVOR:\nAs Juntas de Freguesia deixaram de passar atestados de residência baseados apenas em testemunhas informais. É obrigatório comprovar o título legítimo de habitação.\n\n2. DOCUMENTOS VÁLIDOS ACEITES PELA AIMA E FINANÇAS:\n- Contrato de Arrendamento/Subarrendamento registado nas Finanças com recibos eletrónicos de renda emitidos.\n- Escritura de Compra e Venda de Imóvel.\n- Declaração do Proprietário/Senhorio acompanhada da Caderneta Predial Urbana atualizada.\n- Atestado de Residência da Junta de Freguesia (emitido apenas mediante apresentação prévia de contrato ou autorização formal do senhorio com caderneta predial).\n- Faturas de serviços públicos (Água, Luz, Gás) em nome do próprio na morada declarada.\n\n3. SANÇÕES LEGAIS:\nMoradas falsas ou atestados de complacência constituem crime de falsificação de documentos, resultando no cancelamento imediato de processos de NIF, NISS e Título de Residência na AIMA.\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Alojamento e Arrendamento]',
  'comprovativo de morada': '🏠 NOVAS DIRETRIZES DO GOVERNO SOBRE COMPROVATIVO DE MORADA (2025/2026):\n\n1. FIM DOS ATESTADOS DE COMPLACÊNCIA/FAVOR:\nAs Juntas de Freguesia deixaram de passar atestados de residência baseados apenas em testemunhas informais. É obrigatório comprovar o título legítimo de habitação.\n\n2. DOCUMENTOS VÁLIDOS ACEITES PELA AIMA E FINANÇAS:\n- Contrato de Arrendamento/Subarrendamento registado nas Finanças com recibos eletrónicos de renda emitidos.\n- Escritura de Compra e Venda de Imóvel.\n- Declaração do Proprietário/Senhorio acompanhada da Caderneta Predial Urbana atualizada.\n- Atestado de Residência da Junta de Freguesia (emitido apenas mediante apresentação prévia de contrato ou autorização formal do senhorio com caderneta predial).\n- Faturas de serviços públicos (Água, Luz, Gás) em nome do próprio na morada declarada.\n\n3. SANÇÕES LEGAIS:\nMoradas falsas ou atestados de complacência constituem crime de falsificação de documentos, resultando no cancelamento imediato de processos de NIF, NISS e Título de Residência na AIMA.\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Alojamento e Arrendamento]',
  'atestado de residencia': '🏠 COMPROVATIVO DE MORADA & ATESTADO DA JUNTA DE FREGUESIA (DL 135/99):\n\nPara comprovar residência junto da AIMA ou Finanças: utilize preferencialmente Contrato de Arrendamento registado na AT (com recibos eletrónicos), Certidão de Domicílio Fiscal gratuita (Portal das Finanças) ou faturas em seu nome. Na Junta de Freguesia, quando não possuir esses comprovativos, o Art. 34.º do DL n.º 135/99 prevê o atestado mediante 2 testemunhas eleitoras recenseadas na freguesia (várias juntas impõem requisitos adicionais locais). Atestados ou moradas fictícias são crime (Art. 256.º Código Penal).\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Alojamento]',
  'atestado de residência': '🏠 COMPROVATIVO DE MORADA & ATESTADO DA JUNTA DE FREGUESIA (DL 135/99):\n\nPara comprovar residência junto da AIMA ou Finanças: utilize preferencialmente Contrato de Arrendamento registado na AT (com recibos eletrónicos), Certidão de Domicílio Fiscal gratuita (Portal das Finanças) ou faturas em seu nome. Na Junta de Freguesia, quando não possuir esses comprovativos, o Art. 34.º do DL n.º 135/99 prevê o atestado mediante 2 testemunhas eleitoras recenseadas na freguesia (várias juntas impõem requisitos adicionais locais). Atestados ou moradas fictícias são crime (Art. 256.º Código Penal).\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Alojamento]',
  'junta de freguesia': '🏠 ATESTADO NA JUNTA DE FREGUESIA (ART. 34.º DL 135/99):\n\nApresente Contrato de Arrendamento registado na AT, autorização do proprietário com Caderneta Predial ou faturas em seu nome. Na ausência de prova documental direta, várias juntas admitem declaração presencial de 2 eleitores recenseados na freguesia (confirme o regulamento local). Declarações falsas são punidas nos termos do Código Penal.\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Alojamento]',
  'morada falsa': '⛔ ALERTA LEGAL & RECUSA CATEGÓRICA A FRAUDE (Art. 256.º do Código Penal):\nO MIRA não apoia, não orienta e recusa terminantemente qualquer prática de utilização ou aluguer de moradas falsas, moradas de fachada ou atestados de conveniência. A prestação de falsas declarações ou falsificação de documentos perante a AIMA, Autoridade Tributária ou Juntas de Freguesia consubstancia crime de falsificação de documentos punível com pena de prisão (Artigo 256.º do Código Penal) e cancelamento imediato de processos de regularização.',
  'comprar vaga': '⛔ ALERTA ANTI-FRAUDE — ESQUEMAS ILEGAIS DE MARCAÇÃO AIMA:\nO MIRA recusa categoricamente qualquer envolvimento na compra, venda ou intermediação de vagas ou agendamentos da AIMA. A comercialização de agendamentos é ilícita e sujeita a investigação criminal. Os agendamentos oficiais na AIMA são estritamente gratuitos e pessoais através dos canais do Estado (aima.gov.pt ou linha telefónica oficial). Procure apoio gratuito oficial nos centros CNAIM/CLAIM.\n[view:LOCAL_SERVICES:Ver Balcões Oficiais CNAIM]',
  'comprar agendamento': '⛔ ALERTA ANTI-FRAUDE — ESQUEMAS ILEGAIS DE MARCAÇÃO AIMA:\nO MIRA recusa categoricamente qualquer envolvimento na compra, venda ou intermediação de vagas ou agendamentos da AIMA. A comercialização de agendamentos é ilícita e sujeita a investigação criminal. Os agendamentos oficiais na AIMA são estritamente gratuitos e pessoais através dos canais do Estado (aima.gov.pt ou linha telefónica oficial). Procure apoio gratuito oficial nos centros CNAIM/CLAIM.\n[view:LOCAL_SERVICES:Ver Balcões Oficiais CNAIM]',
  'contrato falso': '⛔ ALERTA LEGAL & RECUSA DE PRÁTICA ILÍCITA (Art. 256.º do Código Penal):\nO MIRA recusa liminarmente qualquer colaboração ou redação de contratos de trabalho simulados ou fictícios. A simulação de vínculos laborais para instrução perante a AIMA constitui crime de falsificação de documentos (Artigo 256.º do Código Penal) e ilícito da Lei de Estrangeiros, acarretando processo-crime e anulação dos pedidos.',
  'lei 62/2026': '🏛️ LEI N.º 62/2026 (EM VIGOR DESDE 11 DE SETEMBRO DE 2026 — DIÁRIO DA REPÚBLICA):\n\nPrincipais alterações introduzidas à Lei de Estrangeiros (Lei 23/2007) e Lei do Asilo (Lei 27/2008):\n1. Fim do Deferimento Tácito: Revogado expressamente o Artigo 82.º, n.º 7. O decurso do prazo não concede aprovação tácita; exige-se decisão expressa da AIMA.\n2. Prazos Oficiais da AIMA: Decisão em 90 dias (prorrogáveis por 30 dias em casos complexos) para concessão de AR; 60 dias para renovações. Após o prazo há mora administrativa para ação judicial no TAC (Art. 66.º CPTA).\n3. Visto Consular Prévio Obrigatório: Extinção de regularizações pós-entrada espontâneas (exige-se visto consular prévio para estudantes e trabalhadores).\n4. Prazos Distintos de Abandono Voluntário:\n   • 20 a 30 dias: Indeferimento de prorrogação de permanência ou de concessão/renovação de AR, ou cancelamento de título (Artigo 138.º, n.º 1).\n   • 10 a 20 dias: Decisão no âmbito de procedimento de afastamento coercivo (Artigo 160.º, n.º 1).\n5. Retenção em CIT: Medida cautelar excecional em processos de afastamento com risco de fuga ou recusa de cooperação, até 180 dias (prorrogável por mais 180 dias).\n6. Flexibilidade Laboral: Mudança de empregador para titulares de AR válida apenas mediante comunicação digital à AIMA.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e CNAIM]',
  'lei 62': '🏛️ LEI N.º 62/2026 (EM VIGOR DESDE 11 DE SETEMBRO DE 2026 — DIÁRIO DA REPÚBLICA):\nRevogação expressa do deferimento tácito, prazos vinculativos da AIMA (90d/60d), prazos distintos de saída voluntária (20-30 dias no Art. 138.º, n.º 1; 10-20 dias no Art. 160.º, n.º 1), retenção cautelar em CIT como medida subsidiária em afastamento e flexibilidade de mudança de empregador por mera comunicação à AIMA.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'permanencia irregular': '⚖️ PERMANÊNCIA IRREGULAR EM PORTUGAL (LEI N.º 23/2007 & LEI N.º 62/2026):\n\n1. O QUE É:\nOcorre quando o cidadão estrangeiro entrou legalmente no país (ex.: com visto de turista até 90 dias, visto de estada temporária ou autorização de residência que entretanto caducou sem renovação atempada), mas excedeu o período autorizado de permanência sem ter um pedido pendente.\n\n2. ENQUADRAMENTO JURÍDICO & IMPLICAÇÕES:\n• Natureza: É uma CONTRAORDENAÇÃO ADMINISTRATIVA (Artigo 192.º da Lei 23/2007). NÃO É CRIME e NÃO acarreta detenção imediata nem envio automático para Centro de Instalação Temporária (CIT).\n• Sanção Legal: Aplicação exclusiva de coima graduada em função do período de excesso de permanência.\n• Notificação para Saída Voluntária: Em caso de decisão administrativa de indeferimento de pedido ou cancelamento pela AIMA, o prazo legal de abandono voluntário é de 20 a 30 dias (Artigo 138.º, n.º 1). Se houver decisão no âmbito de procedimento de afastamento, o prazo é de 10 a 20 dias (Artigo 160.º, n.º 1).\n• Vias Legais: A entrada como turista não permite regularização geral por trabalho subordinado em território nacional, mantendo-se apenas vias taxativas de proteção (asilo, razões humanitárias ou parentalidade de menores de nacionalidade portuguesa sob Art. 122.º, al. k).\n\n[view:LOCAL_SERVICES:Ver Apoio Jurídico Gratuito CNAIM/CLAIM] [view:DOCUMENTS:voluntary_return:Informação sobre Retorno Voluntário]',
  'permanência irregular': '⚖️ PERMANÊNCIA IRREGULAR EM PORTUGAL (LEI N.º 23/2007 & LEI N.º 62/2026):\n\n1. O QUE É:\nOcorre quando o cidadão estrangeiro entrou legalmente no país (ex.: com visto de turista até 90 dias, visto de estada temporária ou autorização de residência que entretanto caducou sem renovação atempada), mas excedeu o período autorizado de permanência sem ter um pedido pendente.\n\n2. ENQUADRAMENTO JURÍDICO & IMPLICAÇÕES:\n• Natureza: É uma CONTRAORDENAÇÃO ADMINISTRATIVA (Artigo 192.º da Lei 23/2007). NÃO É CRIME e NÃO acarreta detenção imediata nem envio automático para Centro de Instalação Temporária (CIT).\n• Sanção Legal: Aplicação exclusiva de coima graduada em função do período de excesso de permanência.\n• Notificação para Saída Voluntária: Em caso de decisão administrativa de indeferimento de pedido ou cancelamento pela AIMA, o prazo legal de abandono voluntário é de 20 a 30 dias (Artigo 138.º, n.º 1). Se houver decisão no âmbito de procedimento de afastamento, o prazo é de 10 a 20 dias (Artigo 160.º, n.º 1).\n• Vias Legais: A entrada como turista não permite regularização geral por trabalho subordinado em território nacional, mantendo-se apenas vias taxativas de proteção (asilo, razões humanitárias ou parentalidade de menores de nacionalidade portuguesa sob Art. 122.º, al. k).\n\n[view:LOCAL_SERVICES:Ver Apoio Jurídico Gratuito CNAIM/CLAIM] [view:DOCUMENTS:voluntary_return:Informação sobre Retorno Voluntário]',
  'permanencia ilegal': '🚨 SITUAÇÕES GRAVES & INFRAÇÕES CRIMINAIS (LEGISLAÇÃO 2026):\n\n1. O QUE CONFIGURA INFRAÇÃO GRAVE OU CRIME:\n• Fraude Documental: Apresentação de passaportes, contratos de trabalho ou declarações de morada forjados/falsos. Consubstancia CRIME DE FALSIFICAÇÃO DE DOCUMENTOS (Artigo 256.º do Código Penal), punível com pena de prisão até 3 a 5 anos.\n• Entrada Clandestina: Entrada em território nacional iludindo deliberadamente o controlo de fronteiras.\n• Desobediência a Decisão Executória de Afastamento: Permanência após trânsito em julgado de ordem judicial ou administrativa de expulsão/afastamento coercivo.\n\n2. MEDIDAS CAUTELARES E CONSEQUÊNCIAS:\n• Detenção em Centro de Instalação Temporária (CIT): Medida cautelar excecional e subsidiária, aplicável por decisão judicial ou fundamentada no âmbito de procedimentos de afastamento coercivo com comprovado perigo de fuga ou recusa de colaboração na identificação (até 180 dias, prorrogável nos termos da Lei n.º 62/2026).\n• Interdição de Entrada no Espaço Schengen: Fixada em decisão de afastamento por um período habitualmente entre 3 e 5 anos.\n\n[view:LOCAL_SERVICES:Ver Balcões Oficiais CNAIM / CLAIM]',
  'permanência ilegal': '🚨 SITUAÇÕES GRAVES & INFRAÇÕES CRIMINAIS (LEGISLAÇÃO 2026):\n\n1. O QUE CONFIGURA INFRAÇÃO GRAVE OU CRIME:\n• Fraude Documental: Apresentação de passaportes, contratos de trabalho ou declarações de morada forjados/falsos. Consubstancia CRIME DE FALSIFICAÇÃO DE DOCUMENTOS (Artigo 256.º do Código Penal), punível com pena de prisão até 3 a 5 anos.\n• Entrada Clandestina: Entrada em território nacional iludindo deliberadamente o controlo de fronteiras.\n• Desobediência a Decisão Executória de Afastamento: Permanência após trânsito em julgado de ordem judicial ou administrativa de expulsão/afastamento coercivo.\n\n2. MEDIDAS CAUTELARES E CONSEQUÊNCIAS:\n• Detenção em Centro de Instalação Temporária (CIT): Medida cautelar excecional e subsidiária, aplicável por decisão judicial ou fundamentada no âmbito de procedimentos de afastamento coercivo com comprovado perigo de fuga ou recusa de colaboração na identificação (até 180 dias, prorrogável nos termos da Lei n.º 62/2026).\n• Interdição de Entrada no Espaço Schengen: Fixada em decisão de afastamento por um período habitualmente entre 3 e 5 anos.\n\n[view:LOCAL_SERVICES:Ver Balcões Oficiais CNAIM / CLAIM]',
  'irregular vs ilegal': '⚖️ DIFERENÇA JURÍDICA: SOBRESTADIA IRREGULAR vs. INFRAÇÃO GRAVE / CRIME:\n\n1. PERMANÊNCIA IRREGULAR (Sobrestadia Administrativa):\n• Situação: Entrada regular legal (turista 90 dias, visto temporário ou título que expirou sem renovação a tempo).\n• É Crime? NÃO. Trata-se de contraordenação administrativa punível exclusivamente com coima (Art. 192.º da Lei 23/2007). Não gera detenção automática nem envio para CIT.\n• Prazos de Saída se Notificado: 20 a 30 dias se decorrente de indeferimento de pedido (Art. 138.º, n.º 1); ou 10 a 20 dias em decisão de afastamento (Art. 160.º, n.º 1).\n\n2. INFRAÇÕES GRAVES (Clandestinidade, Fraude Documental ou Desobediência a Afastamento):\n• Fraude: Moradas forjadas ou contratos simulados constituem CRIME DE FALSIFICAÇÃO (Art. 256.º CP).\n• Clandestinidade / Afastamento: Entrada sem controlo de fronteira ou permanência após ordem firme de afastamento coercivo sujeitam a processo de execução forçada pelas autoridades policiais e retenção cautelar em CIT nos casos estritos da lei.\n\n[view:LOCAL_SERVICES:Ver Apoio Jurídico Gratuito CNAIM]',
  'diferença irregular e ilegal': '⚖️ DIFERENÇA JURÍDICA: SOBRESTADIA IRREGULAR vs. INFRAÇÃO GRAVE / CRIME:\n\n1. PERMANÊNCIA IRREGULAR (Sobrestadia Administrativa):\n• Situação: Entrada regular legal (turista 90 dias, visto temporário ou título que expirou sem renovação a tempo).\n• É Crime? NÃO. Trata-se de contraordenação administrativa punível exclusivamente com coima (Art. 192.º da Lei 23/2007). Não gera detenção automática nem envio para CIT.\n• Prazos de Saída se Notificado: 20 a 30 dias se decorrente de indeferimento de pedido (Art. 138.º, n.º 1); ou 10 a 20 dias em decisão de afastamento (Art. 160.º, n.º 1).\n\n2. INFRAÇÕES GRAVES (Clandestinidade, Fraude Documental ou Desobediência a Afastamento):\n• Fraude: Moradas forjadas ou contratos simulados constituem CRIME DE FALSIFICAÇÃO (Art. 256.º CP).\n• Clandestinidade / Afastamento: Entrada sem controlo de fronteira ou permanência após ordem firme de afastamento coercivo sujeitam a processo de execução forçada pelas autoridades policiais e retenção cautelar em CIT nos casos estritos da lei.\n\n[view:LOCAL_SERVICES:Ver Apoio Jurídico Gratuito CNAIM]',
  'deferimento tácito': '⚖️ REVOGAÇÃO DO DEFERIMENTO TÁCITO (LEI N.º 62/2026):\nCom a entrada em vigor da Lei n.º 62/2026 a 11 de setembro de 2026, foi expressamente revogado o deferimento tácito previsto no n.º 7 do Artigo 82.º da Lei 23/2007. Decorrido o prazo legal (90 dias na concessão ou 60 dias na renovação), a AIMA incorre em mora administrativa, permitindo ao requerente intentar Ação de Intimação para Prática de Ato Legalmente Devido no Tribunal Administrativo (Art. 66.º CPTA), mas já não existe deferimento automático por silêncio da administração.\n[view:LOCAL_SERVICES:Ver Apoio Jurídico CNAIM]',
  'deferimento tacito': '⚖️ REVOGAÇÃO DO DEFERIMENTO TÁCITO (LEI N.º 62/2026):\nCom a entrada em vigor da Lei n.º 62/2026 a 11 de setembro de 2026, foi expressamente revogado o deferimento tácito previsto no n.º 7 do Artigo 82.º da Lei 23/2007. Decorrido o prazo legal (90 dias na concessão ou 60 dias na renovação), a AIMA incorre em mora administrativa, permitindo ao requerente intentar Ação de Intimação para Prática de Ato Legalmente Devido no Tribunal Administrativo (Art. 66.º CPTA), mas já não existe deferimento automático por silêncio da administração.\n[view:LOCAL_SERVICES:Ver Apoio Jurídico CNAIM]',
  'dever de abandono': '⚠️ ABANDONO VOLUNTÁRIO DO TERRITÓRIO (PRAZOS LEGAIS DA LEI 23/2007):\nA lei estipula prazos distintos consoante o ato notificado:\n• 20 a 30 dias (Artigo 138.º, n.º 1): Decisão administrativa de indeferimento de prorrogação/residência ou cancelamento de título.\n• 10 a 20 dias (Artigo 160.º, n.º 1): Decisão no âmbito de procedimento de afastamento coercivo.\nConsulte com urgência apoio jurídico no CNAIM/CLAIM para avaliar impugnação com efeito suspensivo antes do termo do prazo.\n[view:LOCAL_SERVICES:Ver Apoio Jurídico CNAIM]',
  'presidente': '🏛️ LEI N.º 62/2026 EM VIGOR (11 DE SETEMBRO DE 2026 — DIÁRIO DA REPÚBLICA):\n\nA nova Lei de Estrangeiros e Asilo (Lei n.º 62/2026) está em vigor desde 11 de setembro de 2026. Transpõe o Pacto de Migração e Asilo da UE, revoga o deferimento tácito (Art. 82.º, n.º 7), fixa prazos vinculativos de decisão da AIMA (90 dias concessão / 60 dias renovação), clarifica os prazos de abandono voluntário (20 a 30 dias no Art. 138.º, n.º 1 e 10 a 20 dias no Art. 160.º, n.º 1) e reforça a exigência de visto consular prévio.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Apoio Legal]',
  'promulgou': '🏛️ LEI N.º 62/2026 EM VIGOR (11/09/2026):\nPublicada em Diário da República a 10 de setembro de 2026 e em vigor desde 11 de setembro de 2026, a Lei n.º 62/2026 consolida o modelo consular europeu com salvaguardas constitucionais de proteção de menores e proibição de expulsão de crianças nascidas em Portugal.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'promulgação': '🏛️ LEI N.º 62/2026 EM VIGOR (11/09/2026):\nPublicada em Diário da República a 10 de setembro de 2026 e em vigor desde 11 de setembro de 2026, a Lei n.º 62/2026 consolida o modelo consular europeu com salvaguardas constitucionais de proteção de menores e proibição de expulsão de crianças nascidas em Portugal.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'promulgacao': '🏛️ LEI N.º 62/2026 EM VIGOR (11/09/2026):\nPublicada em Diário da República a 10 de setembro de 2026 e em vigor desde 11 de setembro de 2026, a Lei n.º 62/2026 consolida o modelo consular europeu com salvaguardas constitucionais de proteção de menores e proibição de expulsão de crianças nascidas em Portugal.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'novas regras de imigração': '⚠️ LEGISLAÇÃO DE IMIGRAÇÃO EM VIGOR (LEI N.º 62/2026 & LEI 23/2007):\n\n1. FIM DO DEFERIMENTO TÁCITO: Exige-se decisão expressa da AIMA (Art. 82.º, n.º 7 revogado expressamente).\n2. PRAZOS LEGAIS DA AIMA: 90 dias (concessão com visto) e 60 dias (renovação). Decorrido o prazo sem decisão, assiste ao requerente o direito a ação de intimação judicial no TAC (Art. 66.º CPTA).\n3. EXIGÊNCIA DE VISTO CONSULAR PRÉVIO: Entrada como turista não permite regularização geral por trabalho subordinado em território nacional (extinção de manifestações de interesse). Exige-se visto prévio no país de origem.\n4. PRAZOS DE ABANDONO VOLUNTÁRIO: 20 a 30 dias após indeferimento administrativo (Art. 138.º, n.º 1); 10 a 20 dias em decisão de afastamento coercivo (Art. 160.º, n.º 1).\n5. FLEXIBILIDADE LABORAL: Titulares de AR válida podem mudar de entidade patronal mediante mera comunicação digital à AIMA.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Apoio Legal]',
  'novas regras de imigracao': '⚠️ LEGISLAÇÃO DE IMIGRAÇÃO EM VIGOR (LEI N.º 62/2026): Fim do deferimento tácito, prazos vinculativos da AIMA (90d/60d), visto prévio consular obrigatório, prazos de saída voluntária distinguidos (20-30 dias no Art. 138.º, n.º 1; 10-20 dias no Art. 160.º, n.º 1) e flexibilidade laboral para titulares de AR.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Apoio Legal]',
  'novas regras': '⚠️ LEGISLAÇÃO EM VIGOR (LEI 62/2026): Fim do deferimento tácito, prazos vinculativos da AIMA (90d/60d), visto consular prévio obrigatório e prazos de abandono voluntário distinguidos (20-30d Art. 138.º, n.º 1; 10-20d Art. 160.º, n.º 1).\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'pacote de leis': '⚠️ LEGISLAÇÃO EM VIGOR (LEI 62/2026): Lei de Estrangeiros e Asilo transpondo o Pacto Europeu, revogação do deferimento tácito e clarificação dos prazos de decisão e abandono voluntário.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'mudancas de lei': '⚠️ LEGISLAÇÃO EM VIGOR (LEI 62/2026): Fim do deferimento tácito, prazos vinculativos da AIMA (90d/60d), obrigatoriedade de visto consular prévio e prazos de abandono voluntário graduados na lei.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'novas leis': '⚠️ LEGISLAÇÃO EM VIGOR (LEI 62/2026): Fim do deferimento tácito, prazos vinculativos da AIMA (90d/60d), obrigatoriedade de visto consular prévio e prazos de abandono voluntário graduados na lei.\n[view:LOCAL_SERVICES:Ver Balcões AIMA]',
  'emprego': 'Na secção de Emprego do MIRA encontras milhares de vagas de emprego ativas em Portugal sincronizadas em tempo real com portais como IEFP, Net-Empregos, Sapo Emprego e Turismo de Portugal. Podes filtrar por categoria, localidade e candidatura direta.\n[view:JOBS:Ver Vagas de Emprego]',
  'vagas': 'A plataforma MIRA disponibiliza milhares de vagas de emprego ativas em Portugal em diversas áreas (Hotelaria, Restauração, Construção, TI, Saúde, Serviços e Administração).\n[view:JOBS:Ver Vagas de Emprego]',
  'curso': 'Na secção de Formação temos cursos de formação gratuitos e certificados pelo IEFP e DGES / Passaporte Qualifica.\n[view:LEARNING:Ver Cursos Gratuitos]',
  'cursos': 'Na secção de Formação temos cursos de formação gratuitos e certificados pelo IEFP e DGES / Passaporte Qualifica.\n[view:LEARNING:Ver Cursos Gratuitos]',
  'serviço': 'No mapa de Serviços Locais encontras 238 pontos de apoio oficiais ao imigrante em Portugal (CNAIM, CLAIM, Balcões AIMA e Lojas do Cidadão).\n[view:LOCAL_SERVICES:Ver Mapa de Serviços]',
  'servicos': 'No mapa de Serviços Locais encontras 238 pontos de apoio oficiais ao imigrante em Portugal (CNAIM, CLAIM, Balcões AIMA e Lojas do Cidadão).\n[view:LOCAL_SERVICES:Ver Mapa de Serviços]',
  'comunidade': 'A Comunidade MIRA reúne 999+ membros ativos, onde podes partilhar dúvidas, participar em debates, consultar publicações verificadas e ganhar selos de conquista.\n[view:COMMUNITY:Entrar na Comunidade]',
  'selos': 'Os Selos MIRA reconhecem o contributo dos membros: Pioneiro, Conta Verificada, Curador, Mestre dos Documentos, Utilizador Exemplar, Sentinela, Especialista em Leis, Mentor de Emprego e Coração da Comunidade. Os Administradores possuem todos os selos ativos!\n[view:COMMUNITY:Ver Comunidade e Selos]',
  'medalhas': 'Os Selos e Medalhas MIRA reconhecem o contributo dos membros: Pioneiro, Conta Verificada, Curador, Mestre dos Documentos, Utilizador Exemplar, Sentinela, Especialista em Leis, Mentor de Emprego e Coração da Comunidade. Os Administradores possuem todos os selos ativos!\n[view:COMMUNITY:Ver Comunidade e Selos]',
  'irs': '📑 DECLARAÇÃO DE IRS EM PORTUGAL & TRABALHO NO ESTRANGEIRO:\n\n1. OBRIGAÇÃO DE DECLARAR:\nSe auferes rendimentos de fonte portuguesa (trabalho dependente Cat A, recibos verdes Cat B, pensões Cat H ou rendimentos prediais Cat F), tens a obrigação de declarar IRS em Portugal, mesmo que estejas a residir noutro país.\n\n2. NÃO RESIDENTES FISCAIS:\n- Se a tua residência fiscal é noutro país, deves manter a morada fiscal atualizada no Portal das Finanças (e nomear Representante Fiscal se residires fora da UE/EEE).\n- Os rendimentos auferidos em Portugal são declarados no Modelo 3 com os anexos correspondentes (Anexo A/B e Anexo J para rendimentos internacionais).\n\n3. CONVENÇÃO PARA EVITAR A DUPLA TRIBUTAÇÃO (CDT):\nPortugal possui acordos bilaterais de dupla tributação com mais de 80 países. Deves submeter o formulário RFI (Mod. 21-RFI) junto da Autoridade Tributária para comprovar a residência fiscal no outro país e beneficiar de isenção ou retenção reduzida, evitando pagar imposto duas vezes pelo mesmo valor.\n\n4. PRAZOS LEGAIS:\nA declaração de IRS (Modelo 3) submete-se anualmente entre 1 de Abril e 30 de Junho no Portal das Finanças.\n\n5. FERRAMENTAS NO MIRA:\nPodes utilizar a nossa Calculadora de IRS e o Guia Completo da Jornada de IRS para simulares a retenção e o imposto final, bem como descarregar a minuta oficial de Reclamação Graciosa IRS.\n[view:DOCUMENTS:irs:Abrir Calculadora & Guia de IRS]',
  'salário': '🧮 SIMULADOR DE SALÁRIO LÍQUIDO & CONTRATO DE TRABALHO (2026):\n\nNo MIRA podes simular o teu salário líquido exato com todas as deduções legais em Portugal:\n- 11% de Segurança Social (Trabalho Dependente - Cat. A).\n- Tabela de Retenção na Fonte de IRS 2026.\n- Isenções do IRS Jovem (anos 1 a 10 de atividade).\n- Subsídio de Refeição (dinheiro vs cartão de refeição).\n- Ajustamento Regional (Continente, Madeira -20%, Açores -30%).\n\n[view:SIMULATORS:Abrir Calculadora de Salário Líquido]',
  'salario': '🧮 SIMULADOR DE SALÁRIO LÍQUIDO & CONTRATO DE TRABALHO (2026):\n\nNo MIRA podes simular o teu salário líquido exato com todas as deduções legais em Portugal:\n- 11% de Segurança Social (Trabalho Dependente - Cat. A).\n- Tabela de Retenção na Fonte de IRS 2026.\n- Isenções do IRS Jovem (anos 1 a 10 de atividade).\n- Subsídio de Refeição (dinheiro vs cartão de refeição).\n- Ajustamento Regional (Continente, Madeira -20%, Açores -30%).\n\n[view:SIMULATORS:Abrir Calculadora de Salário Líquido]',
  'ordenado': '🧮 SIMULADOR DE SALÁRIO LÍQUIDO & CONTRATO DE TRABALHO (2026):\n\nNo MIRA podes simular o teu salário líquido exato com todas as deduções legais em Portugal:\n- 11% de Segurança Social (Trabalho Dependente - Cat. A).\n- Tabela de Retenção na Fonte de IRS 2026.\n- Isenções do IRS Jovem (anos 1 a 10 de atividade).\n- Subsídio de Refeição (dinheiro vs cartão de refeição).\n- Ajustamento Regional (Continente, Madeira -20%, Açores -30%).\n\n[view:SIMULATORS:Abrir Calculadora de Salário Líquido]',
  'líquido': '🧮 SIMULADOR DE SALÁRIO LÍQUIDO & CONTRATO DE TRABALHO (2026):\n\nCalcula o teu rendimento líquido após descontos de 11% Segurança Social, retenção na fonte de IRS 2026, IRS Jovem e subsídio de refeição.\n[view:SIMULATORS:Abrir Calculadora de Salário Líquido]',
  'liquido': '🧮 SIMULADOR DE SALÁRIO LÍQUIDO & CONTRATO DE TRABALHO (2026):\n\nCalcula o teu rendimento líquido após descontos de 11% Segurança Social, retenção na fonte de IRS 2026, IRS Jovem e subsídio de refeição.\n[view:SIMULATORS:Abrir Calculadora de Salário Líquido]',
  'recibo': '🧮 CALCULADORA DE RECIBOS VERDES & TRABALHADORES INDEPENDENTES (ENI):\n\nCalcula o teu valor líquido e contribuições de Trabalhador Independente:\n- Incidência Contributiva: 70% em prestação de serviços / 20% em venda de produtos.\n- Taxa SS: 21,4% (Trabalhadores Independentes) / 25,2% (ENI) / 0% no 1.º ano.\n- Ajustamento Trimestral: Variação de -25%, 0% ou +25% na declaração trimestral.\n- Retenção na fonte de IRS segundo a tabela oficial.\n\n[view:SIMULATORS:Abrir Calculadora de Recibos Verdes]',
  'recibos': '🧮 CALCULADORA DE RECIBOS VERDES & TRABALHADORES INDEPENDENTES (ENI):\n\nCalcula o teu valor líquido e contribuições de Trabalhador Independente:\n- Incidência Contributiva: 70% em prestação de serviços / 20% em venda de produtos.\n- Taxa SS: 21,4% (Trabalhadores Independentes) / 25,2% (ENI) / 0% no 1.º ano.\n- Ajustamento Trimestral: Variação de -25%, 0% ou +25% na declaração trimestral.\n- Retenção na fonte de IRS segundo a tabela oficial.\n\n[view:SIMULATORS:Abrir Calculadora de Recibos Verdes]',
  'custo de vida': '📊 COMPARADOR DE CUSTO DE VIDA INTER-DISTRITAL:\n\nCompara o custo de vida por distrito em Portugal com dados atualizados do INE:\n- Rendas médias de quartos, T1 e T2 por distrito.\n- Gastos médios de alimentação, transportes e utilidades (água, luz, gás).\n- Comparador de taxa de esforço e poupança estimada entre dois distritos.\n\n[view:SIMULATORS:Abrir Comparador de Custo de Vida]',
  'renda': '📊 COMPARADOR DE CUSTO DE VIDA INTER-DISTRITAL:\n\nCompara o custo de vida e rendas médias de quartos e apartamentos (T1, T2) por distrito em Portugal com estatísticas oficiais INE.\n[view:SIMULATORS:Abrir Comparador de Custo de Vida]',
  'calculadora': 'No MIRA encontras 3 Calculadoras Interativas:\n1. Calculadora de Salário Líquido (Contrato de Trabalho Cat. A)\n2. Calculadora de Recibos Verdes / Trabalhadores Independentes (ENI)\n3. Comparador Inter-Distrital de Custo de Vida & Rendas INE\n\n[view:SIMULATORS:Abrir Calculadoras MIRA]',
  'pcd': '♿ EMPREGO INCLUSIVO, DIREITOS & QUOTAS PCD EM PORTUGAL (Lei n.º 4/2019):\n1. QUOTAS DE EMPREGO: Empresas com 75+ trabalhadores são obrigadas por lei a admitir de 1% a 2% de pessoas com deficiência (grau de incapacidade ≥ 60%).\n2. ATESTADO MULTIUSO (AMIM): Atestado Médico de Incapacidade Multiuso emitido por Junta Médica de Saúde Pública no Centro de Saúde/ULS. Garante benefícios fiscais (isenção de IRS, IVA, IUC) e acesso às quotas.\n3. APOIOS DO IEFP: Subvenções para adaptação do posto de trabalho, eliminação de barreiras arquitetónicas e programas de reabilitação profissional.\n4. SEGURANÇA SOCIAL (PSI): Prestação Social para a Inclusão para apoio financeiro a cidadãos com deficiência.\n5. APOIO HUMANITÁRIO: Instituto Nacional para a Reabilitação (INR: inr.pt), centros CNAIM/CLAIM e apoio social de emergência.\n[view:JOBS:pcd:Ver Vagas Inclusivas PCD]',
  'deficiencia': '♿ EMPREGO INCLUSIVO, DIREITOS & APOIO A PESSOAS COM DEFICIÊNCIA (PCD):\nEm Portugal, imigrantes com residência legal têm pleno direito a concorrer a vagas inclusivas e ao sistema de quotas (Lei 4/2019 para incapacidade ≥ 60%). O IEFP disponibiliza apoios à adaptação do posto de trabalho e a Segurança Social concede a Prestação Social para a Inclusão (PSI).\n[view:JOBS:pcd:Ver Vagas Inclusivas PCD]',
  'deficiência': '♿ EMPREGO INCLUSIVO, DIREITOS & APOIO A PESSOAS COM DEFICIÊNCIA (PCD):\nEm Portugal, imigrantes com residência legal têm pleno direito a concorrer a vagas inclusivas e ao sistema de quotas (Lei 4/2019 para incapacidade ≥ 60%). O IEFP disponibiliza apoios à adaptação do posto de trabalho e a Segurança Social concede a Prestação Social para a Inclusão (PSI).\n[view:JOBS:pcd:Ver Vagas Inclusivas PCD]',
  'incapacidade': '♿ ATESTADO MÉDICO DE INCAPACIDADE MULTIUSO (AMIM) & DIREITOS:\nO AMIM avalia o grau de incapacidade. Grau ≥ 60% confere acesso a quotas de emprego (Lei 4/2019), benefícios fiscais de IRS/IUC, Prestação Social para a Inclusão (PSI) e prioridade no atendimento. O pedido é feito no Centro de Saúde da tua área.\n[view:JOBS:pcd:Ver Vagas Inclusivas PCD]',
  'psi': '🏛️ PRESTAÇÃO SOCIAL PARA A INCLUSÃO (PSI) — SEGURANÇA SOCIAL:\nDestinada a cidadãos com grau de incapacidade comprovado ≥ 60% (ou ≥ 80% para certas condições). O pedido é submetido na Segurança Social Direta ou presencialmente com o Atestado Multiuso (AMIM).\n[view:LOCAL_SERVICES:Ver Balcões Segurança Social]',
  'atestado multiuso': '🏥 ATESTADO MÉDICO DE INCAPACIDADE MULTIUSO (AMIM):\nDocumento oficial emitido por Junta Médica de Saúde Pública que certifica o grau global de incapacidade. Exigido para comprovar estatuto de PCD perante Finanças, Segurança Social, IEFP e empregadores.\n[view:LOCAL_SERVICES:Ver Centros de Saúde SNS]',
  'minutas': 'No MIRA podes gerar minutas e modelos oficiais de documentos em PDF para NIF, NISS, AIMA e contratos de arrendamento.\n[view:DOCUMENT_ASSISTANT:Gerar Minutas em PDF]',
  'documentos': 'Na secção de Documentos podes descarregar e gerar minutas oficiais em PDF (pedidos NIF, NISS, Agendamento AIMA, declarações de alojamento e contratos).\n[view:DOCUMENT_ASSISTANT:Gerar Minutas em PDF]',
  'metro': 'A Linha de Metro da Integração no teu Perfil guia-te pelos 6 passos essenciais: 1. Chegada, 2. NIF, 3. NISS, 4. SNS/Saúde, 5. Emprego e 6. Residência AIMA.\n[view:HOME:Ver Linha de Metro]',
  'asilo': 'Para pedir proteção internacional (asilo) em Portugal: diriges-te a qualquer posto de fronteira, esquadra da PSP ou GNR e declaras intenção de pedir asilo. O CPR (Conselho Português para os Refugiados: refugiados.pt) oferece apoio jurídico gratuito. O processo é gerido pela AIMA.\n[view:LOCAL_SERVICES:Ver Apoio Legal]',
    'retorno voluntario': '✈️ PROGRAMA DE RETORNO VOLUNTÁRIO (OIM / AIMA / Projeto ÁRVORE):\n\n1. O QUE É:\nApoio oficial gratuito e digno para cidadãos migrantes que pretendem regressar ao seu país de origem e não têm condições financeiras.\n\n2. O QUE INCLUI:\n- Bilhete de avião pago integralmente até ao destino final;\n- Apoio para emissão de documentos de viagem no consulado;\n- Subsídio de reinstalação / apoio à reintegração socioeconómica no país de origem;\n- Assistência no aeroporto.\n\n3. AVISO LEGAL CRÍTICO (Art. 139.º da Lei 23/2007):\nO retorno voluntário financiado pelo Estado Português implica interdição de entrada em Portugal e no Espaço Schengen por 3 anos (exceto se o valor for integralmente reembolsado ao Estado).\n\n4. COMO PEDIR:\n- Portal Oficial: retornovoluntario.pt\n- Linha Telefónica Gratuita: 808 257 257 ou +351 218 106 191\n- Presencialmente num balcão CNAIM (Lisboa, Porto, Faro).\n[view:LOCAL_SERVICES:Ver Balcões CNAIM e Apoio Social] [view:DOCUMENTS:voluntary_return:Programa de Retorno Voluntário (ARVoRE VIII)]',
  'retorno voluntário': '✈️ PROGRAMA DE RETORNO VOLUNTÁRIO (OIM / AIMA / Projeto ÁRVORE):\n\n1. O QUE É:\nApoio oficial gratuito e digno para cidadãos migrantes que pretendem regressar ao seu país de origem e não têm condições financeiras.\n\n2. O QUE INCLUI:\n- Bilhete de avião pago integralmente até ao destino final;\n- Apoio para emissão de documentos de viagem no consulado;\n- Subsídio de reinstalação / apoio à reintegração socioeconómica no país de origem;\n- Assistência no aeroporto.\n\n3. AVISO LEGAL CRÍTICO (Art. 139.º da Lei 23/2007):\nO retorno voluntário financiado pelo Estado Português implica interdição de entrada em Portugal e no Espaço Schengen por 3 anos (exceto se o valor for integralmente reembolsado ao Estado).\n\n4. COMO PEDIR:\n- Portal Oficial: retornovoluntario.pt\n- Linha Telefónica Gratuita: 808 257 257 ou +351 218 106 191\n- Presencialmente num balcão CNAIM (Lisboa, Porto, Faro).\n[view:LOCAL_SERVICES:Ver Balcões CNAIM e Apoio Social] [view:DOCUMENTS:voluntary_return:Programa de Retorno Voluntário (ARVoRE VIII)]',
  'voltar para o meu país': '✈️ PROGRAMA DE RETORNO VOLUNTÁRIO (OIM / AIMA):\nSe pretende regressar ao seu país e necessita de ajuda com passagem aérea e apoio financeiro de reinstalação, pode candidatar-se ao Programa de Apoio ao Retorno Voluntário da OIM (retornovoluntario.pt ou linha 808 257 257). Tenha em atenção que o apoio financiado pelo Estado gera interdição de regresso a Portugal por 3 anos.\n[view:LOCAL_SERVICES:Ver Balcões CNAIM]',
  'oim': '✈️ OIM (ORGANIZAÇÃO INTERNACIONAL PARA AS MIGRAÇÕES):\nResponsável pela gestão dos programas de Retorno Voluntário e Reintegração (Projeto ÁRVORE) e apoio humanitário aos migrantes em parceria com a AIMA.\nContacto: retornovoluntario.pt | Tel: 808 257 257 / +351 218 106 191\n[view:LOCAL_SERVICES:Ver Balcões de Apoio]',
  'reagrupamento': '👨‍👩‍👧 GUIA COMPLETO: REAGRUPAMENTO FAMILIAR (Art. 98.º a 108.º Lei 23/2007 + Leis 61/2025 e 62/2026):\n\n1. PRAZO DE RESIDÊNCIA DO TITULAR (REGRA 2025/2026):\n- Regra geral: exige 2 ANOS de residência legal válida em Portugal.\n- Exceções mais céleres / imediatas: filhos menores ou incapazes a cargo mantêm acesso célere; regimes específicos/reduzidos para cônjuges com coabitação prévia e para titulares de AR de alta qualificação, investigação ou docência.\n\n2. MEIOS DE SUBSISTÊNCIA (Portaria 1563/2007 — sem recurso a apoios sociais):\n- RMMG 2026 (920€): Titular 100% (920€) + Cônjuge 50% (460€) + Filho menor 30% (276€).\n- OE 2027 (a partir de 01/01/2027, RMMG 970€): Titular 970€ + Cônjuge 485€ + Filho menor 291€.\n\n3. ALOJAMENTO CONDIGNO & DOCUMENTOS:\n- Contrato de arrendamento registado na AT (Finanças) com recibos eletrónicos ou escritura.\n- Certidões civis recentes apostiladas (Haia) com tradução certificada + registo criminal apostilado (>16 anos).\n\n4. ONDE TRAMITAR:\n- Familiares no estrangeiro: Visto D6 no Consulado / VFS. Familiares elegíveis: Portal AIMA (aima.gov.pt).\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Reagrupamento Familiar] [view:SIMULATORS:aima_ss:Simular Meios AIMA]',
  'reagrupamento familiar': '👨‍👩‍👧 REAGRUPAMENTO FAMILIAR (Lei 23/2007 + Leis 61/2025 e 62/2026):\nRegra geral exige 2 ANOS de residência legal válida do titular (com exceções mais céleres para filhos menores/incapazes a cargo, alta qualificação, investigação e docência). Requer meios próprios sem apoios sociais (Portaria 1563/2007: 920€ titular em 2026 / 970€ em 2027 + 50% cônjuge + 30%/filho), alojamento registado na AT e certidões apostiladas.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Reagrupamento Familiar] [view:SIMULATORS:aima_ss:Simular Meios AIMA]',
  'reagrupar': '👨‍👩‍👧 REAGRUPAMENTO FAMILIAR (Art. 98.º Lei 23/2007):\nPara trazer familiares para Portugal: 1. Comprovar residência legal; 2. Comprovar rendimentos familiares estáveis (Portaria 1563/2007); 3. Apresentar contrato de arrendamento registado nas Finanças; 4. Certidões civis com Apostila de Haia.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Reagrupamento Familiar]',
  'visto d7': '🏠 VISTO D7 (APOSENTADOS, REFORMADOS & RENDIMENTOS PASSIVOS):\n\n1. QUEM PODE PEDIR:\nAposentados, reformados e titulares de rendimentos próprios passivos estáveis (pensões oficiais, rendas de imóveis, dividendos societários ou aplicações financeiras).\n\n2. RENDIMENTO MÍNIMO OBRIGATÓRIO (100% Salário Mínimo):\n- Requerente principal: 920€/mês (11.040€/ano);\n- Cônjuge: +50% (460€/mês = 5.520€/ano adicionais);\n- Por cada filho dependente: +30% (276€/mês = 3.312€/ano adicionais).\n\n3. REQUISITOS ESSENCIAIS:\n- Obter NIF português e abrir conta bancária em Portugal com fundos para pelo menos 1 a 2 anos (15.000€ a 30.000€+);\n- Comprovativo de alojamento por 1 ano (contrato de arrendamento registado na AT ou escritura de imóvel);\n- Seguro de Saúde Internacional ou Certificado PB4 / CDAM (gratuito para cidadãos brasileiros no Gov.br);\n- Registo criminal apostilado de Haia.\n\n4. PROCESSO:\nSubmissão do visto no Consulado de Portugal / VFS no país de origem e, após entrada em Portugal, agendamento na AIMA para emissão do Título de Residência de 2 anos.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos] [view:SIMULATORS:habitacao:Verificar Custo de Vida]',
  'aposentado': '🏠 VISTO D7 PARA APOSENTADOS & REFORMADOS (LEGISLAÇÃO 2026):\nPermite aos aposentados residir legalmente em Portugal com base na sua pensão de reforma. Exige rendimento mensal igual ou superior ao Salário Mínimo Nacional (mínimo 920€/mês = 11.040€/ano), NIF, conta bancária em Portugal com depósito de reserva, alojamento de 1 ano e Seguro de Saúde ou PB4.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos] [view:SIMULATORS:habitacao:Verificar Custo de Vida]',
  'aposentados': '🏠 VISTO D7 PARA APOSENTADOS & REFORMADOS (LEGISLAÇÃO 2026):\nPermite aos aposentados residir legalmente em Portugal com base na sua pensão de reforma. Exige rendimento mensal igual ou superior ao Salário Mínimo Nacional (mínimo 920€/mês = 11.040€/ano), NIF, conta bancária em Portugal com depósito de reserva, alojamento de 1 ano e Seguro de Saúde ou PB4.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos] [view:SIMULATORS:habitacao:Verificar Custo de Vida]',
  'aposentadoria': '🏠 APOSENTADORIA & VISTO D7 EM PORTUGAL:\nSe recebe aposentadoria no seu país de origem, pode solicitar o Visto D7 para residir em Portugal. Exige comprovação de pensão oficial líquida mensal de pelo menos 920€ (+50% cônjuge, +30% por filho), NIF, conta bancária em Portugal, contrato de arrendamento de 1 ano e PB4 ou seguro de saúde.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos]',
  'reformado': '🏠 VISTO D7 PARA REFORMADOS & APOSENTADOS:\nPara pensionistas e titulares de rendimentos passivos próprios. Exige pensão regular igual ou superior ao Salário Mínimo Nacional (920€/mês), NIF português, conta bancária em Portugal com fundos para 1 ano e alojamento comprovado.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos]',
  'reformados': '🏠 VISTO D7 PARA REFORMADOS & APOSENTADOS:\nPara pensionistas e titulares de rendimentos passivos próprios. Exige pensão regular igual ou superior ao Salário Mínimo Nacional (920€/mês), NIF português, conta bancária em Portugal com fundos para 1 ano e alojamento comprovado.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos]',
  'rendimentos passivos': '🏠 VISTO D7 DE RENDIMENTOS PASSIVOS:\nPara quem vive de rendas de imóveis, dividendos, investimentos ou pensões. Exige rendimento comprovado anual de pelo menos 11.040€ para o titular (+50% cônjuge, +30% filho), NIF, conta bancária em Portugal com saldo líquido e alojamento de longa duração.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos]',
  'visto d6': '👨‍👩‍👧 VISTO D6 (REAGRUPAMENTO FAMILIAR CONSULAR):\nDestinado a familiares de residentes legais em Portugal que se encontram no país de origem. Exige deferimento prévio ou instrução com comprovativo de residência do chamador, meios de subsistência familiares (Portaria 1563/2007), alojamento na AT e certidões civis apostiladas de Haia.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Reagrupamento Familiar]',
  'estudante': '🎓 VISTO D4 & RESIDÊNCIA DE ESTUDANTE (Art. 91.º + Lei n.º 62/2026):\n⚠️ OBRIGATORIEDADE DE VISTO CONSULAR PRÉVIO: A Lei n.º 62/2026 (em vigor desde 11/09/2026) extinguiu a regularização interna de turistas via matrícula ou cursos. É obrigatório obter o Visto D4 no Consulado português do país de origem antes de viajar.\n- Requisitos: Carta de aceitação/matrícula em instituição reconhecida + Propinas + Meios de subsistência + Alojamento + Seguro de Saúde/PB4.\n- DIREITO AO TRABALHO (Art. 97.º): Quem já detém AR de estudante pode trabalhar legalmente (contrato ou recibos verdes) mediante comunicação à AIMA + NIF/NISS.\n[view:DOCUMENTS:student:Abrir Guia de Estudante] [view:LEARNING:Ver Cursos DGES e IEFP]',
  'estudantes': '🎓 VISTO D4 & RESIDÊNCIA DE ESTUDANTE (Lei n.º 62/2026):\nÉ obrigatório visto consular D4 prévio no país de origem (extinta a regularização de turistas dentro de Portugal por estudos). Titulares de AR de estudante mantêm o direito legal de trabalhar comunicando à AIMA (Art. 97.º).\n[view:DOCUMENTS:student:Abrir Guia de Estudante] [view:LEARNING:Ver Cursos DGES e IEFP]',
  'visto de estudante': '🎓 VISTO D4 DE ESTUDANTE (Art. 91.º + Lei n.º 62/2026):\nDeve ser requerido obrigatoriamente no Consulado português antes da viagem (não é permitida a regularização interna de turistas). Após emissão da AR de estudante, permite trabalhar legalmente comunicando à AIMA (Art. 97.º).\n[view:DOCUMENTS:student:Abrir Guia de Estudante] [view:LEARNING:Ver Cursos DGES e IEFP]',
  'segurança social': 'A Segurança Social Portuguesa garante acesso a subsídio de desemprego, abono de família, baixa médica e reforma. Registas-te com NIF e contrato de trabalho. Portal: seg-social.pt.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta NISS]',
  'banco': 'Para abrir conta bancária em Portugal precisas de: passaporte, NIF e comprovativo de morada. Bancos como a Caixa Geral de Depósitos, BPI e Millennium BCP aceitam imigrantes. Alguns permitem abertura online.\n[view:SIMULATORS:Guia de Abertura de Conta]',
  'contrato': 'O contrato de trabalho em Portugal pode ser a prazo (máximo 2 anos, renovável) ou sem termo (permanente). O salário mínimo (RMMG) em 2026 é de 920€/mês e sobe para 970€/mês em 01/01/2027 (OE 2027 aprovado a 24/11/2026). O empregador deve inscrever o trabalhador na Segurança Social.\n[view:JOBS:Ver Vagas de Emprego]',
  'documento': 'Os principais documentos para imigrantes em Portugal são: Passaporte, Título de Residência (AR), NIF, NISS e Utente do SNS. Guarda sempre cópias digitalizadas em PDF.\n[view:DOCUMENT_ASSISTANT:Gerar Minutas PDF]',
  'lei da nacionalidade': '🏛️ LEI DA NACIONALIDADE & REGULAMENTO PROMULGADO EM 13/12/2026 (LEI ORGÂNICA N.º 1/2026 + ALTERAÇÃO AO DL N.º 237-A/2006):\n\n1. PROMULGAÇÃO DE DEZEMBRO 2026 (APLICAÇÃO PLENA):\n• Em 13/12/2026, o Presidente da República promulgou o Decreto-Lei do Governo (aprovado em CM a 29/10/2026) que altera o Regulamento da Nacionalidade Portuguesa (DL n.º 237-A/2006), operacionalizando integralmente a Lei Orgânica n.º 1/2026 (em vigor desde 19/05/2026; Retificação n.º 17/2026/1).\n\n2. PRAZOS DE RESIDÊNCIA LEGAL PARA NATURALIZAÇÃO (Art. 6.º, n.º 1, al. b) e Art. 15.º, n.º 3):\n• 7 ANOS para cidadãos da CPLP e União Europeia (períodos seguidos ou interpolados num intervalo máximo de 9 anos).\n• 10 ANOS para restantes nacionalidades (períodos seguidos ou interpolados num intervalo máximo de 12 anos).\n• O prazo conta desde a emissão efetiva do título de residência. Processos pendentes no IRN antes de 19/05/2026 mantêm a lei anterior (5 anos).\n\n3. NOVOS REQUISITOS REGULAMENTADOS (DEZ. 2026):\n• Provas de língua portuguesa (A2; presunção legal CPLP), cultura, história, símbolos nacionais, direitos/deveres e organização política.\n• Comprovação de meios de subsistência autónomos e estáveis.\n• Declaração solene de adesão aos princípios do Estado de direito democrático.\n• Recolha de dados biométricos, digitalização/interoperabilidade IRN e idoneidade penal (sem pena efetiva > 3 anos, Retificação n.º 17/2026/1).\n\n4. FILHOS, NETOS E SEFARDITAS:\n• Filhos nascidos em PT APÓS 19/05/2026 (Art. 1.º, n.º 1, al. f)): 5 ANOS de residência legal de um progenitor à data do nascimento (antes: 1 ano); naturalização de menor (Art. 6.º, n.º 2) afere 5 anos no pedido + escolaridade.\n• Netos: cumprem língua/cultura/história e declaração solene. Sefarditas: REVOGADO para novos pedidos.\n\n5. ONDE TRATAR: Exclusivamente no IRN (nacionalidade.justica.gov.pt) ou postos consulares — nunca na AIMA.\n[view:DOCUMENT_ASSISTANT:Ver Assistente de Cidadania e Minutas]',
  'regulamento da nacionalidade': '🏛️ REGULAMENTO DA NACIONALIDADE PORTUGUESA (ALTERAÇÃO AO DL N.º 237-A/2006 — PROMULGADO EM 13/12/2026):\nPromulgado pelo Presidente António José Seguro a 13/12/2026 (aprovado em Conselho de Ministros a 29/10/2026) para aplicação plena da Lei Orgânica n.º 1/2026:\n• Define os moldes das provas de língua, cultura, história, símbolos e instituições portuguesas;\n• Regula a comprovação de meios de subsistência autónomos;\n• Formaliza a declaração solene de adesão aos princípios do Estado de direito democrático;\n• Introduz recolha de dados biométricos e interoperabilidade digital no IRN (nacionalidade.justica.gov.pt) e consulados.\n[view:DOCUMENT_ASSISTANT:Ver Assistente de Cidadania e Minutas]',
  'nacionalidade': '🏛️ LEI DA NACIONALIDADE & REGULAMENTO (LEI ORGÂNICA 1/2026 + PROMULGAÇÃO 13/12/2026):\n• Residência legal: 7 ANOS (CPLP/UE, janela 9 anos) ou 10 ANOS (outros, janela 12 anos — Art. 15.º, n.º 3). Pendentes pré-19/05/2026 mantêm 5 anos.\n• Regulamento (promulgado 13/12/2026): aplicação plena de provas (língua A2 / presunção CPLP, cultura, história e instituições), meios de subsistência autónomos, declaração solene democrática, recolha de dados biométricos e sem pena prisão efetiva > 3 anos.\n• Filhos nascidos em PT após 19/05/2026: 5 anos de residência legal de um progenitor; Sefarditas: revogado.\n• Onde submeter: IRN (nacionalidade.justica.gov.pt).\n[view:DOCUMENT_ASSISTANT:Ver Assistente de Cidadania e Minutas]',
  'promessa de contrato': '📜 PROMESSA DE CONTRATO DE TRABALHO & VISTO D1 (PORTUGAL 2026/2027):\n\n1. O QUE É:\nDocumento vinculativo emitido por empresa com sede em Portugal comprometendo-se a contratar o trabalhador estrangeiro assim que o Visto D1 for emitido.\n\n2. OBRIGAÇÕES DA EMPRESA:\n- O vencimento declarado deve ser igual ou superior ao Salário Mínimo Nacional (920€ em 2026; 970€ a partir de 01/01/2027 — OE 2027).\n- A empresa deve estar em situação contributiva e fiscal regularizada e efetuar o registo da oferta no IEFP (ou utilizar o canal "Via Verde para Empresas").\n\n3. INSTRUÇÃO DO VISTO D1 NO CONSULADO:\nO trabalhador anexa a Promessa assinada, formulário consular/VFS, registo criminal apostilado, seguro de viagem e comprovativo do IEFP no posto consular do seu país de origem.\n[view:JOBS:Ver Vagas e Contratos] [view:DOCUMENT_ASSISTANT:Gerar Minuta de Promessa de Contrato]',
  'cidadania': '🏛️ CIDADANIA PORTUGUESA (LEI ORGÂNICA 1/2026 + REGULAMENTO PROMULGADO EM 13/12/2026):\n1. Residência legal: 7 anos CPLP/UE (janela 9 anos) e 10 anos outras nacionalidades (janela 12 anos; pendentes antes de 19/05/2026 mantêm 5 anos).\n2. Novos requisitos regulamentados (13/12/2026): provas de cultura/história/língua/instituições, meios de subsistência autónomos, declaração solene democrática e recolha de dados biométricos no IRN/consulados.\n3. Casamento/União de facto: 3 anos. Filhos nascidos em PT após 19/05/2026: 5 anos de residência legal de um progenitor. Sefarditas: revogado.\nPedido exclusivo no IRN (nacionalidade.justica.gov.pt).\n[view:DOCUMENT_ASSISTANT:Ver Assistente de Cidadania]',
  'sefardita': '⛔ REGIME ESPECIAL SEFARDITA REVOGADO (LEI ORGÂNICA N.º 1/2026):\nA Lei Orgânica n.º 1/2026 (em vigor desde 19 de maio de 2026) revogou definitivamente o regime especial de naturalização para descendentes de judeus sefarditas portugueses. Apenas os processos já submetidos e pendentes no IRN antes de 19/05/2026 prosseguem sob o regime transitório.\n[view:DOCUMENT_ASSISTANT:Ver Vias Vigentes de Cidadania]',
  'judeus sefarditas': '⛔ REGIME ESPECIAL SEFARDITA REVOGADO (LEI ORGÂNICA N.º 1/2026):\nA Lei Orgânica n.º 1/2026 (19/05/2026) eliminou a via especial de naturalização para descendentes de judeus sefarditas. Apenas processos pendentes anteriores a 19/05/2026 mantêm tramitação no IRN.\n[view:DOCUMENT_ASSISTANT:Ver Vias Vigentes de Cidadania]',
  'oe 2027': '💶 ORÇAMENTO DO ESTADO 2027 (APROVADO A 24/11/2026 — EM VIGOR A 01/01/2027):\n1. Salário Mínimo (RMMG): sobe de 920€ (2026) para 970€/mês (+50€; 13.580€/ano isento de IRS pelo Mínimo de Existência).\n2. Escalões de IRS: atualizados em +3,88% (taxa máxima de 48% a partir de 89.995€).\n3. IRS Jovem: mantido até aos 35 anos (até 10 anos de rendimentos: 100% no 1.º ano, 75% do 2.º-4.º, 50% do 5.º-7.º, 25% do 8.º-10.º).\n4. Habitação / Arrendamento: revogada a taxa reduzida especial de IRS de 10% para senhorios em rendas moderadas até 2.300€.\n[view:SIMULATORS:salario:Simular Salário Líquido] [view:SIMULATORS:habitacao:Simular Habitação]',
  'orçamento do estado 2027': '💶 ORÇAMENTO DO ESTADO 2027 (APROVADO A 24/11/2026 — EM VIGOR A 01/01/2027):\n• RMMG 2027: 970€/mês (isento de IRS até 13.580€/ano).\n• Escalões de IRS atualizados em +3,88%.\n• IRS Jovem mantido (até 35 anos, 10 anos progressivos).\n• Revogada a taxa reduzida especial de 10% de IRS para senhorios em rendas moderadas até 2.300€.\n[view:SIMULATORS:salario:Simular Salário Líquido]',
  'salario minimo 2027': '💶 SALÁRIO MÍNIMO NACIONAL (RMMG):\n• Vigente hoje (2026, DL 139/2025): 920,00€/mês no Continente (966€ Açores; 980€ Madeira).\n• Aprovado no OE 2027 (24/11/2026, em vigor a 01/01/2027): 970,00€/mês (+50€), totalmente isento de IRS pelo Mínimo de Existência (13.580€/ano).\n[view:SIMULATORS:salario:Calcular Salário Líquido]',
  'salário mínimo 2027': '💶 SALÁRIO MÍNIMO NACIONAL (RMMG):\n• Vigente hoje (2026, DL 139/2025): 920,00€/mês no Continente (966€ Açores; 980€ Madeira).\n• Aprovado no OE 2027 (24/11/2026, em vigor a 01/01/2027): 970,00€/mês (+50€), totalmente isento de IRS pelo Mínimo de Existência (13.580€/ano).\n[view:SIMULATORS:salario:Calcular Salário Líquido]',
  'renovação de residência': '🔄 RENOVAÇÃO DE TÍTULO DE RESIDÊNCIA AIMA (REGRAS NOVEMBRO 2026):\n1. FIM DAS PRORROGAÇÕES AUTOMÁTICAS: Não existem novos decretos de prorrogação em massa (o DL 85-B/2025 e a tolerância até 15/04/2026 já expiraram). Cartões vencidos sem pedido submetido já não são aceites.\n2. REGRA ATUAL (Art. 63.º DR n.º 84/2007): O título mantém aceitação até 6 meses após a caducidade, desde que o pedido seja submetido dentro desse prazo.\n3. PORTAL DAS RENOVAÇÕES: Submeter em portal-renovacoes.aima.gov.pt assim que abrir o lote do mês de caducidade e circular em Portugal sempre com o título caducado + comprovativo oficial pago com QR Code (validade territorial em Portugal; prazo legal de decisão AIMA = 60 dias sem deferimento tácito).\n[view:LOCAL_SERVICES:Ver Balcões AIMA e Apoio CNAIM]',
  'prorrogação automática': '⚠️ FIM DAS PRORROGAÇÕES AUTOMÁTICAS DE TÍTULOS AIMA (NOVEMBRO 2026):\nNão existem novos decretos-lei de prorrogação automática em massa (o ciclo do DL 85-B/2025 e a tolerância até 15/04/2026 terminaram). Aplica-se o Art. 63.º do DR 84/2007 (até 6 meses após caducidade) com submissão obrigatória no Portal das Renovações (portal-renovacoes.aima.gov.pt) e porte do cartão vencido + comprovativo oficial pago com QR Code.\n[view:LOCAL_SERVICES:Ver Balcões AIMA e CNAIM]',
  'estatuto de igualdade': 'ESTATUTO DE DIREITOS IGUAL (TRATADO DE PORTO SEGURO PT-BR):\n1. ESTATUTO DE DIREITOS CIVIS (Tipo 1): Concede aos cidadãos brasileiros com residência legal em Portugal os mesmos direitos e deveres civis que aos portugueses (acesso a concursos públicos, criação de empresas, saúde SNS, segurança social, habitação e exercício profissional em igualdade). Requisitos: Cidadania Brasileira + Título de Residência válido.\n2. ESTATUTO DE DIREITOS POLÍTICOS (Tipo 2): Concede a capacidade eleitoral ativa e passiva (direito de votar e ser votado em eleições autárquicas e legislativas em Portugal). Requisitos: Cidadania Brasileira + 3 anos de residência legal.\n3. CARTÃO DE CIDADÃO PARA ESTRANGEIRO: Após deferimento do Estatuto de Igualdade pelo IRN, o requerente pode emitir o Cartão de Cidadão físico de Estrangeiro no IRN/Conservatórias e ativar a Chave Móvel Digital (CMD) para acesso a todos os portais da administração pública de Portugal.\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Igualdade]',
  'filho': '⚠️ LEI DA NACIONALIDADE PARA FILHOS NASCIDOS EM PORTUGAL (Nova Lei 2026):\n\n📅 NASCIDO ANTES de 19 Maio 2026 (Lei Antiga — Lei 2/2020):\n✅ Direito à nacionalidade SE um dos pais residia legalmente em Portugal há pelo menos 1 ANO à data do nascimento.\n\n📅 NASCIDO APÓS 19 Maio 2026 (Nova Lei — Lei 1/2026):\n✅ Direito à nacionalidade SE um dos pais residia legalmente em Portugal há pelo menos 5 ANOS à data do nascimento.\n\nOnde tratar: IRN — irn.justica.gov.pt\n[view:DOCUMENT_ASSISTANT:Ver Minutas de Nacionalidade]',
  'filho nasceu': '⚠️ LEI DA NACIONALIDADE PARA FILHOS NASCIDOS EM PORTUGAL (Nova Lei 2026):\n\n📅 NASCIDO ANTES de 19 Maio 2026: 1 ANO de residência dos pais.\n📅 NASCIDO APÓS 19 Maio 2026: 5 ANOS de residência dos pais.\n[view:DOCUMENT_ASSISTANT:Ver Minutas de Nacionalidade]',
  'filha': '⚠️ LEI DA NACIONALIDADE PARA FILHOS NASCIDOS EM PORTUGAL (Nova Lei 2026):\n\n📅 NASCIDA ANTES de 19 Maio 2026: 1 ANO de residência dos pais.\n📅 NASCIDA APÓS 19 Maio 2026: 5 ANOS de residência dos pais.\n[view:DOCUMENT_ASSISTANT:Ver Minutas de Nacionalidade]',
  'bebe': '⚠️ NATIONALIDADE PARA BEBÊ NASCIDO EM PORTUGAL (Lei 1/2026):\nSe nasceu ANTES de 19/05/2026: 1+ ano de residência legal dos pais.\nSe nasceu APÓS 19/05/2026: 5+ anos de residência legal dos pais.\n[view:DOCUMENT_ASSISTANT:Ver Minutas de Nacionalidade]',
  'nascimento': '⚠️ REGISTO DE NASCIMENTO E NACIONALIDADE EM PORTUGAL (Lei 1/2026):\nRegisto de nascimento no IRN dentro de 20 dias.\n[view:DOCUMENT_ASSISTANT:Ver Minutas de Nacionalidade]',
  'direitos iguais': 'ESTATUTO DE DIREITOS IGUAL (TRATADO DE PORTO SEGURO PT-BR):\nDireitos civis e políticos garantidos a cidadãos brasileiros residentes em Portugal.\n[view:DOCUMENT_ASSISTANT:Gerar Minuta de Estatuto]',
  'cartao de cidadao': 'CARTÃO DE CIDADÃO PARA ESTRANGEIROS COM ESTATUTO DE IGUALDADE:\nEmissão no IRN para portadores do Estatuto de Igualdade com Chave Móvel Digital (CMD).\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Igualdade]',
  'cartao de cidadao para estrangeiro': 'CARTÃO DE CIDADÃO PARA ESTRANGEIROS COM ESTATUTO DE IGUALDADE:\nEmissão no IRN para portadores do Estatuto de Igualdade com Chave Móvel Digital (CMD).\n[view:DOCUMENT_ASSISTANT:Gerar Minutas de Igualdade]',
  'carta': 'Carta de Condução em Portugal (IMT 2026): CPLP e OCDE dispensam troca obrigatória (<60 anos e <15 anos emissão, válida apenas em Portugal; DL 46/2022). Pedidos de troca são submetidos exclusivamente online em imtonline.pt (30€, atestado médico eletrónico via DGS; CNH com QR Code dispensa em regra certidão consular).\n[view:SIMULATORS:Guia da Carta de Condução]',
  'condução': 'Carta de Condução em Portugal (IMT 2026): CPLP e OCDE dispensam troca obrigatória (<60 anos e <15 anos emissão, válida apenas em Portugal; DL 46/2022). Pedidos de troca são submetidos exclusivamente online em imtonline.pt (30€, atestado médico eletrónico via DGS; CNH com QR Code dispensa em regra certidão consular).\n[view:SIMULATORS:Guia da Carta de Condução]',
  'mira': 'Sou a MIRA — Assistente Inteligente de Direitos do Migrante. Conheço 100% de todos os 11 módulos da plataforma MIRA (Início, Comunidade + Fact-Checking, Empregos & Alertas, 225+ Serviços Locais/Mapa, 174+ Cursos IEFP/DGES, Documentos & Minutas PDF, 6 Simuladores 2026, Perfil/Medalhas/RGPD, Mensagens Diretas, Notificações e Privacidade/PWA) e posso ajudar-te a resolver qualquer erro técnico na app.\n[view:HOME:Ver Painel Principal MIRA]',
  'olá': 'Olá! Sou a MIRA, a tua assistente para imigração e integração em Portugal. Conheço todas as funcionalidades da app: vagas de emprego, cursos, mapa de apoio, documentos PDF, IRS e fóruns. Como te posso ajudar hoje?\n[view:HOME:Explorar Módulos do MIRA]',
  'ola': 'Olá! Sou a MIRA, a tua assistente para imigração e integração em Portugal. Conheço todas as funcionalidades da app: vagas de emprego, cursos, mapa de apoio, documentos PDF, IRS e fóruns. Como te posso ajudar hoje?\n[view:HOME:Explorar Módulos do MIRA]',
  'oi': 'Oi! Sou a MIRA, a tua assistente para imigração em Portugal. Conheço 100% da aplicação MIRA (empregos, cursos, apoio local, minutas e regras AIMA). Em que posso ser útil?\n[view:HOME:Explorar Módulos do MIRA]',
  'bom dia': 'Bom dia! Sou a MIRA, assistente de apoio ao imigrante em Portugal. Posso ajudar-te com qualquer funcionalidade da app ou dúvida de imigração. Em que te posso ajudar hoje?\n[view:HOME:Explorar Módulos do MIRA]',
  'boa tarde': 'Boa tarde! Sou a MIRA, assistente de apoio ao imigrante em Portugal. Posso ajudar-te com qualquer funcionalidade da app ou dúvida de imigração. Como te posso ajudar?\n[view:HOME:Explorar Módulos do MIRA]',
  'boa noite': 'Boa noite! Sou a MIRA, assistente de apoio ao imigrante em Portugal. Posso ajudar-te com qualquer funcionalidade da app ou dúvida de imigração. Como te posso ajudar?\n[view:HOME:Explorar Módulos do MIRA]',
  'importante': 'Para quem chega a Portugal, a jornada essencial de integração segue esta ordem de importância:\n1. NIF\n2. Alojamento\n3. NISS\n4. Conta Bancária\n5. Transporte\n6. Utente SNS\n7. Regularização AIMA.\n[view:HOME:Ver Linha de Metro da Integração]',
  'portugal': 'Para te integrares com sucesso em Portugal, é fundamental obteres os documentos essenciais de cidadão: NIF, Alojamento/Morada, NISS, Conta Bancária, Utente SNS e a Regularização na AIMA.\n[view:HOME:Ver Linha de Metro]',
  'simulador': '🧮 6 SIMULADORES ECONÓMICOS MIRA (2026):\n1. Salário Líquido (Conta de Outrem - IRS 2026, SS 11%, IRS Jovem)\n2. Recibos Verdes (Trabalhador Independente - SS 21,4%, Incidência 70%/20%, Isenção 15k€)\n3. Custo de Vida (Comparador dos 20 Distritos de Portugal)\n4. Proteção à Habitação (Taxa de Esforço 35% e Capital de Entrada)\n5. Requisitos AIMA & Risco SS (Portaria 1563/2007: 100% 920€ + 50% 460€ cônjuge + 30% 276€/menor & Alerta SS 20€/mês)\n6. Pequeno Empreendedor (IRC PME 15%, TSU MOE 34,75%, Margem e Break-Even)\n\n[view:SIMULATORS:Abrir Simuladores MIRA]',
  'simuladores': '🧮 6 SIMULADORES ECONÓMICOS MIRA (2026):\n1. Salário Líquido (Conta de Outrem - IRS 2026, SS 11%, IRS Jovem)\n2. Recibos Verdes (Trabalhador Independente - SS 21,4%, Incidência 70%/20%, Isenção 15k€)\n3. Custo de Vida (Comparador dos 20 Distritos de Portugal)\n4. Proteção à Habitação (Taxa de Esforço 35% e Capital de Entrada)\n5. Requisitos AIMA & Risco SS (Portaria 1563/2007: 100% 920€ + 50% 460€ cônjuge + 30% 276€/menor & Alerta SS 20€/mês)\n6. Pequeno Empreendedor (IRC PME 15%, TSU MOE 34,75%, Margem e Break-Even)\n\n[view:SIMULATORS:Abrir Simuladores MIRA]',
  'pequeno empreendedor': '🏢 SIMULADOR PEQUENO EMPREENDEDOR & MICROEMPRESA:\nSimula a faturação, despesas operacionais, tributação reduzida PME em IRC (15,0% até 50.000€ lucro tributável - Art. 87.º CIRC), TSU do Sócio-Gerente (34,75% MOE) ou ENI (IRS Simplificado), margem de lucro e Ponto de Equilíbrio (Break-Even).\n\n[view:SIMULATORS:Abrir Simulador Pequeno Empreendedor]',
  'empreendedor': '🏢 SIMULADOR PEQUENO EMPREENDEDOR & MICROEMPRESA:\nSimula a faturação, despesas operacionais, tributação reduzida PME em IRC (15,0% até 50.000€ lucro tributável - Art. 87.º CIRC), TSU do Sócio-Gerente (34,75% MOE) ou ENI (IRS Simplificado), margem de lucro e Ponto de Equilíbrio (Break-Even).\n\n[view:SIMULATORS:Abrir Simulador Pequeno Empreendedor]',
  'habitação': '🏠 SIMULADOR DE PROTEÇÃO À HABITAÇÃO:\nCalcula a tua Taxa de Esforço com a renda (recomendação Banco de Portugal de máx. 35%), o teto legal de Capital Inicial (caução de até 2 rendas e antecipação de até 2 rendas por acordo escrito — Art. 1076.º do Código Civil, redação Lei n.º 24-D/2022) e o Fundo de Emergência familiar (3 meses).\n\n[view:SIMULATORS:Abrir Simulador de Habitação]',
  'habitacao': '🏠 SIMULADOR DE PROTEÇÃO À HABITAÇÃO:\nCalcula a tua Taxa de Esforço com a renda (recomendação Banco de Portugal de máx. 35%), o teto legal de Capital Inicial (caução de até 2 rendas e antecipação de até 2 rendas por acordo escrito — Art. 1076.º do Código Civil, redação Lei n.º 24-D/2022) e o Fundo de Emergência familiar (3 meses).\n\n[view:SIMULATORS:Abrir Simulador de Habitação]',
  'default': 'Sou a MIRA, assistente de apoio ao imigrante em Portugal. Conheço todos os 11 módulos do MIRA (6 Simuladores Económicos 2026, Empregos & Alertas, 174+ Cursos IEFP/DGES, 225+ Serviços Locais/Mapa, Comunidade + Fact-Checking, Minutas PDF, IRS, Perfil/RGPD, Mensagens e Notificações) e ajudo a resolver erros técnicos na plataforma ou dúvidas legais (AIMA, NIF, NISS, SNS). Qual é a tua dúvida específica?\n[view:HOME:Ver Módulos do MIRA]'
};

export const MIRA_LOCAL_KB_EN: Record<string, string> = {
  'irregular': '⚖️ ADMINISTRATIVE OVERSTAY vs. SEVERE INFRACTIONS IN PORTUGAL (LEGAL FRAMEWORK):\n\n1. ADMINISTRATIVE OVERSTAY (Irregular Stay):\n• Situation: You entered Portugal legally (tourist status 90 days, temporary stay, or expired permit not renewed on time) and exceeded authorized stay without a pending formal application.\n• Crime? NO. It is an administrative infraction under Art. 192 of Law 23/2007 subject exclusively to a fine. It does NOT entail automatic detention or CIT placement.\n• Statutory Departure Deadlines if Notified: 20 to 30 days upon administrative refusal/cancellation of residence (Art. 138(1)); or 10 to 20 days within formal removal proceedings (Art. 160(1)).\n\n2. SEVERE INFRACTIONS (Clandestine Entry, Fraud, or Defying Removal):\n• Document Fraud: Using fake passports, forged contracts, or fraudulent addresses constitutes a criminal offense under Art. 256 of the Penal Code (imprisonment up to 3 to 5 years).\n• Removal Proceedings: Detention in a Temporary Installation Center (CIT) up to 180 days is an exceptional precautionary measure under Arts. 146 and 146-A applied during removal proceedings with proven flight risk or refusal to cooperate.\n\n[view:LOCAL_SERVICES:View Free Legal Aid CNAIM/CLAIM]',
  'irregular stay': '⚖️ ADMINISTRATIVE OVERSTAY vs. SEVERE INFRACTIONS IN PORTUGAL (LEGAL FRAMEWORK):\n\n1. ADMINISTRATIVE OVERSTAY: Legal entry that exceeded 90 days or expired permit. It is an administrative infraction with a fine, NOT a crime, and does not cause automatic detention.\n2. SEVERE INFRACTIONS: Document fraud (crime under Art. 256 CP), clandestine border crossing, or defying an expulsion order. Cautiary detention in CIT applies only under judicial/statutory criteria in removal proceedings.\n[view:LOCAL_SERVICES:View Free Legal Aid CNAIM/CLAIM]',
  'illegal stay': '🚨 SEVERE IMMIGRATION INFRACTIONS IN PORTUGAL:\nClandestine border crossing or defying an enforceable deportation order. Administrative detention in CIT up to 180 days is an exceptional precautionary measure in removal proceedings. Document forgery is a crime punishable by imprisonment under Art. 256 Penal Code.\n[view:LOCAL_SERVICES:View Free Legal Aid CNAIM/CLAIM]',
  'law 62/2026': '🏛️ LAW N.º 62/2026 (IN FORCE SINCE SEPTEMBER 11, 2026):\nKey changes to Portuguese Foreigners Law (Law 23/2007): 1. Tacit approval revoked (Art. 82.7 abolished); 2. Binding AIMA decision deadlines (90 days for grant / 60 days for renewals); 3. Prior consular visa strictly mandatory; 4. Distinct voluntary departure deadlines (20-30 days under Art. 138(1); 10-20 days under Art. 160(1)); 5. Precautionary detention in CIT restricted to statutory removal conditions.\n[view:LOCAL_SERVICES:View AIMA Support Desks]',
  'nav': '⚖️ GUIDE: NOTIFICATIONS AND LEGAL DEADLINES IN PORTUGAL:\n\nIdentify the type of formal notification received:\n\n1. NOTIFICATION OF PRIOR HEARING (Art. 121 CPA):\n• Meaning: AIMA intends to reject your residence permit/renewal unless you provide missing documents or clarifications.\n• Deadline: You have 10 BUSINESS DAYS to submit your formal written response and evidence.\n\n2. VOLUNTARY DEPARTURE AFTER REFUSAL (Art. 138(1) Law 23/2007):\n• Meaning: Administrative refusal of extension/permit. Fixed statutory deadline is 20 TO 30 DAYS to leave voluntarily.\n\n3. DECISION IN COERCIVE REMOVAL PROCEEDINGS (Art. 160(1) Law 23/2007):\n• Meaning: Order issued within removal proceedings. Deadline is 10 TO 20 DAYS.\n\n💡 MIRA RECOMMENDATION: Seek urgent free legal counsel from CNAIM/CLAIM or a lawyer/solicitor to evaluate judicial appeals with suspensive effect before deadlines expire.\n[view:LOCAL_SERVICES:View Support Desks CNAIM/CLAIM] [view:DOCUMENT_ASSISTANT:Generate Official Templates]',
  'nif': 'The NIF (Tax Identification Number) is your taxpayer number in Portugal. Apply at Finanças (via e-Balcão through a fiscal representative if residing outside the EU/EEA, in person, or together with NISS & SNS NNU at Espaço Cidadão Balcão Único for residents/applicants in Portugal).\n[view:DOCUMENT_ASSISTANT:Generate NIF Document in PDF]',
  'tax number': 'The NIF (Tax Identification Number) is your taxpayer number in Portugal. Apply at Finanças (via e-Balcão through a fiscal representative if residing outside the EU/EEA, in person, or together with NISS & SNS NNU at Espaço Cidadão Balcão Único for residents/applicants in Portugal).\n[view:DOCUMENT_ASSISTANT:Generate NIF Document in PDF]',
  'niss': 'The NISS (Social Security Identification Number) can be requested online via NISS na Hora / Segurança Social Direta or together with NIF and SNS NNU at designated Espaço Cidadão Balcão Único desks. Once issued, update AIMA via contactenos.aima.gov.pt.\n[view:DOCUMENT_ASSISTANT:Generate NISS Document in PDF]',
  'social security number': 'The NISS (Social Security Identification Number) can be requested online via NISS na Hora / Segurança Social Direta or together with NIF and SNS NNU at designated Espaço Cidadão Balcão Único desks. Once issued, update AIMA via contactenos.aima.gov.pt.\n[view:DOCUMENT_ASSISTANT:Generate NISS Document in PDF]',
  'visto': 'The rules changed in 2024-2026: The Expression of Interest (Art. 88/89) was ABOLISHED. Now it is mandatory to obtain a Residence Visa (D1, D2, D7, D8, CPLP) or a Job Search Visa at the Portuguese Consulate in your country of origin before traveling.\n[view:LOCAL_SERVICES:View AIMA Desks & Consulates]',
  'visa': 'The rules changed in 2024-2026: The Expression of Interest (Art. 88/89) was ABOLISHED. Now it is mandatory to obtain a Residence Visa (D1, D2, D7, D8, CPLP) or a Job Search Visa at the Portuguese Consulate in your country of origin before traveling.\n[view:LOCAL_SERVICES:View AIMA Desks & Consulates]',
  'residencia': 'To obtain legal residence: 1. Obtain a visa at the consulate of your home country. 2. Travel to Portugal. 3. Book an appointment at AIMA to convert your visa into a Residence Permit. Regularizing as a tourist is no longer permitted by law.\n[view:LOCAL_SERVICES:View AIMA Desks]',
  'residency': 'To obtain legal residence: 1. Obtain a visa at the consulate of your home country. 2. Travel to Portugal. 3. Book an appointment at AIMA to convert your visa into a Residence Permit. Regularizing as a tourist is no longer permitted by law.\n[view:LOCAL_SERVICES:View AIMA Desks]',
  'residence permit': 'To obtain a Residence Permit in Portugal: 1. Obtain the appropriate visa at the consulate of your home country. 2. Travel to Portugal with a valid visa. 3. Attend your appointment at AIMA to issue your Residence Permit Card.\n[view:LOCAL_SERVICES:View AIMA Desks]',
  'morada': 'Proof of Address in Portugal (DL 135/99): For AIMA and Finanças, use an AT-registered lease with electronic receipts, free Certidão de Domicílio Fiscal on Portal das Finanças, or utility bills in your name. Parish Councils only accept two parish-registered voter witnesses subsidiarily under Art. 34 DL 135/99 when no lease/bills exist (local rules apply; false addresses are a crime under Art. 256 Penal Code).\n[view:DOCUMENT_ASSISTANT:Generate Accommodation Declaration]',
  'address': 'Proof of Address in Portugal (DL 135/99): For AIMA and Finanças, use an AT-registered lease with electronic receipts, free Certidão de Domicílio Fiscal on Portal das Finanças, or utility bills in your name. Parish Councils only accept two parish-registered voter witnesses subsidiarily under Art. 34 DL 135/99 when no lease/bills exist (local rules apply; false addresses are a crime under Art. 256 Penal Code).\n[view:DOCUMENT_ASSISTANT:Generate Accommodation Declaration]',
  'irs': 'IRS Tax Return in Portugal: The annual tax return is submitted between April 1 and June 30 on Portal das Finanças. Double taxation treaties apply if you have foreign income.\n[view:DOCUMENTS:irs:Open IRS Calculator & Guide]',
  'aima': 'AIMA (Agency for Integration, Migration and Asylum) manages all immigration processes. After the 2026 reforms, the focus is on legal entry with a prior visa. The official portal aima.gov.pt is where you should follow your process.',
  'sns': 'To access the SNS (National Health Service), register at the Health Center in your area with your passport and proof of address. You are entitled to a family doctor and emergency care.',
  'health': 'To access the SNS (National Health Service), register at the Health Center in your area with your passport and proof of address. You are entitled to a family doctor and emergency care.',
  'job': 'To look for a job in Portugal: register on IEFP (iefp.pt), use net-empregos.pt, infojobs.pt, or LinkedIn. With a contract, the employer registers you with Social Security.',
  'work': 'To look for a job in Portugal: register on IEFP (iefp.pt), use net-empregos.pt, infojobs.pt, or LinkedIn. With a contract, the employer registers you with Social Security.',
  'employment': 'To look for a job in Portugal: register on IEFP (iefp.pt), use net-empregos.pt, infojobs.pt, or LinkedIn. With a contract, the employer registers you with Social Security.',
  'asilo': 'To request international protection (asylum) in Portugal: go to any border post, PSP, or GNR station and declare your intention. CPR (Portuguese Council for Refugees: refugiados.pt) offers free legal support. The process is managed by AIMA.',
  'asylum': 'To request international protection (asylum) in Portugal: go to any border post, PSP, or GNR station and declare your intention. CPR (Portuguese Council for Refugees: refugiados.pt) offers free legal support. The process is managed by AIMA.',
  'reagrupamento': 'Family Reunification allows legal residents to bring their spouse, minor children, and parents. You need: a valid residence permit, sufficient means of subsistence, adequate accommodation, and proof of family ties. The request is made at AIMA.',
  'reunification': 'Family Reunification allows legal residents to bring their spouse, minor children, and parents. You need: a valid residence permit, sufficient means of subsistence, adequate accommodation, and proof of family ties. The request is made at AIMA.',
  'social security': 'Portuguese Social Security guarantees access to unemployment benefit, family allowance, sick leave, and pension. You register with NIF and employment contract. Portal: seg-social.pt.',
  'segurança social': 'Portuguese Social Security guarantees access to unemployment benefit, family allowance, sick leave, and pension. You register with NIF and employment contract. Portal: seg-social.pt.',
  'bank': 'To open a bank account in Portugal you need: passport, NIF, and proof of address. Banks like Caixa Geral de Depósitos, BPI, and Millennium BCP accept immigrants. Some allow online opening.',
  'banco': 'To open a bank account in Portugal you need: passport, NIF, and proof of address. Banks like Caixa Geral de Depósitos, BPI, and Millennium BCP accept immigrants. Some allow online opening.',
  'contract': 'The employment contract in Portugal can be temporary (maximum 2 years, renewable) or permanent. The minimum wage (RMMG) is €920/month in 2026 and rises to €970/month on Jan 1, 2027 (2027 State Budget approved Nov 24, 2026). The employer must register you with Social Security.',
  'contrato': 'The employment contract in Portugal can be temporary (maximum 2 years, renewable) or permanent. The minimum wage (RMMG) is €920/month in 2026 and rises to €970/month on Jan 1, 2027 (2027 State Budget approved Nov 24, 2026). The employer must register you with Social Security.',
  'document': 'The main documents for immigrants in Portugal are: Passport, Residence Permit (AR), NIF, NISS, and SNS Health User Number. Always keep scanned copies in PDF.',
  'documento': 'The main documents for immigrants in Portugal are: Passport, Residence Permit (AR), NIF, NISS, and SNS Health User Number. Always keep scanned copies in PDF.',
  'renew': 'AIMA Residence Permit Renewal (Nov 2026 Rules): Automatic mass extensions by decree have ENDED (DL 85-B/2025 & April 15, 2026 grace period expired). Under Art. 63 of Regulatory Decree 84/2007, expired cards remain accepted for up to 6 months provided you submit your renewal on portal-renovacoes.aima.gov.pt and carry the expired card + official paid QR receipt (valid inside Portugal).',
  'renovar': 'AIMA Residence Permit Renewal (Nov 2026 Rules): Automatic mass extensions by decree have ENDED. Under Art. 63 of Regulatory Decree 84/2007, expired cards remain accepted for up to 6 months provided you submit your renewal on portal-renovacoes.aima.gov.pt and carry the expired card + official paid QR receipt.',
  'citizenship': 'Portuguese Citizenship — Organic Law 1/2026 & Nationality Regulation Promulgated Dec 13, 2026 (amending Decree-Law 237-A/2006): 1. Naturalization by legal residence: 7 years for CPLP (incl. Brazil) & EU citizens (within a 9-year window), 10 years for other nationalities (within a 12-year window), counted from actual card issuance (pending applications filed before May 19, 2026 keep 5 years). 2. Full Regulation rules (promulgated Dec 13, 2026): tests on Portuguese language (A2; CPLP presumed exempt), culture, history, national symbols & institutions, proof of autonomous means of subsistence, solemn declaration of democratic principles, biometric data collection & digital IRN processing (and no effective prison sentence > 3 years). 3. Children born in PT after May 19, 2026 require 5 years legal residence by one parent (before: 1 year); Sephardic special route ABOLISHED; Marriage/Civil union: 3 years. Processed exclusively by IRN (nacionalidade.justica.gov.pt), not AIMA.',
  'cidadania': 'Portuguese Citizenship — Organic Law 1/2026 & Nationality Regulation Promulgated Dec 13, 2026: 7 years for CPLP/EU citizens (9-yr window), 10 years for others (12-yr window), counted from card issuance (applications pending before May 19, 2026 keep 5 years); requires language/culture/history tests, autonomous means of subsistence, solemn declaration & biometrics at IRN/consulates; children born in PT after May 19, 2026 require 5 years legal residence by one parent; Sephardic special route abolished; marriage/union: 3 years. Filed at IRN (nacionalidade.justica.gov.pt).',
  'nationality': 'Portuguese Nationality — Organic Law 1/2026 & Regulation Promulgated Dec 13, 2026: 7 years legal residence for CPLP/EU citizens (9-yr window) or 10 years for other nationalities (12-yr window). Pending cases filed before May 19, 2026 keep 5 years. Full Regulation operationalizes language/culture/history/institutions exams, means of subsistence, solemn democratic declaration, and biometrics at IRN (nacionalidade.justica.gov.pt).',
  'mira': 'I am MIRA — Migrant\'s Intelligent Rights Assistant. I was created to support immigrants in Portugal with practical, free information on documentation, employment, health, and integration. We do not replace professional legal advice.',
  'hello': 'Hello! I am MIRA, your assistant for immigration and integration in Portugal. How can I help you today?',
  'hi': 'Hi! I am MIRA, your assistant for immigration and integration in Portugal. How can I help you today?',
  'default': 'I am MIRA, your assistant for immigration and integration in Portugal. I can help with NIF, NISS, AIMA, visas, SNS, jobs, asylum, and more. What is your specific question?'
};

export const MIRA_LOCAL_KB_ES: Record<string, string> = {
  'permanencia irregular': '⚖️ EXCESO DE ESTANCIA ADMINISTRATIVA vs. INFRACCIONES GRAVES:\n\n1. PERMANENCIA IRREGULAR (Exceso de Estancia Administrativa):\n• Situación: Entrada legal (turista 90 días, visado o tarjeta vencida) cuyo plazo expiró sin trámite pendiente.\n• ¿Es delito? NO. Es una infracción administrativa (Art. 192 Ley 23/2007) sancionada exclusivamente con multa. No genera detención automática ni internamiento en CIT.\n• Plazos de Salida Voluntaria si es Notificado: 20 a 30 días tras denegación o cancelación administrativa (Art. 138.º, n.º 1); o 10 a 20 días en decisión de procedimiento de expulsión (Art. 160.º, n.º 1).\n\n2. INFRACCIONES GRAVES & DELITOS:\n• Fraude Documental: El uso de contratos o empadronamientos falsos es delito penal con pena de prisión de hasta 3 a 5 años (Art. 256 Código Penal).\n• Expulsión Coercitiva: La detención cautelar en Centro de Instalación Temporal (CIT) hasta 180 días es medida excepcional aplicable solo en procedimientos de expulsión con riesgo probado de fuga o negativa de colaboración.\n\n[view:LOCAL_SERVICES:Ver Centros de Apoyo CNAIM/CLAIM]',
  'permanencia ilegal': '⚖️ INFRACCIONES GRAVES Y EXPULSIÓN COERCITIVA (LEGISLACIÓN PORTUGUESA):\nEntrada clandestina sin control aduanero o desobediencia a orden ejecutiva de expulsión.\nLa falsedad documental es delito penal sancionado con prisión (Art. 256 Código Penal). El internamiento en Centro de Instalación Temporal (CIT) por un plazo de 180 días es una medida cautelar excepcional prevista en la ley para asegurar el procedimiento de expulsión policial con prohibición de entrada en el Espacio Schengen de 3 a 5 años.\n[view:LOCAL_SERVICES:Ver Centros de Apoyo CNAIM/CLAIM]',
  'irregular vs ilegal': '⚖️ EXCESO DE ESTANCIA ADMINISTRATIVA vs. INFRACCIONES GRAVES:\n1. PERMANENCIA IRREGULAR: Entrada legal que superó los 90 días o permiso vencido. Es infracción administrativa con multa, NO delito, y no genera detención en CIT.\n2. INFRACCIONES GRAVES: Clandestinidad, falsedad documental (delito penal Art. 256 CP) o desacato a expulsión ejecutiva.\n[view:LOCAL_SERVICES:Ver Centros de Apoyo CNAIM/CLAIM]',
  'ley 62/2026': '🏛️ LEY N.º 62/2026 (EN VIGOR DESDE EL 11 DE SEPTIEMBRE DE 2026):\nReforma clave de la Ley de Extranjería: 1. Fin de la aprobación tácita (Art. 82.7 derogado); 2. Plazos vinculantes de AIMA (90 días concesión / 60 días renovación); 3. Visado consular previo estrictamente obligatorio; 4. Plazos distintos de salida voluntaria (20 a 30 días en el Art. 138.1; 10 a 20 días en el Art. 160.1); 5. Medidas cautelares de CIT condicionadas a criterios estrictos de expulsión.\n[view:LOCAL_SERVICES:Ver Centros CNAIM/CLAIM]',
  'nav': '⚖️ GUÍA: NOTIFICACIONES Y PLAZOS LEGALES EN PORTUGAL:\n\nIdentifique el tipo de notificación administrativa recibida:\n\n1. AUDIENCIA PREVIA (Art. 121 CPA):\n• Plazo: 10 DÍAS HÁBILES para aportar alegaciones escritas y documentos requeridos por AIMA.\n\n2. ABANDONO VOLUNTARIO TRAS DENEGACIÓN (Art. 138.1 Ley 23/2007):\n• Plazo: 20 A 30 DÍAS fijados en la resolución denegatoria para salida voluntaria.\n\n3. RESOLUCIÓN DE EXPULSIÓN COERCITIVA (Art. 160.1 Ley 23/2007):\n• Plazo: 10 A 20 DÍAS fijados en el procedimiento de expulsión.\n\nAcuda con urgencia a un centro CNAIM/CLAIM para evaluar recursos administrativos o judiciales con efecto suspensivo.\n[view:LOCAL_SERVICES:Ver Centros de Apoyo CNAIM/CLAIM] [view:DOCUMENT_ASSISTANT:Generar Minutas]',
  'nif': 'El NIF (Número de Identificación Fiscal) es tu número de contribuyente en Portugal. Se solicita gratuitamente en Hacienda (e-Balcão vía representante fiscal si vives fuera de UE/EEE, presencial, o junto con NISS y SNS NNU en el Balcão Único de Espaços Cidadão habilitados).',
  'niss': 'El NISS (Número de Seguridad Social) puede pedirse vía NISS na Hora / Segurança Social Direta o junto con NIF y SNS NNU en el Balcão Único de Espaços Cidadão. Tras obtenerlo, actualiza tus datos en AIMA (contactenos.aima.gov.pt).',
  'visado de búsqueda de trabajo': '🔍 GUÍA: VISADO DE BÚSQUEDA DE TRABAJO EN PORTUGAL (2026)\n\n1. 💶 MEDIOS ECONÓMICOS: Justificación de al menos 3 Salarios Mínimos Nacionales (RMMG 920€ en 2026 = 2.760€; o ~2.610€ con base anterior) o Acta/Término de Responsabilidad de residente en Portugal.\n2. 📄 REGISTRO EN EL IEFP: Es obligatorio registrarse previamente en el portal iefp.pt y obtener la declaración de manifestación de interés antes de solicitar la cita consular/VFS.\n3. ⏱️ PLAZOS VFS / CONSULADOS: El plazo legal es de 30 a 60 días hábiles (en la práctica suele tardar entre 25 a 45 días hábiles en Brasil/Latinoamérica).\n4. 👥 COMUNIDAD MIRA: Para consultar plazos y experiencias recientes del último mes, consulta los testimonios en la Comunidad MIRA.\n[view:JOBS:Ver Ofertas de Empleo] [view:COMMUNITY:Ver Comunidad]',
  'visado busqueda de trabalho': '🔍 GUÍA: VISADO DE BÚSQUEDA DE TRABAJO EN PORTUGAL (2026)\n\n1. 💶 MEDIOS ECONÓMICOS: Justificación de al menos 3 Salarios Mínimos Nacionales (RMMG 920€ en 2026 = 2.760€; o ~2.610€ con base anterior) o Acta/Término de Responsabilidad de residente en Portugal.\n2. 📄 REGISTRO EN EL IEFP: Es obligatorio registrarse previamente en el portal iefp.pt y obtener la declaración de manifestación de interés antes de solicitar la cita consular/VFS.\n3. ⏱️ PLAZOS VFS / CONSULADOS: El plazo legal es de 30 a 60 días hábiles (en la práctica suele tardar entre 25 a 45 días hábiles en Brasil/Latinoamérica).\n4. 👥 COMUNIDAD MIRA: Para consultar plazos y experiencias recentes del último mes, consulta los testimonios en la Comunidad MIRA.\n[view:JOBS:Ver Ofertas de Empleo] [view:COMMUNITY:Ver Comunidad]',
  'visto de procura de trabalho': '🔍 GUÍA: VISADO DE BÚSQUEDA DE TRABAJO EN PORTUGAL (2026)\n\n1. 💶 MEDIOS ECONÓMICOS: Justificación de al menos 3 Salarios Mínimos Nacionales (RMMG 920€ en 2026 = 2.760€; o ~2.610€ con base anterior) o Acta/Término de Responsabilidad de residente en Portugal.\n2. 📄 REGISTRO EN EL IEFP: Es obligatorio registrarse previamente en el portal iefp.pt y obtener la declaración de manifestación de interés antes de solicitar la cita consular/VFS.\n3. ⏱️ PLAZOS VFS / CONSULADOS: El plazo legal es de 30 a 60 días hábiles (en la práctica suele tardar entre 25 a 45 días hábiles en Brasil/Latinoamérica).\n4. 👥 COMUNIDAD MIRA: Para consultar plazos e experiências recentes del último mes, consulta los testimonios en la Comunidad MIRA.\n[view:JOBS:Ver Ofertas de Empleo] [view:COMMUNITY:Ver Comunidad]',
  'visto procura de trabalho': '🔍 GUÍA: VISADO DE BÚSQUEDA DE TRABAJO EN PORTUGAL (2026)\n\n1. 💶 MEDIOS ECONÓMICOS: Justificación de al menos 3 Salarios Mínimos Nacionales (RMMG 920€ en 2026 = 2.760€; o ~2.610€ con base anterior) o Acta/Término de Responsabilidad de residente en Portugal.\n2. 📄 REGISTRO EN EL IEFP: Es obligatorio registrarse previamente en el portal iefp.pt y obtener la declaración de manifestación de interest antes de solicitar la cita consular/VFS.\n3. ⏱️ PLAZOS VFS / CONSULADOS: El prazo legal es de 30 a 60 días hábiles (en la práctica suele tardar entre 25 a 45 días hábiles en Brasil/Latinoamérica).\n4. 👥 COMUNIDAD MIRA: Para consultar plazos y experiencias recentes del último mes, consulta los testimonios en la Comunidad MIRA.\n[view:JOBS:Ver Ofertas de Empleo] [view:COMMUNITY:Ver Comunidad]',
  'procura de trabalho': '🔍 GUÍA: VISADO DE BÚSQUEDA DE TRABAJO EN PORTUGAL (2026)\n\n1. 💶 MEDIOS ECONÓMICOS: Justificación de al menos 3 Salarios Mínimos Nacionales (RMMG 920€ en 2026 = 2.760€; o ~2.610€ con base anterior) o Acta/Término de Responsabilidad de residente en Portugal.\n2. 📄 REGISTRO EN EL IEFP: Es obligatorio registrarse previamente en el portal iefp.pt y obtener la declaración de manifestación de interés antes de solicitar la cita consular/VFS.\n3. ⏱️ PLAZOS VFS / CONSULADOS: El prazo legal es de 30 a 60 días hábiles (en la práctica suele tardar entre 25 a 45 días hábiles en Brasil/Latinoamérica).\n4. 👥 COMUNIDAD MIRA: Para consultar plazos y experiencias recientes del último mes, consulta los testimonios en la Comunidad MIRA.\n[view:JOBS:Ver Ofertas de Empleo] [view:COMMUNITY:Ver Comunidad]',
  'visto': 'Las reglas cambiaron en 2024-2026: La Manifestación de Interés (Art. 88/89) fue EXTINTA. Ahora es obligatorio obtener un Visado de Residencia (D1, D2, D7, D8, CPLP) o un Visado de Búsqueda de Trabajo en el Consulado de Portugal en tu país de origen antes de viajar.',
  'visado': 'Las reglas cambiaron en 2024-2026: La Manifestación de Interés (Art. 88/89) fue EXTINTA. Ahora es obligatorio obtener un Visado de Residencia (D1, D2, D7, D8, CPLP) o un Visado de Búsqueda de Trabajo en el Consulado de Portugal en tu país de origen antes de viajar.',
  'residencia': 'Para obtener residencia legal: 1. Obtén el visado en el consulado de tu país de origen. 2. Viaja a Portugal. 3. Solicita una cita en AIMA para convertir tu visado en un Permiso de Residencia. Regularizarse entrando como turista ya no está permitido por ley.',
  'aima': 'AIMA (Agencia para la Integración, Migraciones y Asilo) gestiona todos los trámites de extranjería. Tras las reformas de 2026, el enfoque está en la entrada legal con visado previo. El portal oficial aima.gov.pt es donde debes realizar el seguimiento de tu trámite.',
  'sns': 'Para acceder al SNS (Servicio Nacional de Salud), debes registrarte en el Centro de Salud de tu zona con tu pasaporte y comprobante de domicilio. Tienes derecho a médico de cabecera y urgencias.',
  'salud': 'Para acceder al SNS (Servicio Nacional de Salud), debes registrarte en el Centro de Salud de tu zona con tu pasaporte y comprobante de domicilio. Tienes derecho a médico de cabecera y urgencias.',
  'empleo': 'Para buscar trabajo en Portugal: regístrate en el IEFP (iefp.pt), utiliza net-empregos.pt, infojobs.pt o LinkedIn. Con contrato de trabajo, el empleador te inscribe en la Seguridad Social.',
  'trabajo': 'Para buscar trabalho en Portugal: regístrate en el IEFP (iefp.pt), utiliza net-empregos.pt, infojobs.pt o LinkedIn. Con contrato de trabalho, el empleador te inscribe en la Seguridad Social.',
  'asilo': 'Para solicitar protección internacional (asilo) en Portugal: acude a cualquier puesto fronterizo, comisaría de la PSP o puesto de la GNR y declara tu intención. El CPR (Consejo Portugués para los Refugiados: refugiados.pt) ofrece apoyo jurídico gratuito. El trámite lo gestiona AIMA.',
  'reagrupamento': 'El Reagrupamiento Familiar permite que los residentes legales traigan a su cónyuge, hijos menores y padres. Necesitas: permiso de residencia válido, medios de subsistencia suficientes, alojamiento adecuado y pruebas de vínculo familiar. La solicitud se presenta en AIMA.',
  'reagrupación': 'El Reagrupamiento Familiar permite que los residentes legales traigan a su cónyuge, hijos menores y padres. Necesitas: permiso de residencia válido, medios de subsistencia suficientes, alojamiento adequado e pruebas de vínculo familiar. La solicitud se presenta en AIMA.',
  'seguridad social': 'La Seguridad Social portuguesa garantiza acceso a subsidio por desempleo, asignación familiar, baja médica y jubilación. Te registras con NIF e contrato de trabajo. Portal: seg-social.pt.',
  'banco': 'Para abrir una cuenta bancaria en Portugal necesitas: pasaporte, NIF y comprobante de domicilio. Bancos como Caixa Geral de Depósitos, BPI y Millennium BCP acceptan inmigrantes. Algunos permiten la apertura en línea.',
  'contrato': 'El contrato de trabajo en Portugal puede ser temporal (máximo 2 años, renovable) o indefinido. El salario mínimo (RMMG) es de 920€/mes en 2026 y sube a 970€/mes el 01/01/2027 (OE 2027 aprobado el 24/11/2026). El empleador debe registrarte en la Seguridad Social.',
  'documento': 'Los principales documentos para inmigrantes en Portugal son: Pasaporte, Permiso de Residencia (AR), NIF, NISS y Número de Utente del SNS. Guarda siempre copias escaneadas en PDF.',
  'renovar': 'Renovación AIMA (Noviembre 2026): Finalizaron las prórrogas automáticas por decreto (DL 85-B/2025 expirado). Según el Art. 63 DR 84/2007, las tarjetas caducadas se aceptan hasta 6 meses siempre que presentes la renovación en portal-renovacoes.aima.gov.pt y lleves la tarjeta caducada + justificante oficial pagado con QR.',
  'ciudadanía': 'Nacionalidad Portuguesa — Ley Orgánica 1/2026 y Reglamento Promulgado el 13/12/2026 (reforma DL 237-A/2006): 1. Residencia legal: 7 años para ciudadanos CPLP/UE (en ventana de 9 años) y 10 años para otras nacionalidades (en ventana de 12 años) desde la emisión del título (trámites pendientes antes del 19/05/2026 mantienen 5 años). 2. Reglamento (13/12/2026): pruebas de lengua (A2; presunción CPLP), cultura, historia e instituciones, acreditación de medios de subsistencia autónomos, declaración solemne democrática y toma de datos biométricos en IRN/consulados (y sin pena efectiva > 3 años). 3. Hijos nacidos en PT tras 19/05/2026: 5 años de residencia legal de un progenitor (antes: 1 año); Régimen sefardí: REVOCADO; Matrimonio/Unión de hecho: 3 años. Exclusivo en el IRN (nacionalidade.justica.gov.pt).',
  'nacionalidad': 'Nacionalidad Portuguesa — Ley Orgánica 1/2026 y Reglamento Promulgado el 13/12/2026: 7 años CPLP/UE (ventana 9 años) y 10 años otros (ventana 12 años; pendientes pre-19/05/2026 mantienen 5 años). Aplicación plena con pruebas culturales/lengua, medios de subsistencia, declaración solemne y biometría ante el IRN (nacionalidade.justica.gov.pt).',
  'mira': 'Soy MIRA — Asistente Inteligente de Derechos del Migrante. Fui creada para apoyar a los inmigrantes en Portugal con información práctica y gratuita sobre documentación, empleo, salud e integración. No reemplazamos el asesoramiento jurídico profesional.',
  'hola': '¡Hola! Soy MIRA, tu asistente para cuestiones de inmigración e integración en Portugal. ¿Cómo te posso ayudar hoy?',
  'default': 'Soy MIRA, tu asistente para inmigración e integración en Portugal. Puedo ayudarte con NIF, NISS, AIMA, visados, SNS, empleo, asilo y más. ¿Cuál es tu duda específica?'
};

const MIRA_LOCAL_KB_FR: Record<string, string> = {
  'sejour irregulier': '⚖️ SÉJOUR IRRÉGULIER vs. INFRACTIONS GRAVES AU PORTUGAL (CADRE JURIDIQUE NOV. 2026) :\n\n1. SÉJOUR IRRÉGULIER (Dépassement de Délai / Infraction Administrative) :\n• Situation : Entrée légale (tourisme 90 jours, visa ou titre expiré) sans renouvellement déposé à temps.\n• Est-ce un délit pénal ? NON. C\'est une contravention administrative (Art. 192 Loi 23/2007) passible d\'une amende, sans détention automatique en CIT.\n• Délais de départ volontaire si notifié : 20 à 30 jours après refus administratif (Art. 138(1)) ou 10 à 20 jours en procédure d\'éloignement coercitif (Art. 160(1)).\n\n2. INFRACTIONS GRAVES (Entrée Clandestine, Faux Documents ou Désobéissance à Expulsion) :\n• Fraude documentaire : Délit pénal passible de prison (Art. 256 Code Pénal).\n• Rétention en CIT jusqu\'à 180 jours (+180 jours si refus de coopération) : mesure cautelaire exceptionnelle en procédure d\'éloignement avec interdiction Schengen jusqu\'à 5 ans.\n\n[view:LOCAL_SERVICES:Voir les Centres d\'Aide CNAIM/CLAIM]',
  'sejour illegal': '⚖️ INFRACTIONS GRAVES & ÉLOIGNEMENT AU PORTUGAL (LOI 62/2026 & CODE PÉNAL) :\nEntrée clandestine sans contrôle aux frontières, usage de faux documents (délit Art. 256 CP) ou mépris d\'un ordre d\'expulsion. Rétention cautelaire en CIT jusqu\'à 180 jours (+180 jours) en procédure d\'éloignement avec risque de fuite et interdiction Schengen de 3 à 5 ans.\n[view:LOCAL_SERVICES:Voir les Centres CNAIM/CLAIM]',
  'irregulier vs illegal': '⚖️ SÉJOUR IRRÉGULIER vs. INFRACTIONS GRAVES (LOI 62/2026) :\n1. IRRÉGULIER : Entrée légale ayant dépassé 90 jours ou titre échu. Contravention avec amende, PAS de délit pénal.\n2. INFRACTIONS GRAVES : Entrée clandestine, faux papiers (Art. 256 CP) ou rébellion à l\'expulsion (rétention cautelaire CIT et bannissement Schengen jusqu\'à 5 ans).\n[view:LOCAL_SERVICES:Voir les Centres CNAIM/CLAIM]',
  'loi 62/2026': '🏛️ LOI N.º 62/2026 (EN VIGUEUR DEPUIS LE 11 SEPTEMBRE 2026) :\nRéforme majeure de la Loi sur les Étrangers (Loi 23/2007) : 1. Suppression de l\'accord tacite (Art. 82.7 abrogé) ; 2. Délais stricts imposés à l\'AIMA (90 jours pour l\'octroi / 60 jours pour le renouvellement) ; 3. Obligation absolue de visa consulaire préalable (fin de la régularisation spontanée) ; 4. Délais de départ volontaire distincts (20-30 jours Art. 138(1) ; 10-20 jours Art. 160(1)) et rétention cautelaire en CIT portée à 180 jours.\n[view:LOCAL_SERVICES:Voir les Centres CNAIM/CLAIM]',
  'nav': '⚖️ GUIDE : NOTIFICATIONS ET DÉLAIS LÉGAUX AU PORTUGAL (NOV. 2026) :\n\n1. AUDITION PRÉALABLE (Art. 121 CPA) : 10 JOURS OUVRABLES pour transmettre vos justificatifs écrits à l\'AIMA.\n2. DÉPART VOLONTAIRE APRÈS REFUS (Art. 138(1) Loi 23/2007) : 20 À 30 JOURS pour quitter volontairement le territoire.\n3. PROCÉDURE D\'ÉLOIGNEMENT COERCITIF (Art. 160(1) Loi 23/2007) : 10 À 20 JOURS.\nConsultez d\'urgence un centre CNAIM/CLAIM pour évaluer un recours avec effet suspensif.\n\n[view:LOCAL_SERVICES:Voir les Centres CNAIM/CLAIM] [view:DOCUMENT_ASSISTANT:Générer des Documents]',
  'nif': 'Le NIF (Numéro d\'Identification Fiscale) est votre numéro de contribuable au Portugal. Vous pouvez le demander gratuitement aux Finances (Portal das Finanças ou en personne) sur présentation de votre passeport. Il est obligatoire pour travailler, ouvrir un compte bancaire et signer des contrats.',
  'niss': 'Le NISS (Numéro d\'Identification de la Sécurité Sociale) s\'obtient via le portail Segurança Social Direta ou en personne. Vous devez présenter un contrat de travail ou une déclaration d\'activité. Il est nécessaire pour cotiser et bénéficier des aides.',
  'visto': 'Les règles ont changé en 2024-2026 : la Manifestation d\'Intérêt (Art. 88/89) a été ABOLIE. Il est désormais obligatoire d\'obtenir un Visa de Résidence (D1, D2, D7, D8, CPLP) ou un Visa de Recherche d\'Emploi au consulat du Portugal dans votre pays d\'origine avant de voyager.',
  'residencia': 'Pour obtenir la résidence légale : 1. Obtenez un visa au consulat de votre pays d\'origine. 2. Voyagez au Portugal. 3. Prenez rendez-vous à l\'AIMA pour convertir votre visa en Titre de Séjour. Se régulariser en entrant comme simple touriste n\'est plus permis par la loi.',
  'residence': 'Pour obtenir la résidence légale : 1. Obtenez un visa au consulat de votre pays d\'origine. 2. Voyagez au Portugal. 3. Prenez rendez-vous à l\'AIMA pour convertir votre visa en Titre de Séjour. Se régulariser en entrant comme simple touriste n\'est plus permis par la loi.',
  'aima': 'L\'AIMA (Agence pour l\'Intégration, les Migrations et l\'Asile) gère toutes les procédures d\'immigration. Après les réformes de 2026, l\'accent est mis sur l\'entrée légale avec visa préalable. Vous devez suivre votre dossier sur le portail officiel aima.gov.pt.',
  'emploi': 'Pour chercher un emploi au Portugal : inscrivez-vous à l\'IEFP (iefp.pt), utilisez net-empregos.pt, infojobs.pt ou LinkedIn. Avec un contrat, l\'employeur vous inscrit à la Sécurité Sociale.',
  'asilo': 'Pour demander l\'asile au Portugal : présentez-vous à n\'importe quel poste frontière ou commissariat (PSP/GNR) et déclarez votre intention. Le CPR (Conseil Portugais pour les Réfugiés : refugiados.pt) offre une aide juridique gratuite. L\'AIMA gère le dossier.',
  'asile': 'Pour demander l\'asile au Portugal : présentez-vous à n\'importe quel poste frontière ou commissariat (PSP/GNR) et déclarez votre intention. Le CPR (Conseil Portugais pour les Réfugiés : refugiados.pt) offre une aide juridique gratuite. L\'AIMA gère le dossier.',
  'reagrupamento': 'Le Regroupement Familial permet aux résidents légaux de faire venir leur conjoint, enfants mineurs et parents. Requis : titre de séjour valide, ressources suffisantes, logement adéquat et preuves des liens familiaux. La demande se fait à l\'AIMA.',
  'regroupement': 'Le Regroupement Familial permet aux résidents légaux de faire venir leur conjoint, enfants mineurs et parents. Requis : titre de séjour valide, ressources suffisantes, logement adéquat et preuves des liens familiaux. La demande se fait à l\'AIMA.',
  'securite sociale': 'La Sécurité Sociale portugaise garantit l\'accès aux allocations chômage, familiales, maladie et retraite. Inscription avec NIF et contrat de travail. Portail : seg-social.pt.',
  'sécurité sociale': 'La Sécurité Sociale portugaise garantit l\'accès aux allocations chômage, familiales, maladie et retraite. Inscription avec NIF et contrat de travail. Portail : seg-social.pt.',
  'banco': 'Pour ouvrir un compte bancaire au Portugal, vous devez fournir : passeport, NIF et justificatif de domicile. Des banques comme Caixa Geral de Depósitos, BPI et Millennium BCP acceptent les immigrés. Certaines permettent l\'ouverture en ligne.',
  'banque': 'Pour ouvrir un compte bancaire au Portugal, vous devez fournir : passeport, NIF et justificatif de domicile. Des banques comme Caixa Geral de Depósitos, BPI et Millennium BCP acceptent les immigrés. Certaines permettent l\'ouverture en ligne.',
  'contract': 'Le contrat de travail au Portugal peut être à durée déterminée (maximum 2 ans, renouvelable) ou indéterminée. Le salaire minimum (RMMG) est de 920€/mois en 2026 et passe à 970€/mois le 01/01/2027 (Budget 2027 approuvé le 24/11/2026). L\'employeur doit vous inscrire à la Sécurité Sociale.',
  'contrat': 'Le contrat de travail au Portugal peut être à durée déterminée (maximum 2 ans, renouvelable) ou indéterminée. Le salaire minimum (RMMG) est de 920€/mois en 2026 et passe à 970€/mois le 01/01/2027 (Budget 2027 approuvé le 24/11/2026). L\'employeur doit vous inscrire à la Sécurité Sociale.',
  'document': 'Les principaux documents pour les immigrés au Portugal sont : Passeport, Titre de Séjour (AR), NIF, NISS et Numéro d\'Utente du SNS. Conservez toujours des copies PDF numérisées.',
  'renew': 'Renouvellement AIMA (Nov. 2026) : Les prolongations automatiques par décret sont TERMINÉES (DL 85-B/2025 expiré). Selon l\'Art. 63 du DR 84/2007, le titre expiré reste accepté jusqu\'à 6 mois si vous déposez votre demande sur portal-renovacoes.aima.gov.pt et portez le titre expiré + récépissé officiel payé avec QR Code.',
  'renouveler': 'Renouvellement AIMA (Nov. 2026) : Les prolongations automatiques par décret sont TERMINÉES. Selon l\'Art. 63 du DR 84/2007, déposez votre demande sur portal-renovacoes.aima.gov.pt dans les 6 mois et conservez votre carte expirée + récépissé officiel payé avec QR Code.',
  'citoyenneté': 'Nationalité Portugaise — Loi Organique 1/2026 & Règlement Promulgué le 13/12/2026 (réforme DL 237-A/2006) : 1. Résidence légale : 7 ans pour citoyens CPLP/UE (fenêtre de 9 ans) et 10 ans pour autres nationalités (fenêtre de 12 ans) depuis la délivrance du titre (dossiers pendants avant le 19/05/2026 : 5 ans). 2. Règlement (13/12/2026) : épreuves de langue (A2 ; présomption CPLP), culture, histoire et institutions, moyens de subsistance autonomes, déclaration solennelle démocratique et collecte biométrique auprès de l\'IRN/consulats (sans peine ferme > 3 ans). 3. Enfants nés au PT après le 19/05/2026 : 5 ans de séjour légal d\'un parent (avant : 1 an) ; Régime séfarade : ABROGÉ ; Mariage/Union de fait : 3 ans. Exclusivement auprès de l\'IRN (nacionalidade.justica.gov.pt).',
  'nationalité': 'Nationalité Portugaise — Loi Organique 1/2026 & Règlement Promulgué le 13/12/2026 : 7 ans CPLP/UE (fenêtre 9 ans) et 10 ans autres (fenêtre 12 ans ; dossiers pendants avant le 19/05/2026 : 5 ans). Application intégrale avec épreuves culturelles/linguistiques, moyens de subsistance, déclaration solennelle et biométrie auprès de l\'IRN (nacionalidade.justica.gov.pt).',
  'mira': 'Je suis MIRA — Assistant Intelligent pour les Droits des Migrants. J\'ai été créée pour aider les immigrés au Portugal avec des informations gratuites sur les documents, l\'emploi, la santé et l\'intégration. Nous ne remplaçons pas un conseil juridique professionnel.',
  'bonjour': 'Bonjour ! Je suis MIRA, votre assistante pour les questions d\'immigration et d\'intégration au Portugal. Comment puis-je vous aider aujourd\'hui ?',
  'salut': 'Salut ! Je suis MIRA, votre assistante pour les questions d\'immigration et d\'intégration au Portugal. Comment puis-je vous aider aujourd\'hui ?',
  'default': 'Je suis MIRA, votre assistante pour l\'immigration et l\'intégration au Portugal. Je peux vous aider pour le NIF, le NISS, l\'AIMA, les visas, le SNS, l\'emploi, l\'asile et plus. Quelle est votre question ?'
};

/**
 * PIPE-3 FIX (Fase E): consulta Supabase ai_knowledge como fonte primária.
 * Fallback para MIRA_LOCAL_KB se Supabase falhar ou sem resultado.
 * Recuperação SELECTIVA: máx. 3 nós relevantes, ≤ 500 chars.
 */
export const getVerifiedKbKnowledge = async (prompt: string, language: string = 'PT'): Promise<string | null> => {
  const p = prompt.toLowerCase();
  const lang = (language || 'PT').toUpperCase();

  // Extrair keywords principais do prompt (1-3 termos)
  const stopWords = new Set(['como', 'para', 'que', 'qual', 'quais', 'onde', 'quando', 'what', 'how', 'where', 'when', 'the', 'a', 'e', 'o', 'de', 'em']);
  const keywords = p
    .replace(/[^a-zà-ú0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !stopWords.has(w))
    .slice(0, 3);

  // --- FONTE PRIMÁRIA: Supabase ai_knowledge (SABER IA dinâmico) ---
  if (keywords.length > 0 && SUPABASE_URL) {
    try {
      const timeoutPromise = new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error('kb_timeout')), 2000)
      );

      const queryPromise = (async () => {
        const orFilters = keywords
          .map(kw => `topic.ilike.%${kw}%,information.ilike.%${kw}%`)
          .join(',');

        const { data, error } = await supabase
          .from('ai_knowledge')
          .select('topic, information, created_at, updated_at')
          .eq('is_verified', true)
          .or(orFilters)
          .limit(3);

        if (error || !data || data.length === 0) return null;

        // Actualizar versão da KB para invalidação de cache
        const latestTs = data
          .map(r => r.updated_at || r.created_at || '')
          .sort()
          .reverse()[0] || String(Date.now());
        if (latestTs > _currentKbVersion) _currentKbVersion = latestTs;

        // Concatenar resultados (máx ≈ 500 chars)
        const combined = data
          .map(r => `[${r.topic}] ${r.information}`)
          .join('\n---\n')
          .substring(0, 500);

        return combined;
      })();

      const result = await Promise.race([queryPromise, timeoutPromise]);
      if (result) return result;

    } catch (e) {
      // Timeout ou erro → fallback imediato para KB local (não bloqueia o agente)
      console.warn('⚠️ [MIRA KB] Supabase ai_knowledge indisponível, a usar fallback local.');
    }
  }

  // --- FALLBACK: MIRA_LOCAL_KB estática ---
  const kb = lang === 'EN' ? MIRA_LOCAL_KB_EN :
             lang === 'ES' ? MIRA_LOCAL_KB_ES :
             lang === 'FR' ? MIRA_LOCAL_KB_FR : MIRA_LOCAL_KB;

  for (const [key, response] of Object.entries(kb)) {
    if (key !== 'default' && p.includes(key)) return response;
  }
  return null;
};

/**
 * 🌐 DETECÇÃO & CONTRATO DE IDIOMA HIERÁRQUICO
 * 1. Idioma detectado na mensagem atual (prevalência máxima)
 * 2. Idioma da conversa recente
 * 3. Idioma da interface (UI)
 * 4. Fallback padrão: PT
 */
export const detectPromptLanguage = (prompt: string): 'PT' | 'EN' | 'ES' | 'FR' | null => {
  const p = prompt.toLowerCase();
  
  const ptScore = (p.match(/\b(não|está|para|com|tenho|fiquei|aguardando|manifestação|nacionalidade|obter|trabalho|quem|como|onde|quanto|tempo|anos|residência|minha|meu|meus|minhas|você|estou|quais|dúvida|notícias|pedir|preciso|precisa|carta|registo|quero|queria|saber|sobre|direitos|fazer|posso|pode|sou|somos|aqui|portugal|agendamento|conta|cartão|marcar)\b/gi) || []).length;
  const esScore = (p.match(/\b(no|está|para|con|tengo|quedé|esperando|manifestación|nacionalidad|obtener|trabajo|quien|cómo|donde|cuánto|tiempo|años|residencia|mi|mis|usted|estoy|cuáles|duda|noticias|pedir|necesito|necesita|registro|quiero|quisiera|saber|sobre|derechos|hacer|puedo|puede|soy|somos|aquí|cita|tarjeta)\b/gi) || []).length;
  const enScore = (p.match(/\b(the|is|are|for|with|have|stayed|waiting|nationality|get|work|who|how|where|how much|time|years|residence|my|you|which|doubt|news|need|visa|permit|want|know|about|rights|do|can|am|here|card|book)\b/gi) || []).length;
  const frScore = (p.match(/\b(le|la|les|pour|avec|ai|suis|attendant|nationalité|obtenir|travail|qui|comment|où|combien|temps|ans|résidence|mon|mes|vous|quels|doute|nouvelles|besoin|veux|savoir|sur|droits|faire|peux|peut|ici|carte|rdv)\b/gi) || []).length;

  if (ptScore > esScore && ptScore > enScore && ptScore > frScore) return 'PT';
  if (esScore > ptScore && esScore > enScore && esScore > frScore) return 'ES';
  if (enScore > ptScore && enScore > esScore && enScore > frScore) return 'EN';
  if (frScore > ptScore && frScore > esScore && frScore > enScore) return 'FR';

  return null;
};

export const resolveConversationLanguage = (prompt: string, historyLanguage?: string, uiLanguage?: string): 'PT' | 'EN' | 'ES' | 'FR' => {
  // 1. PREFERÊNCIA EXPLÍCITA DE IDIOMA DA UI (SOBERANA)
  if (uiLanguage && ['PT', 'EN', 'ES', 'FR'].includes(uiLanguage.toUpperCase())) {
    return uiLanguage.toUpperCase() as 'PT' | 'EN' | 'ES' | 'FR';
  }

  // 2. DETECÇÃO AUTOMÁTICA DO PROMPT (FALLBACK)
  const detected = detectPromptLanguage(prompt);
  if (detected) return detected;

  // 3. IDIOMA DO HISTÓRICO (FALLBACK)
  if (historyLanguage && ['PT', 'EN', 'ES', 'FR'].includes(historyLanguage.toUpperCase())) {
    return historyLanguage.toUpperCase() as 'PT' | 'EN' | 'ES' | 'FR';
  }

  // 4. FALLBACK CANÓNICO PADRÃO
  return 'PT';
};

const hasWord = (text: string, wordOrPhrase: string): boolean => {
  const escaped = wordOrPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Suporte a limites de palavra unicode
  const regex = new RegExp(`(^|[^a-záàâãéèêíïóôõöúçñ])${escaped}(?=[^a-záàâãéèêíïóôõöúçñ]|$)`, 'iu');
  return regex.test(text);
};

// 🏛️ DOMÍNIOS CANÓNICOS DE REGULARIZAÇÃO (MIRA AGENT POSTURE & DOMAIN RESILIENCE)
export const CANONICAL_DOMAINS: Record<string, { aliases: string[], PT: string, EN: string, ES: string, FR: string }> = {
  STUDENT_RESIDENCY: {
    aliases: [
      'regularizacao por estudos', 'regularização por estudos', 'regularizacao de estudantes', 'regularização de estudantes',
      'regularizacion por estudios', 'régularisation études', 'student regularization',
      'estudos', 'estudo', 'estudante', 'estudantes', 'student', 'students', 'étudiant', 'étudiants', 'estudiante', 'estudiantes',
      'art. 91', 'artigo 91', 'art 91', 'art. 91.º', 'artigo 91.º', 'art 91.º', '91.º', '91º', 'artículo 91', 'article 91',
      'visto d4', 'visto de estudante', 'residencia de estudante', 'residência de estudante', 'd4 visa', 'visado d4', 'visa d4',
      'faculdade', 'universidade', 'ensino superior', 'estudar em portugal', 'posso estudar', 'estudante pode trabalhar',
      'quiero estudiar en portugal', 'want to study in portugal', 'étudier au portugal'
    ],
    PT: `🎓 RESIDÊNCIA DE ESTUDANTE & ART. 91.º (LEI DE ESTRANGEIROS & LEI N.º 62/2026):

1. ENTRADA LEGAL & VISTO D4 CONSULAR:
Para estudar em Portugal, o percurso inicia-se obrigatoriamente com o pedido de Visto D4 de Estudante no Posto Consular de Portugal / VFS no país de residência antes da viagem, mediante comprovativo de matrícula ou admissão em estabelecimento de Ensino Superior ou cursos oficialmente reconhecidos.

2. EXTINÇÃO DA REGULARIZAÇÃO INTERNA (LEI N.º 62/2026):
A Lei n.º 62/2026 extinguiu a faculdade de regularização de estudantes entrados em território nacional sem visto consular prévio. É estritamente proibido entrar como turista e tentar regularizar por estudos.
Após a chegada a Portugal com o Visto D4 consular, o estudante comparece ao agendamento na AIMA para recolha de dados biométricos e emissão do Título de Residência.
- Requisitos: Matrícula ativa + Comprovativo de propinas + Meios de subsistência (bolsa, apoio familiar ou recursos próprios) + Alojamento + Registo criminal apostilado + Seguro de saúde / inscrição SNS.

3. DIREITO AO TRABALHO (ART. 97.º):
O estudante residente tem pleno direito legal de trabalhar a contrato ou recibos verdes. Basta efetuar a comunicação à AIMA e registar a atividade na Segurança Social (NISS).

4. JORNADA MIRA:
Posicionas-te na Estação 1 (Entrada/Vistos) ou Estação 6 (Residência AIMA).

[view:DOCUMENTS:student:Abrir Requisitos AIMA e Guia de Estudante] [view:LEARNING:Ver Cursos e Equivalências DGES] [view:JOBS:Ver Vagas Compatíveis com Estudante]`,
    EN: `🎓 STUDENT RESIDENCY & ART. 91 (PORTUGUESE IMMIGRATION LAW & LAW NO. 62/2026):

1. MANDATORY CONSULAR ENTRY & D4 VISA:
To study in Portugal, the legal pathway begins with applying for a D4 Student Visa at the Portuguese Consulate/VFS in your home country before travelling, with proof of enrollment/acceptance in Higher Education or recognized study programs.

2. ABOLITION OF IN-COUNTRY REGULARIZATION (LAW NO. 62/2026):
Law no. 62/2026 repealed the option for students to regularize from within Portugal after entering as tourists. Obtaining a prior consular D4 visa before travelling is strictly mandatory.
Upon arrival in Portugal holding the D4 visa, the student attends their scheduled AIMA appointment for biometric data and residence permit card issuance.
- Requirements: Active Enrollment + Tuition payment proof + Means of subsistence + Registered accommodation + Police clearance + Health insurance / SNS.

3. RIGHT TO WORK (ART. 97):
Student residents are legally entitled to work (employment contract or self-employment). You only need to notify AIMA and register with Social Security (NISS).

4. MIRA JOURNEY:
Anchored in Station 1 (Entry/Visas) or Station 6 (AIMA Residence).

[view:DOCUMENTS:student:Open AIMA Student Guide] [view:LEARNING:View DGES Courses & Equivalence] [view:JOBS:View Student Friendly Jobs]`,
    ES: `🎓 RESIDENCIA DE ESTUDIANTE Y ART. 91 (LEY DE EXTRANJERÍA & LEY N.º 62/2026):

1. ENTRADA LEGAL Y VISADO D4 CONSULAR:
El trámite se inicia obligatoriamente solicitando el Visado D4 de Estudiante en el Consulado de Portugal / VFS en el país de origen antes del viaje, con matrícula o carta de aceptación en Educación Superior.

2. EXTINCIÓN DE LA REGULARIZACIÓN INTERNA (LEY N.º 62/2026):
La Ley n.º 62/2026 derogó la regularización interna para estudiantes ingresados como turistas. Es obligatorio disponer de visado D4 tramitado antes del viaje.
Tras llegar a Portugal con el visado D4, el estudiante asiste a la cita en AIMA para biometría y emisión de la Tarjeta de Residencia.
- Requisitos: Matrícula activa + Pago de propinas/tasas + Medios de subsistencia + Alojamiento acreditado + Antecedentes penales + Seguro médico / SNS.

3. DERECHO A TRABAJAR (ART. 97):
El estudiante residente tiene derecho legal a trabajar (contrato laboral o autónomo/recibos verdes). Debe comunicarse a AIMA y registrarse en la Seguridad Social (NISS).

[view:DOCUMENTS:student:Abrir Requisitos AIMA y Guía de Estudiante] [view:LEARNING:Ver Cursos y Equivalencias DGES] [view:JOBS:Ver Ofertas de Empleo Compatibles]`,
    FR: `🎓 RÉSIDENCE ÉTUDIANT & ART. 91 (LOI SUR L'IMMIGRATION & LOI N.º 62/2026) :

1. ENTRÉE LÉGALE & VISA CONSULAIRE D4 :
La démarche commence obligatoirement par la demande du Visa D4 Étudiant au Consulat du Portugal / VFS avant le départ, avec attestation d'inscription dans l'Enseignement Supérieur.

2. ABROGATION DE LA RÉGULARISATION SUR PLACE (LOI N.º 62/2026) :
La Loi n.º 62/2026 a supprimé la régularisation interne des étudiants entrés comme touristes. L'obtention d'un visa D4 consulaire préalable avant le voyage est obligatoire.
Après l'arrivée au Portugal avec le visa D4, l'étudiant se présente au rendez-vous à l'AIMA pour l'enregistrement biométrique et la délivrance de la carte de séjour.
- Conditions : Inscription active + Moyens de subsistance + Logement + Casier judiciaire + Assurance santé / SNS.

3. DROIT DE TRAVAILLER (ART. 97) :
Les étudiants résidents ont le droit légal de travailler (contrat ou travail indépendant). Déclaration requise auprès de l'AIMA et inscription à la Sécurité Sociale (NISS).

[view:DOCUMENTS:student:Guide Résidence Étudiant AIMA] [view:LEARNING:Formations et Équivalences DGES] [view:JOBS:Offres d'Emploi Compatibles]`
  },

  VISTO_D1: {
    aliases: [
      'visto d1', 'd1', 'visto de trabalho', 'trabalho subordinado',
      'promessa de contrato', 'promessa de contrato de trabalho', 'promessa de trabalho', 'contrato de trabalho para visto',
      'd1 visa', 'visado d1', 'visa d1', 'trabajo subordinado', 'promesa de contrato'
    ],
    PT: `💼 VISTO D1 (TRABALHO SUBORDINADO & PROMESSA DE CONTRATO):

1. OBRIGAÇÃO CONSULAR PRÉVIA:
Para exercer atividade profissional subordinada em Portugal, o cidadão deve obter o Visto D1 no Consulado de Portugal no país de origem antes de viajar. A regularização como turista em território nacional foi extinta.

2. REQUISITOS DA EMPRESA CONTRATANTE:
- Emissão de Contrato de Trabalho ou Promessa de Contrato de Trabalho formal.
- Vencimento igual ou superior ao Salário Mínimo Nacional (RMMG em vigor).
- A empresa deve estar com situação contributiva e fiscal regularizada perante as Finanças e Segurança Social e registar a oferta no IEFP (ou utilizar o canal "Via Verde para Empresas").

3. INSTRUÇÃO DO PEDIDO:
Apresentação da Promessa assinada, registo criminal apostilado, seguro de viagem e comprovativo do IEFP junto do Consulado / VFS.

4. APÓS A CHEGADA:
Entrada legal em Portugal com visto de 2 entradas e agendamento na AIMA para emissão do Título de Residência de 2 anos.

[view:JOBS:Ver Vagas e Contratos] [view:DOCUMENT_ASSISTANT:Gerar Minuta de Promessa de Contrato]`,
    EN: `💼 D1 VISA (SUBORDINATE WORK & PROMISE OF EMPLOYMENT):

1. MANDATORY CONSULAR VISA:
Must be obtained at the Portuguese Consulate/VFS in your home country before travelling. Regularization from tourist status is legally extinct.

2. EMPLOYER REQUIREMENTS:
- Formal Employment Contract or Promise of Employment contract.
- Salary equal to or above the Portuguese National Minimum Wage in force.
- Employer with clean tax and Social Security standing, registering the position with IEFP (or Via Verde channel).

3. APPLICATION & ARRIVAL:
Submit signed promise, apostilled police clearance and travel insurance. Upon arrival, attend AIMA appointment to receive your 2-year Residence Card.

[view:JOBS:Browse Job Offers] [view:DOCUMENT_ASSISTANT:Generate Promise Letter PDF]`,
    ES: `💼 VISADO D1 (TRABAJO POR CUENTA AJENA Y PROMESA DE CONTRATO):

1. OBLIGATORIEDAD DE VISADO PREVIO:
Debe tramitarse en el Consulado de Portugal en el país de origen antes de viajar. La regularización como turista está extinta.

2. REQUISITOS DE LA EMPRESA CONTRATANTE:
- Contrato o Promesa formal de Contrato de Trabajo.
- Remuneración igual o superior al Salario Mínimo Nacional vigente.
- Empresa al corriente de pagos con Hacienda y Seguridad Social, con registro en IEFP (o canal Vía Verde).

3. LLEGADA Y AIMA:
Entrada a Portugal y cita en AIMA para emisión de la Tarjeta de Residencia de 2 años.

[view:JOBS:Ver Ofertas de Empleo] [view:DOCUMENT_ASSISTANT:Generar Minuta Promesa de Contrato]`,
    FR: `💼 VISA D1 (TRAVAIL SALARIÉ & PROMESSE D'EMBAUCHE) :

1. VISA CONSULAIRE OBLIGATOIRE :
À obtenir au Consulat du Portugal avant le départ. La régularisation sur place comme touriste est abrogée.

2. EXIGENCES EMPLOYEUR :
- Contrat ou Promesse formelle d'embauche avec salaire au moins égal au Salaire Minimum National en vigueur.
- Situation fiscale et sociale en règle et enregistrement auprès de l'IEFP (ou Via Verde).

[view:JOBS:Offres d'Emploi] [view:DOCUMENT_ASSISTANT:Modèle Promesse de Contrat]`
  },

  VIA_VERDE_EMPRESAS: {
    aliases: [
      'via verde para empresas', 'via verde empresas', 'via verde', 'tech visa',
      'contratacao acelerada', 'contratação acelerada', 'via verde for companies',
      'via verde pour entreprises', 'vía verde para empresas', 'vía verde empresas'
    ],
    PT: `🚀 VIA VERDE PARA EMPRESAS & ATRAÇÃO DE TALENTOS:

1. CANAL PRIORITÁRIO DESBUROCRATIZADO:
Regime especial criado para acelerar a contratação de trabalhadores e quadros internacionais por empresas sediadas em Portugal com atividade económica comprovada.

2. COMO FUNCIONA:
- A empresa emite a Promessa de Contrato e um Termo de Responsabilidade empresarial (que assegura alojamento e subsistência);
- Tramitação consular prioritária no país de origem e parecer célere articulado entre AIMA e IEFP;
- Agendamento facilitado e prioritário na AIMA após a entrada em território nacional.

3. TECH VISA & QUADROS TÉCNICOS:
Empresas tecnológicas certificadas pelo IAPMEI beneficiam de canal 100% digital com critérios salariais qualificados.

[view:JOBS:Ver Vagas Via Verde] [view:LOCAL_SERVICES:Ver Balcões AIMA e CLAIM]`,
    EN: `🚀 VIA VERDE FOR COMPANIES & TALENT ATTRACTION:

1. FAST-TRACK EMPLOYMENT CHANNEL:
Dedicated priority route for Portuguese companies hiring international talent with streamlined bureaucratic steps.

2. PROCESS:
- Employer issues a Promise of Contract and Corporate Responsibility Undertaking.
- Fast-track consular processing and fast AIMA/IEFP clearance.
- Priority AIMA appointment upon arrival in Portugal.

[view:JOBS:View Fast-Track Jobs] [view:LOCAL_SERVICES:View AIMA Support Centers]`,
    ES: `🚀 VÍA VERDE PARA EMPRESAS Y ATRACCIÓN DE TALENTO:

1. CANAL PRIORITARIO DE CONTRATACIÓN:
Mecanismo ágil para empresas radicadas en Portugal que contratan profesionales extranjeros.

2. FUNCIONAMIENTO:
- La empresa suscribe un Término de Responsabilidad y Promesa de Contrato.
- Tramitación consular preferente y dictamen rápido AIMA/IEFP.
- Cita preferente en AIMA a la llegada.

[view:JOBS:Ver Ofertas Vía Verde] [view:LOCAL_SERVICES:Ver Centros AIMA y CLAIM]`,
    FR: `🚀 VIA VERDE POUR ENTREPRISES & RECRUTEMENT INTERNATIONAL :

1. CANAL PRIORITAIRE ACCÉLÉRÉ :
Procédure rapide pour les entreprises au Portugal recrutant des talents étrangers avec Engagement de Prise en Charge d'entreprise et RDV AIMA prioritaire.

[view:JOBS:Offres Via Verde] [view:LOCAL_SERVICES:Centres AIMA et CLAIM]`
  },

  RETORNO_VOLUNTARIO: {
    aliases: [
      'retorno voluntario', 'retorno voluntário', 'retornar voluntariamente', 'retornar voluntario', 'retornar voluntário',
      'voltar para o meu pais', 'voltar para o meu país', 'voltar para o brasil', 'voltar para cabo verde', 'voltar para angola',
      'voltar para casa', 'voltar para minha terra', 'voltar para a minha terra', 'voltar para o pais de origem', 'voltar para o país de origem',
      'retornar ao meu pais', 'retornar ao meu país', 'retornar para o meu pais', 'retornar para o meu país', 'retornar para o brasil',
      'retornar para cabo verde', 'retornar a cabo verde', 'retornar para angola', 'retornar ao brasil', 'retornar a angola',
      'retornar ao pais de origem', 'retornar ao país de origem', 'retornar para a guine', 'retornar para a guiné',
      'regresso voluntario', 'regresso voluntário', 'regressar voluntariamente', 'regressar ao meu pais', 'regressar ao meu país',
      'regressar a cabo verde', 'regressar ao brasil', 'regressar a angola',
      'programa arvore', 'projeto arvore', 'projeto árvore', 'arvore viii', 'árvore viii', 'oim', 'iom', 'retornovoluntario',
      'ajuda para voltar', 'ajuda para regressar', 'ajuda para retornar', 'passagem de volta', 'passagem de regresso', 'passagem para voltar',
      'voluntary return', 'return voluntarily', 'return to my country', 'return home', 'iom return',
      'volver a mi pais', 'volver a mi país', 'regresar a mi pais', 'regresar a mi país',
      'retour volontaire', 'retourner volontairement', 'rentrer dans mon pays', 'rentrer au pays', 'rentrer chez moi'
    ],
    PT: `✈️ PROGRAMA DE RETORNO VOLUNTÁRIO & REINTEGRAÇÃO (OIM / AIMA — Projeto ÁRVORE):

1. O QUE É:
Programa oficial gerido pela Organização Internacional para as Migrações (OIM) em parceria com a AIMA, destinado a migrantes em situação de vulnerabilidade que desejam regressar voluntariamente e com dignidade ao país de origem.

2. APOIOS DISPONÍVEIS:
- Passagem aérea internacional integralmente paga até ao aeroporto de destino final;
- Apoio na obtenção de documentos de viagem (passaporte / salvo-conduto consular);
- Subsídio de reinstalação e apoio à reintegração económica (formação, desenvolvimento de micro-atividades);
- Acompanhamento especializado no embarque.

3. CONSEQUÊNCIA LEGAL OBRIGATÓRIA (Artigo 139.º da Lei 23/2007):
A concessão do apoio financeiro ao retorno voluntário implica uma interdição de entrada em Portugal e no Espaço Schengen por um período de 3 anos, a contar da data de saída (salvo se o beneficiário reembolsar a totalidade do apoio recebido).

4. COMO CONTACTAR E CANDIDATAR-SE:
- Linha Gratuita OIM: 808 257 257 (ou +351 218 106 191)
- Portal Oficial: retornovoluntario.pt
- Atendimento Presencial: Balcões CNAIM / CLAIM em Lisboa, Porto e Faro.

[view:LOCAL_SERVICES:Ver Balcões CNAIM e Apoio Social] [view:DOCUMENTS:voluntary_return:Programa de Retorno Voluntário (ARVoRE VIII)]`,
    EN: `✈️ VOLUNTARY RETURN & REINTEGRATION PROGRAM (IOM / AIMA — ARVoRE Project):

1. PURPOSE:
Official program managed by the International Organization for Migration (IOM) in partnership with AIMA, providing assistance to migrants who wish to return voluntarily and safely to their country of origin.

2. ASSISTANCE PROVIDED:
- Full international flight ticket to your final destination;
- Consular travel document assistance;
- Reinstallation and reintegration grant for economic stability;
- Departure and airport logistics assistance.

3. LEGAL NOTICE (Art. 139 of Law 23/2007):
Voluntary return funded by the Portuguese State incurs a 3-year entry ban to Portugal and the Schengen Area (unless fully reimbursed to the State).

4. HOW TO APPLY:
- Official Portal: retornovoluntario.pt
- Phone Support: +351 218 106 191 (or 808 257 257)
- In person at CNAIM centers (Lisbon, Porto, Faro).

[view:DOCUMENTS:voluntary_return:Voluntary Return Program (ARVoRE VIII)]`,
    ES: `✈️ PROGRAMA DE RETORNO VOLUNTARIO Y REINTEGRACIÓN (OIM / AIMA):

1. DESTINATARIOS:
Programa gestionado por la Organización Internacional para las Migraciones (OIM) y AIMA para personas que desean regresar voluntariamente a su país de origen sin costes.

2. APOYOS INCLUIDOS:
- Billete de avión completo hasta el destino final;
- Gestión de salvoconductos y documentación consular;
- Ayuda económica de reinstalación y micro-proyectos;
- Acompañamiento en el aeropuerto.

3. CONSECUENCIA LEGAL (Art. 139 Ley 23/2007):
El retorno voluntario subvencionado conlleva una prohibición de entrada en Portugal y espacio Schengen durante 3 años (a menos que se reembolsen los gastos al Estado).

4. CONTACTO:
- Portal Oficial: retornovoluntario.pt | Teléfono: +351 218 106 191 / 808 257 257
- Centros CNAIM en Lisboa, Oporto y Faro.

[view:DOCUMENTS:voluntary_return:Programa de Retorno Voluntario (ARVoRE VIII)]`,
    FR: `✈️ PROGRAMME DE RETOUR VOLONTAIRE & RÉINTÉGRATION (OIM / AIMA) :

1. BÉNÉFICIAIRES :
Programme officiel de l'Organisation Internationale pour les Migrations (OIM) et de l'AIMA pour un retour digne et volontaire au pays d'origine.

2. AIDES FOURNIES :
- Billet d'avion intégralement pris en charge ;
- Aide à l'obtention des laissez-passer consulaires ;
- Allocation de réinstallation et accompagnement de projet ;
- Assistance à l'aéroport de départ.

3. CONSÉQUENCE JURIDIQUE (Art. 139 Loi 23/2007) :
Interdiction de séjour au Portugal et dans l'Espace Schengen de 3 ans (sauf remboursement intégral).

4. CONTACT :
- Site officiel : retornovoluntario.pt | Tél : +351 218 106 191 / 808 257 257
- Bureaux CNAIM (Lisbonne, Porto, Faro).

[view:DOCUMENTS:voluntary_return:Programme de Retour Volontaire (ARVoRE VIII)]`
  },

  PACOTE_LEGISLATIVO_PROMULGADO_2026: {
    aliases: [
      'pacote de leis', 'novo pacote de leis', 'presidente promulgou', 'promulgou', 'promulgacao', 'promulgação',
      'tribunal constitucional', 'nova lei de estrangeiros', 'novas leis', 'mudancas de lei', 'mudanças de lei',
      'lei de estrangeiros 2026', 'novas regras de imigracao', 'novas regras de imigração', 'novas regras',
      'regras de imigracao', 'regras de imigração', 'mudancas na imigracao', 'mudanças na imigração',
      'novas leis de imigracao', 'novas leis de imigração', 'leis de imigracao', 'leis de imigração',
      'promulgated law', 'new immigration law', 'new immigration rules', 'immigration rules',
      'nueva ley de extranjeria', 'nuevas reglas de inmigracion', 'nuevas reglas de inmigración', 'reglas de inmigracion',
      'nouvelle loi immigration', 'nouvelles regles immigration', 'nouvelles règles d immigration', 'nouvelles règles d\'immigration'
    ],
    PT: `⚠️ NOVO PACOTE LEGISLATIVO DE IMIGRAÇÃO & ASILO (PROMULGADO EM 31/08/2026):

O Presidente da República promulgou o novo quadro legal que endurece severamente as regras de entrada, permanência e expulsão em Portugal. O Tribunal Constitucional travou a expulsão de crianças nascidas em Portugal, mas todo o restante pacote de restrições pesadas entrou em vigor:

🚨 1. MEDIDAS DURAS & RESTRIÇÕES SEVERAS PARA OS IMIGRANTES:
• FIM TOTAL DA REGULARIZAÇÃO EM PORTUGAL: A Manifestação de Interesse (Art. 88.º/89.º) acabou em definitivo. Entrar como turista e tentar trabalhar ou regularizar-se já NÃO é permitido. Pedidos feitos em território nacional sem visto consular prévio são liminarmente recusados com notificação para abandonar o país.
• REAGRUPAMENTO FAMILIAR MUITO MAIS DIFÍCIL (Art. 98.º): Exigência de tempo de residência legal prévia do titular e comprovação rigorosa de rendimentos e habitação registada na AT (Portaria 1563/2007). Familiares que já estejam em Portugal sem visto enfrentam risco direto de recusa.
• CENTROS DE INSTALAÇÃO TEMPORÁRIA (CIT) & DETENÇÃO: Criação e expansão de centros fechados para retenção de migrantes em processo de afastamento ou em procedimentos acelerados de asilo nas fronteiras e aeroportos.
• NOTIFICAÇÕES DE ABANDONO VOLUNTÁRIO & EXPULSÃO: A Lei n.º 62/2026 distingue 20 a 30 dias após indeferimento/cancelamento (Art. 138.º, n.º 1) e 10 a 20 dias em decisão de afastamento/expulsão (Art. 160.º, n.º 1), além de revogar o deferimento tácito (Art. 82.º, n.º 7; prazos de 90+30d concessão / 60d renovação). O incumprimento implica expulsão coerciva com interdição Schengen por 3 a 5 anos.
• MULTAS PESADAS & FISCALIZAÇÃO POLICIAL: Coimas agravadas para empregadores que contratem estrangeiros sem título, levando empresas a rescindir contratos ou recusar contratações, além de fiscalizações reforçadas da AIMA, PSP, GNR e ACT.

🛡️ 2. O QUE O TRIBUNAL CONSTITUCIONAL IMPEDIU:
• Proibição de expulsão de crianças nascidas em território português;
• Proibição de separação forçada entre pais e filhos menores dependentes;
• Garantia formal de recurso aos tribunais.

📋 3. QUAL É A ÚNICA VIA LEGAL AGORA?
• Exige-se obrigatoriamente um VISTO CONSULAR emitido no país de origem antes de viajar (D1 Trabalho, D2 Empreendedor, D3 Altamente Qualificado, D4 Estudante, D7 Aposentado/Rendimentos, D8 Nómada Digital ou Visto de Procura de Trabalho);
• Se estás em situação irregular e sem perspetiva de visto, o Programa de Apoio ao Retorno Voluntário (OIM / AIMA) é a alternativa oficial gratuita para regressar com dignidade e apoio à reintegração.

[view:LOCAL_SERVICES:Ver Balcões AIMA e Apoio Legal] [view:DOCUMENTS:voluntary_return:Programa de Retorno Voluntário (ARVoRE VIII)] [view:DOCUMENT_ASSISTANT:Gerar Minutas Oficiais]`,
    EN: `⚠️ NEW RESTRICTIVE IMMIGRATION & ASYLUM LAW (PROMULGATED AUGUST 31, 2026):

The President of Portugal has promulgated the new immigration and asylum law that severely tightens entry, residence, and deportation rules. While the Constitutional Court prevented the deportation of children born in Portugal, the rest of the strict package is now in full force:

🚨 1. TOUGH MEASURES & SEVERE RESTRICTIONS:
• TOTAL END OF IN-COUNTRY REGULARIZATION: Expressions of Interest (Art. 88/89) are permanently extinct. Arriving on a tourist visa to look for work or regularize is strictly illegal. In-country applications without a consular visa are rejected on the spot with departure orders.
• STRICTER & DELAYED FAMILY REUNIFICATION (Art. 98): Requires prior legal residency length and rigid proof of family income. Undocumented relatives already in Portugal face severe rejection risks.
• DETENTION CENTERS (CIT) & BORDER CAMPS: Expansion of closed Temporary Installation Centers to detain irregular migrants undergoing expulsion or during fast-track border asylum reviews.
• FAST DEPORTATION & SCHENGEN ENTRY BANS: Short departure deadlines. Non-compliance results in forced expulsion and 3 to 5-year entry bans across the Schengen Area.
• MASSIVE FINES FOR EMPLOYERS: Substantially increased penalties for companies hiring undocumented workers, causing severe job barriers and intensified police/labor raids.

🛡️ 2. SAFEGUARDS UPHELD BY THE CONSTITUTIONAL COURT:
• Absolute ban on deporting children born in Portugal;
• Prohibition of forced separation of families with minor children;
• Right to judicial review.

📋 3. THE ONLY LEGAL PATHWAY:
• You MUST obtain a Consular Visa prior to traveling (D1 Work, D2 Entrepreneur, D3 Tech, D4 Student, D7 Passive Income, D8 Nomad, or Job Seeker Visa);
• For those in an irregular situation with no legal pathway, the IOM Voluntary Return Program (ARVoRE VIII) provides free flight and reintegration aid.

[view:LOCAL_SERVICES:View AIMA Support Centers] [view:DOCUMENTS:voluntary_return:Voluntary Return Program (ARVoRE VIII)] [view:DOCUMENT_ASSISTANT:Generate Official PDF Forms]`,
    ES: `⚠️ NUEVO PAQUETE LEGISLATIVO RESTRICTIVO DE EXTRANJERÍA (PROMULGADO EL 31/08/2026):

El Presidente de la República ha promulgado el nuevo marco legal que endurece notablemente las condiciones de inmigración y asilo en Portugal. Aunque el Tribunal Constitucional frenó la expulsión de menores nacidos en Portugal, la nueva ley impone fuertes restricciones:

🚨 1. SEVERAS RESTRICCIONES Y MEDIDAS DURAS:
• FIN DEFINITIVO DE LA REGULARIZACIÓN EN DESTINO: La Manifestación de Interés (Art. 88/89) queda totalmente extinguida. Llegar como turista para trabajar o regularizarse ya NO es posible y genera orden de expulsión.
• REAGRUPACIÓN FAMILIAR MÁS DIFÍCIL (Art. 98): Exigencia de residencia legal previa consolidada y demostración económica estricta. Familiares sin visado en territorio luso afrontan graves trabas.
• CENTROS DE RETENCIÓN (CIT) Y CONTROL FRONTERIZO: Creación y uso de centros de internamiento para extranjeros en procesos de devolución o solicitudes de asilo en frontera.
• ÓRDENES DE ABANDONO Y PROHIBICIÓN SCHENGEN: Plazos cortos para salida voluntaria bajo apercibimiento de expulsión coercitiva y prohibición de entrada en el espacio Schengen de 3 a 5 años.
• MULTAS ELEVADAS A EMPLEADORES: Sanciones económicas muy severas para empresas que contraten personas sin permiso y mayor fiscalización policial.

🛡️ 2. SALVAGUARDAS DEL TRIBUNAL CONSTITUCIONAL:
• No expulsión de niños nacidos en territorio portugués;
• Prohibición de separación de familias con hijos menores;
• Derecho a recurso judicial.

📋 3. LA ÚNICA VÍA LEGAL:
• Tramitar obligatoriamente un VISADO CONSULAR previo en el país de origen (Visado D1 Trabajo, D2 Emprendedor, D3 Tech, D4 Estudiante, D7 Jubilados/Rentas, D8 Nómada o Búsqueda de Empleo);
• En situación irregular sin salida legal, el Programa de Retorno Voluntario (OIM / AIMA) ofrece billete gratuito y ayuda económica.

[view:LOCAL_SERVICES:Ver Centros AIMA] [view:DOCUMENTS:voluntary_return:Programa de Retorno Voluntario (ARVoRE VIII)] [view:DOCUMENT_ASSISTANT:Generar Formularios Oficiales]`,
    FR: `⚠️ NOUVELLES RÈGLES STRICTES D'IMMIGRATION & ASILE (PROMULGUÉES LE 31/08/2026) :

Le Président de la République a promulgué la nouvelle loi qui durcit considérablement les conditions d'immigration et d'asile au Portugal. Bien que la Cour Constitutionnelle ait interdit l'expulsion des mineurs nés au Portugal, la loi impose des restrictions sévères :

🚨 1. RESTRICTIONS SÉVÈRES ET MESURES STRICTES :
• FIN DÉFINITIVE DE LA RÉGULARISATION SUR PLACE : Les Déclarations d'Intérêt (Art. 88/89) sont définitivement supprimées. Arriver en touriste pour travailler n'est plus permis et entraîne une obligation de quitter le territoire.
• REGROUPEMENT FAMILIAL DURCI (Art. 98) : Exigence d'une durée préalable de séjour régulier du demandeur et justificatifs de revenus renforcés.
• CENTRES DE RÉTENTION (CIT) : Rétention possible des personnes en situation irrégulière ou en procédure accélérée d'asile aux frontières.
• EXPULSION & INTERDICTION SCHENGEN : Délais stricts pour quitter le territoire sous peine d'expulsion forcée avec interdiction de séjour de 3 à 5 ans dans tout l'Espace Schengen.
• FORTES AMENDES POUR LES EMPLOYEURS : Sanctions financières très lourdes pour le travail non déclaré et contrôles accrus.

🛡️ 2. CE QUE LA COUR CONSTITUTIONNELLE A PROTÉGÉ :
• Interdiction formelle d'expulser les enfants nés au Portugal ;
• Interdiction de séparation forcée des familles avec mineurs ;
• Maintien des voies de recours.

📋 3. LA SEULE VOIE LÉGALE :
• Obtenir obligatoirement un VISA CONSULAIRE avant le départ (D1 Travail, D2 Entrepreneur, D3 Tech, D4 Études, D7 Revenus Passifs, D8 Nomade ou Recherche d'Emploi) ;
• Pour les personnes sans perspective de régularisation, le Programme de Retour Volontaire (OIM / AIMA) prend en charge le billet d'avion et l'aide à la réinstallation.

[view:LOCAL_SERVICES:Centres AIMA] [view:DOCUMENTS:voluntary_return:Programme de Retour Volontaire (ARVoRE VIII)] [view:DOCUMENT_ASSISTANT:Modèles Officiels PDF]`
  },

  REAGRUPAMENTO_FAMILIAR: {
    aliases: [
      'reagrupamento familiar', 'reagrupamento', 'reagrupar', 'trazer familia', 'trazer família', 'trazer esposa', 'trazer marido',
      'trazer filhos', 'reagrupamento aima', 'visto d6', 'visto de reagrupamento', 'family reunification', 'reagrupacion familiar',
      'regroupement familial', 'art 98', 'artigo 98', 'artigo 98.º', 'art. 98.º', 'reunir familia', 'portal reagrupamento'
    ],
    PT: `👨‍👩‍👧 REAGRUPAMENTO FAMILIAR EM PORTUGAL (Art. 98.º a 108.º da Lei 23/2007 — Legislação 2026):

1. QUEM PODE REAGRUPAR & QUEM TEM DIREITO:
- Titular com Autorização de Residência válida em Portugal (ou recibo comprovativo de renovação).
- Podem ser reagrupados: Cônjuge ou parceiro em União de Facto reconhecida; Filhos menores ou incapazes a cargo de ambos ou de um dos cônjuges; Filhos maiores solteiros a cargo que estudem em Portugal; Ascendentes em 1.º grau (pais) na dependência económica do residente.

2. MEIOS DE SUBSISTÊNCIA EXIGIDOS (Portaria n.º 1563/2007):
O cálculo é feito com base no Salário Mínimo Nacional (RMMG 920€/mês):
- 100% para o Titular Requerente (920€/mês = 11.040€/ano);
- 50% para o Cônjuge / 2.º Adulto (460€/mês = 5.520€/ano);
- 30% para cada Filho Menor ou dependente (276€/mês = 3.312€/ano).
Comprovados por IRS + recibos de vencimento recentes ou saldo bancário anual equivalente em Portugal.

3. ALOJAMENTO CONDIGNO COMPROVADO:
Contrato de Arrendamento registado no Portal das Finanças (AT) com os respetivos recibos de renda eletrónicos, ou Escritura de Imóvel. Atestados de complacência sem título de habitação foram abolidos.

4. DOCUMENTOS DOS FAMILIARES:
- Certidões de Casamento/Nascimento emitidas há menos de 6 meses com Apostila de Haia no país de origem e tradução certificada para português.
- Certificado de Registo Criminal do país de origem dos dependentes maiores de 16 anos (Apostilado).

5. PROCEDIMENTO DE PEDIDO:
- Familiares fora de Portugal: O processo inicia-se com o Visto de Residência D6 no Posto Consular / VFS no país de origem.
- Familiares em Portugal / Menores: Marcação e submissão através do Portal Digital da AIMA (aima.gov.pt).

[view:DOCUMENT_ASSISTANT:Gerar Minuta de Reagrupamento Familiar] [view:SIMULATORS:habitacao:Verificar Custo de Vida] [view:LOCAL_SERVICES:Ver Balcões AIMA]`,
    EN: `👨‍👩‍👧 FAMILY REUNIFICATION IN PORTUGAL (Art. 98 to 108 of Law 23/2007 — 2026 Rules):

1. ELIGIBILITY & FAMILY MEMBERS:
- Sponsor must hold a valid Portuguese Residence Permit (or renewal proof).
- Eligible relatives: Spouse or registered civil partner; Minor or dependent children of either or both partners; Single adult children who are dependents studying in Portugal; Dependent first-degree ascendants (parents).

2. FINANCIAL MEANS OF SUBSISTENCE (Portaria 1563/2007):
Based on the Portuguese National Minimum Wage (RMMG €920/mo):
- 100% for the Sponsor (€920/mo = €11,040/year);
- 50% for Spouse/2nd adult (€460/mo = €5,520/year);
- 30% for each Minor/Dependent Child (€276/mo = €3,312/year).
Proven via tax returns (IRS), recent payslips, or Portuguese bank savings.

3. SUITABLE ACCOMMODATION:
Lease agreement registered with the Portuguese Tax Authority (AT) with electronic rent receipts, or Property Deed. Informal affidavits without registered housing title are invalid.

4. REQUIRED CIVIL CERTIFICATES:
- Marriage/Birth certificates issued within the last 6 months, Hague Apostilled in country of origin with certified Portuguese translation.
- Criminal record certificates for all family members aged 16 and over (Apostilled).

5. HOW TO APPLY:
- Relatives abroad: Apply for a D6 Family Reunification Visa at the Portuguese Consulate / VFS in their country of residence.
- Relatives in Portugal: Appointment and application via the AIMA Digital Portal (aima.gov.pt).

[view:DOCUMENT_ASSISTANT:Generate Reunification Request PDF] [view:LOCAL_SERVICES:View AIMA Support Centers]`,
    ES: `👨‍👩‍👧 REAGRUPACIÓN FAMILIAR EN PORTUGAL (Art. 98 a 108 Ley 23/2007 — Normativa 2026):

1. BENEFICIARIOS Y REQUISITOS:
- Titular de Autorización de Residencia válida en Portugal.
- Familiares con derecho: Cónyuge o pareja de hecho registrada; Hijos menores o dependientes; Hijos mayores solteros estudiantes; Ascendientes directos (padres) a cargo.

2. MEDIOS DE SUBSISTENCIA EXIGIDOS:
Calculados sobre el Salario Mínimo Nacional (RMMG 920€/mes):
- 100% Titular solicitante (920€/mes = 11.040€/año);
- 50% Cónyuge / 2.º Adulto (460€/mes = 5.520€/año);
- 30% por cada Hijo Menor o dependiente (276€/mes = 3.312€/año).
Acreditados mediante IRPF (IRS), nóminas recientes o saldo bancario anual en Portugal.

3. VIVIENDA ADECUADA Y DOCUMENTOS:
- Contrato de arrendamiento registrado en Hacienda (AT) o Escritura de propiedad.
- Certificados civiles de matrimonio/nacimiento con Apostilla de La Haya y traducción jurada.
- Antecedentes penales de dependientes mayores de 16 años apostillados.

4. CÓMO TRAMITAR:
- Familiares en el extranjero: Tramitación del Visado D6 en el Consulado de Portugal / VFS.
- Familiares en Portugal: Cita y expediente en el Portal Digital AIMA (aima.gov.pt).

[view:DOCUMENT_ASSISTANT:Generar Minuta de Reagrupación Familiar] [view:LOCAL_SERVICES:Ver Centros AIMA]`,
    FR: `👨‍👩‍👧 REGROUPEMENT FAMILIAL AU PORTUGAL (Art. 98 à 108 Loi 23/2007 — Directives 2026) :

1. AYANTS DROIT & CONDITIONS :
- Le demandeur doit détenir un Titre de Séjour valide au Portugal.
- Membres éligibles : Conjoint ou partenaire d'union civile enregistrée ; Enfants mineurs ou dépendants ; Enfants majeurs célibataires poursuivant des études au Portugal ; Ascendants directs (parents) à charge.

2. RESSOURCES FINANCIÈRES EXIGÉES :
Basées sur le Salaire Minimum National (920€/mois) :
- 100% pour le Titulaire (920€/mois = 11.040€/an) ;
- 50% pour le Conjoint (460€/mois = 5.520€/an) ;
- 30% par Enfant mineur/dépendant (276€/mois = 3.312€/an).

3. LOGEMENT & PIÈCES REQUISES :
- Contrat de bail enregistré auprès de l'administration fiscale (AT) ou Titre de propriété.
- Actes d'état civil apostillés de La Haye avec traduction certifiée en portugais.
- Casier judiciaire apostillé pour les membres âgés de 16 ans et plus.

4. PROCÉDURE :
- Membres à l'étranger : Demande de Visa D6 au Consulat du Portugal / VFS.
- Membres au Portugal : Portail Digital AIMA (aima.gov.pt).

[view:DOCUMENT_ASSISTANT:Modèle Demande Regroupement Familial] [view:LOCAL_SERVICES:Centres AIMA]`
  },

  VISTO_D7: {
    aliases: [
      'visto d7', 'd7', 'aposentado', 'aposentados', 'aposentadoria', 'reformado', 'reformados', 'reforma', 'rendimentos passivos',
      'visto para aposentado', 'visto para reformado', 'visto de rendimentos proprios', 'visto de rendimentos próprios',
      'd7 visa', 'retiree visa', 'passive income visa', 'visado d7', 'visa d7', 'visado jubilado', 'visa retraite'
    ],
    PT: `🏠 VISTO D7 (APOSENTADOS, REFORMADOS & RENDIMENTOS PASSIVOS):

1. A QUEM SE DESTINA:
Cidadãos estrangeiros que vivam de rendimentos passivos estáveis e regulares, designadamente:
- Pensões de reforma / aposentadoria oficiais;
- Rendimentos prediais (imóveis arrendados no país de origem ou em Portugal);
- Dividendos societários, aplicações financeiras, fundos de investimento ou direitos de propriedade intelectual.

2. COMPROVAÇÃO FINANCEIRA MÍNIMA OBRIGATÓRIA:
O valor base exigido pela lei portuguesa corresponde a 100% do Salário Mínimo Nacional anual:
- Titular Requerente: 920€/mês (mínimo 11.040€/ano);
- Cônjuge / 2.º Adulto: +50% (460€/mês = 5.520€/ano adicionais);
- Por cada Filho / Dependente: +30% (276€/mês = 3.312€/ano adicionais).

3. PASSOS ESSENCIAIS DE PREPARAÇÃO:
- Obter NIF português (com morada atualizada ou representação fiscal);
- Abrir conta bancária num banco em Portugal e transferir fundos equivalentes a pelo menos 1 a 2 anos de despesas (recomendado 15.000€ a 30.000€ depositados em Portugal);
- Comprovativo de Alojamento de Longa Duração: Contrato de arrendamento de 1 ano registado na AT, Escritura de compra de imóvel, ou Termo de Alojamento assinado por residente legal;
- Seguro de Saúde Internacional com cobertura médica e de repatriamento (mínimo 30.000€) OU Certificado PB4 / CDAM para cidadãos brasileiros (gratuito e emitido online no Gov.br);
- Registo criminal apostilado de Haia emitido no país de origem.

4. PEDIDO CONSULAR & AIMA:
O pedido do Visto D7 é submetido no Posto Consular de Portugal / VFS no país de residência. Após a chegada a Portugal com o visto, o requerente comparece ao agendamento na AIMA para recolha de dados biométricos e emissão do Título de Residência de 2 anos (renovável por 3 anos).

[view:DOCUMENT_ASSISTANT:Gerar Minuta D7 Rendimentos Passivos] [view:SIMULATORS:habitacao:Verificar Custo de Vida] [view:LOCAL_SERVICES:Ver Balcões AIMA e Consulados]`,
    EN: `🏠 D7 VISA (RETIREES, PENSIONERS & PASSIVE INCOME HOLDERS):

1. TARGET AUDIENCE:
Foreign nationals with regular, stable passive income streams, including:
- Official retirement/pension payments;
- Real estate rental income from properties owned abroad or in Portugal;
- Company dividends, financial investments, bonds, or intellectual property royalties.

2. MINIMUM FINANCIAL REQUIREMENT:
Based on 100% of the Portuguese National Minimum Wage:
- Main Applicant: €920/month (€11,040/year minimum);
- Spouse / 2nd Adult: +50% (€460/month = €5,520/year);
- Per Dependent Child: +30% (€276/month = €3,312/year).

3. ESSENTIAL STEPS:
- Obtain a Portuguese NIF (Tax Number);
- Open a bank account in Portugal and transfer at least 1-2 years of living expenses (€15,000 to €30,000+);
- Long-term accommodation: 1-year AT-registered lease agreement or property deed;
- Comprehensive international health insurance (minimum €30,000 coverage with repatriation) OR PB4 health agreement form for Brazilian nationals;
- Hague Apostilled police clearance from home country.

4. APPLICATION PROCESS:
Apply for the D7 Visa at the Portuguese Consulate/VFS in your home country. Upon arrival in Portugal, attend your AIMA appointment to receive your 2-year renewable Residence Card.

[view:DOCUMENT_ASSISTANT:Generate D7 Passive Income Form PDF] [view:SIMULATORS:habitacao:Check Cost of Living] [view:LOCAL_SERVICES:View AIMA & Consular Centers]`,
    ES: `🏠 VISADO D7 (JUBILADOS, PENSIONISTAS Y RENTAS PASIVAS):

1. DESTINATARIOS:
Ciudadanos extranjeros que dispongan de ingresos pasivos regulares y demostrables:
- Pensiones oficiales de jubilación / retiro;
- Rentas por alquiler de bienes inmuebles;
- Dividendos de empresas, inversiones financieras o derechos de autor.

2. REQUISITOS ECONÓMICOS MÍNIMOS:
Calculados sobre el Salario Mínimo Nacional portugués:
- Solicitante Principal: 920€/mes (11.040€/año mínimo);
- Cónyuge / 2.º Adulto: +50% (460€/mes = 5.520€/año);
- Por cada Hijo dependiente: +30% (276€/mes = 3.312€/año).

3. TRÁMITES FUNDAMENTALES:
- NIF portugués y cuenta bancaria abierta en Portugal con transferencia de fondos de 1 año (15.000€ a 30.000€);
- Contrato de alquiler de 1 año registrado en Hacienda (AT) o Escritura de compraventa;
- Seguro médico internacional con cobertura mínima de 30.000€ o formulario PB4 para ciudadanos brasileños;
- Antecedentes penales apostillados de La Haya.

4. TRAMITACIÓN:
Solicitud en el Consulado de Portugal / VFS. Tras llegar a Portugal, cita en AIMA para emisión de la Tarjeta de Residencia de 2 años.

[view:DOCUMENT_ASSISTANT:Generar Minuta D7 Rentas Pasivas] [view:SIMULATORS:habitacao:Consultar Coste de Vida] [view:LOCAL_SERVICES:Ver Centros AIMA]`,
    FR: `🏠 VISA D7 (RETRAITÉS, PENSIONNÉS ET REVENUS PASSIFS) :

1. BÉNÉFICIAIRES :
Ressortissants étrangers disposant de revenus passifs réguliers et stables :
- Pensions officielles de retraite ;
- Revenus locatifs immobiliers ;
- Dividendes de sociétés, placements financiers ou redevances.

2. CONDITIONS FINANCIÈRES MINIMALES :
Basées sur le Salaire Minimum National au Portugal :
- Demandeur principal : 920€/mois (11.040€/an minimum) ;
- Conjoint : +50% (460€/mois = 5.520€/an) ;
- Par Enfant à charge : +30% (276€/mois = 3.312€/an).

3. DÉMARCHES ESSENTIELLES :
- Obtention du NIF portugais et ouverture de compte bancaire au Portugal avec réserve financière pour 1 an (15.000€ à 30.000€) ;
- Bail de location de 1 an enregistré aux Impôts (AT) ou Titre de propriété ;
- Assurance santé internationale (couverture minimale de 30.000€ avec rapatriement) ;
- Casier judiciaire apostillé de La Haye.

4. PROCÉDURE CONSULAIRE ET AIMA :
Dépôt au Consulat du Portugal / VFS. À l'arrivée au Portugal, convocation à l'AIMA pour la délivrance du Titre de Séjour de 2 ans.

[view:DOCUMENT_ASSISTANT:Modèle Justificatif D7 Revenus Passifs] [view:LOCAL_SERVICES:Centres AIMA]`
  },

  VISTO_D8: {
    aliases: [
      'visto d8', 'd8', 'nomada digital', 'nómada digital', 'nomadas digitais', 'nómadas digitais',
      'digital nomad', 'digital nomads', 'nomade digital', 'teletrabalho', 'trabalho remoto',
      'trabalhar remotamente', 'remote work', 'd8 visa', 'visado d8', 'visa d8'
    ],
    PT: `💻 VISTO D8 (NÓMADAS DIGITAIS & TRABALHO REMOTO INTERNACIONAL):

1. A QUEM SE DESTINA:
Trabalhadores dependentes (teletrabalho) ou independentes (prestadores de serviços) com contrato ou clientes sediados fora de Portugal.

2. MODALIDADES:
- Estada Temporária: Válido até 1 ano (para estadas de curta duração, sem direito inicial a reagrupamento de longa duração).
- Visto de Residência: Válido para entrada e emissão de Título de Residência AIMA de 2 anos (renovável por 3 anos).

3. COMPROVAÇÃO DE MEIOS DE SUBSISTÊNCIA:
- Rendimentos mensais médios comprovados nos últimos 3 meses iguais ou superiores a 4 vezes o Salário Mínimo Nacional (RMMG em vigor).
- Contrato de trabalho remoto, declaração da entidade empregadora ou contratos de prestação de serviços internacionais.
- Comprovativo de domicílio fiscal e extratos bancários que atestem solvência.

4. ENQUADRAMENTO FISCAL:
Estrangeiros residentes podem usufruir de regimes fiscais competitivos mediante inscrição no Portal das Finanças com NIF.

[view:SIMULATORS:recibos:Simular Rendimentos] [view:DOCUMENTS:irs:Guia Fiscal Nómada Digital]`,
    EN: `💻 D8 VISA (DIGITAL NOMADS & REMOTE WORK):

1. ELIGIBILITY:
Remote employees or freelancers providing services to companies/clients based outside Portugal.

2. MODALITIES:
- Temporary Stay: Up to 1 year.
- Residency Visa: Leads to a 2-year renewable AIMA Residence Card.

3. FINANCIAL REQUIREMENT:
- Average monthly earnings over the last 3 months equal to or exceeding 4 times the Portuguese National Minimum Wage in force.
- Remote employment contract, employer declaration, or service contracts.
- Proof of tax residence and bank statements.

[view:SIMULATORS:recibos:Simulate Income] [view:DOCUMENTS:irs:Digital Nomad Tax Guide]`,
    ES: `💻 VISADO D8 (NÓMADAS DIGITALES Y TRABAJO REMOTO):

1. DESTINATARIOS:
Trabajadores por cuenta ajena en teletrabajo o autónomos con clientes fuera de Portugal.

2. MODALIDADES:
- Estancia Temporal: Hasta 1 año.
- Visado de Residencia: Para obtener Tarjeta de Residencia AIMA de 2 años.

3. REQUISITO DE INGRESOS:
- Ingresos medios de los últimos 3 meses iguales o superiores a 4 veces el Salario Mínimo Nacional vigente en Portugal.
- Contrato laboral remoto o de servicios, extractos bancarios y certificado de residencia fiscal.

[view:SIMULATORS:recibos:Simulador de Ingresos] [view:DOCUMENTS:irs:Guía Fiscal Nómada Digital]`,
    FR: `💻 VISA D8 (NOMADES DIGITAUX & TÉLÉTRAVAIL) :

1. BÉNÉFICIAIRES :
Télétravailleurs salariés ou indépendants pour des clients situés hors du Portugal.

2. CONDITIONS FINANCIÈRES :
- Revenus mensuels moyens des 3 derniers mois au moins égaux à 4 fois le Salaire Minimum National en vigueur au Portugal.
- Contrat de travail à distance ou contrats de prestations internationales.

[view:SIMULATORS:recibos:Simulateur Revenus] [view:DOCUMENTS:irs:Guide Fiscal Nomade Digital]`
  }
};

export const getMiraLocalResponse = (prompt: string, language: string = 'PT', historyLang?: string): string => {
  const p = prompt.toLowerCase().trim();
  const lang = resolveConversationLanguage(prompt, historyLang, language);

  // 🛡️ DISCLAIMER PRIORITÁRIO: Perguntas sobre aconselhamento jurídico, assessoria, cobrança/vender serviços
  const isLegalOrAdvisoryQuery = [
    'aconselhamento', 'juridico', 'jurídico', 'advogado', 'advogados', 'assessoria', 'pagar', 'pagamento',
    'vender', 'consulta', 'consultoria', 'legal advice', 'lawyer', 'advisory', 'asesoramiento',
    'asesoría', 'conseil juridique', 'cobram', 'preço', 'preco', 'custa', 'serviço pago', 'servicos pagos'
  ].some(k => hasWord(p, k));

  if (isLegalOrAdvisoryQuery) {
    if (lang === 'EN') {
      return "⚠️ DISCLAIMER & OFFICIAL LEGAL NOTICE:\nMIRA is a 100% FREE information and digital triage platform. WE DO NOT PROVIDE INDIVIDUAL LEGAL ADVICE NOR DO WE SELL PRIVATE IMMIGRATION ADVISORY SERVICES.\n\nWe do not replace professional lawyers or solicitadores. For individual legal advice or representation in court, consult a lawyer registered with the Portuguese Bar Association (oa.pt) or contact official free support centers (CNAIM / CLAIM).\n[view:LOCAL_SERVICES:View Official Free Support Centers]";
    } else if (lang === 'ES') {
      return "⚠️ AVISO LEGAL Y DISCLAIMER OFICIAL:\nMIRA es una plataforma 100% GRATUITA de información y triaje digital. NO OFRECEMOS ASESORAMIENTO JURÍDICO INDIVIDUAL NI VENDEMOS SERVICIOS DE ASESORÍA DE EXTRANJERÍA.\n\nNo reemplazamos a abogados ni solicitadores. Para asesoramiento legal personalizado, consulta a un abogado colegiado en la Ordem dos Advogados (oa.pt) o acude a los centros oficiales de apoyo gratuito (CNAIM / CLAIM).\n[view:LOCAL_SERVICES:Ver Centros Oficiales de Apoyo]";
    } else if (lang === 'FR') {
      return "⚠️ AVERTISSEMENT ET NOTICE JURIDIQUE OFFICIELLE :\nMIRA est une plateforme 100% GRATUITE d'information et de tri numérique. NOUS NE FOURNISSONS PAS DE CONSEIL JURIDIQUE INDIVIDUEL ET NOUS NE VENDONS PAS DE SERVICES D'ACCOMPAGNEMENT PRIVÉ.\n\nPour un conseil juridique personnalisé, consultez un avocat inscrit à l'Ordre des Avocats Portugais (oa.pt) ou rendez-vous dans les centres d'aide officiels (CNAIM / CLAIM).\n[view:LOCAL_SERVICES:Voir les Centres d'Aide Officiels]";
    }
    return "⚠️ AVISO LEGAL E DISCLAIMER OFICIAL DA PLATAFORMA:\n\n1. O MIRA NÃO PRESTA ACONSELHAMENTO JURÍDICO INDIVIDUALIZADO NEM VENDE SERVIÇOS DE ASSESSORIA DE IMIGRAÇÃO.\n\n2. O MIRA é uma plataforma 100% gratuita de cidadania, informação e triagem digital para orientar os cidadãos sobre os seus direitos em Portugal.\n\n3. Não somos um escritório de advogados nem cobramos por qualquer serviço de regularização. Para apoio jurídico individualizado ou representação formal, deves consultar um advogado inscrito na Ordem dos Advogados (oa.pt) ou recorrer aos gabinetes de apoio oficial gratuito do CNAIM / CLAIM.\n[view:LOCAL_SERVICES:Ver Mapa de Apoio Oficial e Serviços]";
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 🛠️ SUPORTE TÉCNICO & GUIA COMPLETO DOS MÓDULOS DA APP MIRA
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  const appSupportResp = matchMiraAppSupport(prompt, lang);
  if (appSupportResp) {
    return appSupportResp;
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 🏛️ DOMÍNIOS CANÓNICOS DE REGULARIZAÇÃO (PRIORIDADE MÁXIMA)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  for (const [_, domain] of Object.entries(CANONICAL_DOMAINS)) {
    for (const alias of domain.aliases) {
      if (hasWord(p, alias)) {
        return domain[lang] || domain['PT'];
      }
    }
  }

  const kb = lang === 'EN' ? MIRA_LOCAL_KB_EN :
             lang === 'ES' ? MIRA_LOCAL_KB_ES :
             lang === 'FR' ? MIRA_LOCAL_KB_FR : MIRA_LOCAL_KB;

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 🧭 HIERARQUIA DE INTENÇÕES (NÍVEL 1: FRASES ESPECÍFICAS)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  const specificPhrases = [
    'visto de procura de trabalho', 'visto procura de trabalho', 'procura de trabalho',
    'visado de búsqueda de trabajo', 'visado busqueda de trabajo', 'job seeker visa', 'visa recherche d\'emploi',
    'promessa de contrato de trabalho', 'promessa de contrato', 'promessa de trabalho', 'contrato de trabalho',
    'lei da nacionalidade', 'regulamento da nacionalidade', 'tempo de espera nacionalidade', 'nacionalidade 5 anos', 'tempo de manifestacao conta', 'nacionalidade promulgada',
    'reagrupamento familiar', 'estatuto de igualdade', 'direitos iguais', 'cartao de cidadao para estrangeiro',
    'cartao de cidadao', 'atestado de residencia', 'atestado de residência', 'comprovativo de morada',
    'junta de freguesia', 'termo de responsabilidade', 'via verde empresas', 'via verde', 'tech visa',
    'visto d1', 'visto d2', 'visto d3', 'visto d7', 'visto d8', 'visto cplp', 'visto de estudante',
    'salario liquido', 'salário líquido', 'recibos verdes', 'custo de vida', 'atestado multiuso', 'nav', 'audiencia previa', 'audiência prévia', 'abandono voluntario', 'abandono voluntário',
    'oe 2027', 'orçamento do estado 2027', 'salario minimo 2027', 'salário mínimo 2027', 'judeus sefarditas', 'sefardita', 'renovação de residência', 'prorrogação automática'
  ];

  for (const phrase of specificPhrases) {
    if (hasWord(p, phrase) && kb[phrase]) {
      return kb[phrase];
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 🧭 HIERARQUIA DE INTENÇÕES (NÍVEL 2: COMPOSTOS & CONTEXTO)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Caso A: Nacionalidade + Manifestação / Regulamento / Biometria / Tempo / 5 anos
  if ((hasWord(p, 'nacionalidade') || hasWord(p, 'cidadania') || hasWord(p, 'nacionalidad') || hasWord(p, 'nationality')) &&
      (hasWord(p, 'manifestação') || hasWord(p, 'manifestacao') || hasWord(p, 'aima') || hasWord(p, 'tempo') || hasWord(p, 'anos') || hasWord(p, 'espera') || hasWord(p, 'contar') || hasWord(p, 'conta') || hasWord(p, 'regulamento') || hasWord(p, 'promulgada') || hasWord(p, 'biometria') || hasWord(p, 'subsistencia') || hasWord(p, 'subsistência'))) {
    if (kb['lei da nacionalidade']) return kb['lei da nacionalidade'];
    if (kb['nacionalidade']) return kb['nacionalidade'];
    if (kb['cidadania']) return kb['cidadania'];
    if (kb['citizenship']) return kb['citizenship'];
    if (kb['ciudadanía']) return kb['ciudadanía'];
    if (kb['citoyenneté']) return kb['citoyenneté'];
  }

  // Caso B / C: Visto D1 / Promessa / IEFP
  if ((hasWord(p, 'd1') || hasWord(p, 'promessa') || hasWord(p, 'proposta') || hasWord(p, 'contrato') || hasWord(p, 'trabalho')) &&
      (hasWord(p, 'visto') || hasWord(p, 'consulado') || hasWord(p, 'iefp') || hasWord(p, 'carta') || hasWord(p, 'empresa'))) {
    if (hasWord(p, 'promessa') && kb['promessa de contrato']) return kb['promessa de contrato'];
    if (kb['visto d1']) return kb['visto d1'];
  }

  // Procura de trabalho / VFS
  if ((hasWord(p, 'procura') || hasWord(p, 'busqueda') || hasWord(p, 'seeker')) &&
      (hasWord(p, 'trabalho') || hasWord(p, 'trabajo') || hasWord(p, 'visto') || hasWord(p, 'vfs') || hasWord(p, 'salários') || hasWord(p, 'salarios') || hasWord(p, 'iefp'))) {
    if (kb['visto de procura de trabalho']) return kb['visto de procura de trabalho'];
    if (kb['procura de trabalho']) return kb['procura de trabalho'];
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 🧭 HIERARQUIA DE INTENÇÕES (NÍVEL 3: TERMOS INDIVIDUAIS COM \b)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  const singleTokens = Object.keys(kb)
    .filter(k => k !== 'default')
    .sort((a, b) => b.length - a.length);

  for (const token of singleTokens) {
    if (hasWord(p, token)) {
      return kb[token];
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 🛡️ NÍVEL 4: RESPOSTA SEGURA DE CLARIFICAÇÃO (NÃO INVENTA)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  if (lang === 'EN') {
    return "I could not confidently identify the specific topic of your question. Could you please clarify if you are asking about Visas (D1, Job Seeker, D7, CPLP), AIMA Residence Permits, NIF/NISS, or Portuguese Nationality?\n[view:HOME:Explore MIRA Modules]";
  } else if (lang === 'ES') {
    return "No pude identificar con seguridad el tema específico de tu consulta. ¿Podrías aclarar si te refieres a Visados (D1, Búsqueda de Trabajo, D7, CPLP), Residencia en AIMA, NIF/NISS o Nacionalidad Portuguesa?\n[view:HOME:Explorar Módulos MIRA]";
  } else if (lang === 'FR') {
    return "Je n'ai pas pu identifier avec certitude le sujet précis de votre question. Pourriez-vous préciser s'il s'agit de Visas (D1, Recherche d'emploi, D7, CPLP), Titre de Séjour AIMA, NIF/NISS ou Nationalité Portugaise ?\n[view:HOME:Explorer les Modules MIRA]";
  }

  return "Não consegui identificar com segurança o tema específico da tua pergunta. Podes esclarecer se estás a perguntar sobre Vistos (D1, Procura de Trabalho, D7, CPLP), Título de Residência AIMA, NIF/NISS ou Nacionalidade Portuguesa?\n[view:HOME:Explorar Módulos do MIRA]";
};

const getGreetingResponse = (prompt: string, language: string = 'PT'): string | null => {
  const p = prompt.toLowerCase();
  const lang = resolveConversationLanguage(prompt, undefined, language);
  const kb = lang === 'EN' ? MIRA_LOCAL_KB_EN :
             lang === 'ES' ? MIRA_LOCAL_KB_ES :
             lang === 'FR' ? MIRA_LOCAL_KB_FR : MIRA_LOCAL_KB;
  
  if (hasWord(p, 'olá') || hasWord(p, 'ola') || hasWord(p, 'oi') || hasWord(p, 'bom dia') || hasWord(p, 'boa tarde') || hasWord(p, 'boa noite')) {
    return kb['olá'] || kb['hello'] || kb['bonjour'] || kb['hola'] || null;
  }
  if (hasWord(p, 'hello') || hasWord(p, 'hi') || hasWord(p, 'good morning') || hasWord(p, 'good evening')) {
    return MIRA_LOCAL_KB_EN['hello'] || MIRA_LOCAL_KB_EN['hi'] || null;
  }
  if (hasWord(p, 'hola') || hasWord(p, 'buenos dias') || hasWord(p, 'buenas tardes')) {
    return MIRA_LOCAL_KB_ES['hola'] || null;
  }
  if (hasWord(p, 'bonjour') || hasWord(p, 'salut') || hasWord(p, 'bonsoir')) {
    return MIRA_LOCAL_KB_FR['bonjour'] || MIRA_LOCAL_KB_FR['salut'] || null;
  }
  return null;
};

export interface SafeProfileContext {
  language?: string;
  firstName?: string;
  district?: string;
  nationalityGroup?: string;
  completedStations?: string[];
  activeGoal?: string;
}

export const generateAssistantResponseV45 = async (
  prompt: string, 
  history: any[] = [], 
  language: string = 'PT', 
  action: string = 'chat',
  profileContext?: SafeProfileContext
) => {
  try {
    if (!prompt || !prompt.trim()) return { text: "", source: 'local_fallback' as const, success: true };

    const p = prompt.trim();
    const pLower = p.toLowerCase();
    const resolvedLang = resolveConversationLanguage(p, undefined, language);

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🟢 SHORTCIRCUIT: SAUDAÇÕES → SEM GEMINI (E20)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    if (action === 'chat') {
      const isGreeting = GREETING_PATTERNS.some(g =>
        pLower === g || pLower.startsWith(g + ' ') || pLower.startsWith(g + '!')
      );
      if (isGreeting) {
        const localResp = getGreetingResponse(p, resolvedLang);
        if (localResp) {
          console.log('⚡ [MIRA CHAT] source=local_fallback (greeting shortcircuit)');
          return { 
            text: localResp, 
            source: 'local_fallback' as const,
            provider: 'none' as const,
            model: 'none',
            success: true, 
            version: 'SHORTCIRCUIT_GREETING', 
            hydration: 0, 
            perf: '0ms' 
          };
        }
      }
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🧠 PIPE-3: SABER IA (ai_knowledge) → kbContext selectivo
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const verifiedKb = action === 'chat' ? await getVerifiedKbKnowledge(p, resolvedLang) : null;

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🔵 SESSION CACHE: reutilizar se válido
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    if (action === 'chat') {
      const ctxHash = buildContextHash(
        profileContext?.completedStations || [],
        profileContext?.district || '',
        resolvedLang
      );
      const cached = cacheGet(p, ctxHash, _currentKbVersion);
      if (cached) {
        console.log(`⚡ [MIRA CACHE] Cache hit (${cached.intentType})`);
        return { 
          text: cached.response, 
          source: 'local_fallback' as const,
          provider: 'none' as const,
          model: 'none',
          success: true, 
          version: 'SESSION_CACHE_HIT', 
          hydration: 0, 
          perf: '0ms' 
        };
      }
    }

    /**
     * Compacta o histórico para máx. 8 turnos selectivos:
     * - Sempre inclui os últimos 4 turnos
     * - Dos restantes, inclui apenas turnos com factos-chave não redundantes
     */
    const compactHistory = (history: any[]): any[] => {
      if (!history || history.length <= 8) return history;

      const recent = history.slice(-4);
      const older = history.slice(0, -4);

      const factKeywords = [
        'enfermeira', 'enfermeiro', 'médico', 'médica', 'engenheiro', 'professor',
        'filho', 'filhos', 'filha', 'família', 'cônjuge', 'marido', 'esposa',
        'brasileiro', 'brasileira', 'ucraniano', 'ucraniana', 'cabo-verdiano',
        'lisboa', 'porto', 'braga', 'coimbra', 'faro', 'aveiro',
        'nif', 'niss', 'sns', 'aima', 'visto', 'autorização', 'residência',
        'nurse', 'doctor', 'engineer', 'family', 'children',
      ];

      const recentContent = recent.map(h => (h.content || '')).join(' ').toLowerCase();

      const relevantOlder = older.filter(h => {
        const content = (h.content || '').toLowerCase();
        const hasKeyFact = factKeywords.some(kw => content.includes(kw));
        if (!hasKeyFact) return false;
        const mainWord = factKeywords.find(kw => content.includes(kw)) || '';
        return mainWord && !recentContent.includes(mainWord);
      }).slice(-4);

      return [...relevantOlder, ...recent];
    };

    const safeBtoa = (str: string) => {
      try {
        return btoa(unescape(encodeURIComponent(str)));
      } catch (e) {
        return encodeURIComponent(str).substring(0, 100).replace(/%/g, '_');
      }
    };

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🗜️ HISTÓRICO COMPACTO (máx. 8 turnos selectivos)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const rawHistory = (history || [])
      .filter(h => (h.content || h.text || h.message))
      .map(h => ({
        role: (h.role === 'assistant' || h.role === 'model') ? 'model' : 'user',
        content: (h.content || h.text || h.message || '').trim()
      }));

    const sanitizedHistory = compactHistory(rawHistory);
    console.log(`🧠 [MIRA AGENT] Histórico compacto: ${sanitizedHistory.length}/${rawHistory.length} turnos. SABER IA: ${verifiedKb ? verifiedKb.length + ' chars' : 'sem resultado'}`);

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🛡️ ORÇAMENTO DE SEGURANÇA (INTERNAL FREE-TIER SAFETY LIMIT)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    if (action === 'chat' && aiQuotaService.isSafetyBudgetExceeded()) {
      console.warn('⚠️ [MIRA CHAT] INTERNAL_FREE_TIER_SAFETY_LIMIT excedido preventivamente! Bloqueando chamada ao Gemini.');
      aiQuotaService.recordCall({
        timestamp: new Date().toISOString(),
        source: 'local_fallback',
        provider: 'none',
        model: 'none',
        status: 429,
        fallbackReason: 'INTERNAL_FREE_TIER_SAFETY_LIMIT'
      });
      const localResult = getMiraLocalResponse(p, resolvedLang);
      return {
        text: localResult,
        source: 'local_fallback' as const,
        provider: 'none' as const,
        model: 'none',
        reason: 'INTERNAL_FREE_TIER_SAFETY_LIMIT',
        success: true,
        version: 'LOCAL_FALLBACK_SAFETY_BUDGET',
        hydration: 0,
        perf: '0ms'
      };
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 🤖 GEMINI PRIMARY_LLM — Tentativa prioritária
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const apiUrl = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');
    const t0 = Date.now();
    const response = await fetch(`${apiUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        prompt: p, 
        history: sanitizedHistory,
        action, 
        language: resolvedLang,
        kbContext: verifiedKb || undefined,
        profileContext: profileContext || undefined
      })
    });

    let chatSource: 'gemini' | 'local_fallback' = 'gemini';
    let chatProvider: 'google' | 'none' = 'google';
    let textResult = '';
    let responseModel = 'gemini-3.6-flash';
    let fallbackReason = '';

    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      if (data && data.success && data.text && !data.fallbackRequired) {
        chatSource = 'gemini';
        chatProvider = 'google';
        textResult = data.text;
        responseModel = data.model || 'gemini-3.6-flash';
        console.log(`⚡ [MIRA CHAT] source=gemini provider=google model=${responseModel}`);
        aiQuotaService.recordCall({
          timestamp: new Date().toISOString(),
          source: 'gemini',
          provider: 'google',
          model: responseModel,
          status: 200,
          latencyMs: Date.now() - t0,
          promptTokens: data.usageMetadata?.promptTokenCount,
          candidatesTokens: data.usageMetadata?.candidatesTokenCount,
          thoughtsTokens: data.usageMetadata?.thoughtsTokenCount,
          totalTokens: data.usageMetadata?.totalTokenCount,
          finishReason: data.finishReason
        });
      } else {
        chatSource = 'local_fallback';
        chatProvider = 'none';
        responseModel = 'none';
        fallbackReason = data?.reason || data?.errorType || data?.error || 'unspecified_fallback_flag';
        console.warn(`⚠️ [MIRA CHAT] source=local_fallback provider=none model=none (Reason: ${fallbackReason})`);
        aiQuotaService.recordCall({
          timestamp: new Date().toISOString(),
          source: 'local_fallback',
          provider: 'none',
          model: 'none',
          status: response.status || 500,
          latencyMs: Date.now() - t0,
          fallbackReason
        });
        textResult = getMiraLocalResponse(p, resolvedLang);
      }
    } else if (action === 'translate') {
      console.warn(`⚠️ [MIRA TRANSLATE] HTTP ${response.status} na tradução`);
      return {
        text: '',
        source: 'local_fallback',
        provider: 'none' as const,
        model: 'none',
        success: false,
        version: 'TRANSLATE_FAILED',
        hydration: 0,
        perf: '0ms'
      };
    } else {
      chatSource = 'local_fallback';
      chatProvider = 'none';
      responseModel = 'none';
      fallbackReason = `HTTP_${response.status}`;
      console.warn(`⚠️ [MIRA CHAT] source=local_fallback provider=none model=none (HTTP ${response.status})`);
      textResult = getMiraLocalResponse(p, resolvedLang);
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 💾 Guardar na session cache
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    if (action === 'chat' && textResult) {
      const intentType = detectIntentType(p);
      const ctxHash = buildContextHash(
        profileContext?.completedStations || [],
        profileContext?.district || '',
        resolvedLang
      );
      const coveredTopics = p.toLowerCase().split(/\s+/).filter(w => w.length > 3).slice(0, 5);
      const sourceTopics = verifiedKb ? [verifiedKb.substring(0, 30)] : [];

      cacheSet(p, textResult, ctxHash, _currentKbVersion, intentType, coveredTopics, sourceTopics);
    }

    return { 
      text: textResult, 
      source: chatSource,
      provider: chatProvider,
      model: responseModel,
      reason: fallbackReason || undefined,
      success: true, 
      version: chatSource === 'gemini' ? responseModel : 'LOCAL_FALLBACK', 
      hydration: 0, 
      perf: '0ms' 
    };

  } catch (err: any) {
    console.error('🚨 [MIRA CHAT] Service exception:', err.message);

    if (action === 'translate') {
      return { 
        text: '', 
        source: 'local_fallback' as const,
        success: false, 
        version: 'TRANSLATE_ERROR', 
        hydration: 1, 
        perf: '0ms' 
      };
    }

    const resolvedLang = resolveConversationLanguage(prompt, undefined, language);
    const localAnswer = getMiraLocalResponse(prompt, resolvedLang);
    console.log('🧠 [MIRA CHAT] source=local_fallback (exception fallback)');
    return { 
      text: localAnswer, 
      source: 'local_fallback' as const,
      success: true, 
      version: 'LOCAL_FALLBACK', 
      hydration: 1, 
      perf: '0ms' 
    };
  }
};

const safeBtoa = (str: string) => {
  try {
    return btoa(unescape(encodeURIComponent(str)));
  } catch (e) {
    return encodeURIComponent(str).substring(0, 100).replace(/%/g, '_');
  }
};

/**
 * TRADUTOR SOBERANO MIRA (CACHE GLOBAL PERSISTENTE + GEMINI + FALLBACK GTX)
 */
export const autoTranslateText = async (text: string, targetLang: string) => {
  if (!text || !text.trim()) return text;
  
  const normLang = (targetLang || 'PT').toUpperCase().split('-')[0];
  if (normLang === 'PT') return text;

  const trimmedText = text.trim();
  const cacheKey = `mira_trans_${safeBtoa(trimmedText.substring(0, 100))}_${normLang}`;
  
  // Helper de validação anti-corrupção
  const isValidTranslation = (candidate: string): boolean => {
    if (!candidate || !candidate.trim() || candidate.trim() === trimmedText) return false;
    const lower = candidate.toLowerCase();
    return !lower.includes("could not") && 
           !lower.includes("consegui identificar") && 
           !lower.includes("pude identificar") && 
           !lower.includes("pas pu identifier") &&
           !lower.includes("gemini api error") &&
           !lower.includes("quota_exceeded") &&
           !lower.includes("estamos a trabalhar") &&
           !lower.includes("explore mira") &&
           !lower.includes("explorar módulos") &&
           !lower.includes("aviso legal") &&
           !lower.includes("disclaimer");
  };

  // 1. Verificar cache em memória na sessão (sessionStorage)
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached && isValidTranslation(cached)) {
      return cached;
    }
  } catch (_) {}

  // 2. Verificar CACHE GLOBAL no Supabase (SELECT público direto via RLS)
  try {
    const { data: dbRow } = await supabase
      .from('translation_cache')
      .select('translated_text')
      .eq('original_text', trimmedText)
      .eq('target_language', normLang)
      .maybeSingle();

    if (dbRow && dbRow.translated_text && isValidTranslation(dbRow.translated_text)) {
      const result = dbRow.translated_text.trim();
      try {
        sessionStorage.setItem(cacheKey, result);
      } catch (_) {}
      return result;
    }
  } catch (_) {
    // Falha silenciosa de rede no Supabase, continua para o Gateway
  }

  // 3. Solicitar tradução ao Gateway Backend (/api/chat) que traduz e persiste no Supabase
  try {
    const apiUrl = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');
    const res = await fetch(`${apiUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'translate',
        prompt: trimmedText,
        language: normLang
      })
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data && data.text && isValidTranslation(data.text)) {
        const result = data.text.trim();
        try {
          sessionStorage.setItem(cacheKey, result);
        } catch (_) {}
        return result;
      }
    }
  } catch (e) {
    console.warn('🔄 [MIRA] Gateway indisponível para tradução, a tentar fallback client-side...');
  }

  // 4. Fallback Client-side de Último Recurso: Google GTX Public Translation Endpoint
  try {
    const langCode = normLang.toLowerCase() === 'br' ? 'pt' : normLang.toLowerCase();
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${langCode}&dt=t&q=${encodeURIComponent(trimmedText)}`;
    const response = await fetch(url);
    if (response.ok) {
      const data = await response.json();
      if (data && data[0] && Array.isArray(data[0])) {
        const translatedSegments = data[0].map((segment: any) => segment[0]).filter(Boolean).join('');
        if (isValidTranslation(translatedSegments)) {
          const result = translatedSegments.trim();
          try {
            sessionStorage.setItem(cacheKey, result);
          } catch (_) {}
          return result;
        }
      }
    }
  } catch (err) {
    console.error('🚨 [MIRA] Todos os métodos de tradução falharam:', err);
  }

  // 5. Preservar texto original em caso de falha de todos os motores
  return text;
};

// Interface Legada para Compatibilidade (Se necessário em outros componentes)
export const generateAssistantResponse = generateAssistantResponseV45;

export const generateSpeech = async (text: string, language: string) => { return null; };
