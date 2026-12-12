-- ============================================================================
-- MIGRATION: Inserção idempotente das 28 instituições/projetos de integração
-- Tabela: public.services (espellhando src/utils/massiveServicesDatabase.ts)
-- ============================================================================
BEGIN;

INSERT INTO public.services (id, name, description, category, address, website, phone, lat, lng, created_at)
SELECT
    v.id::uuid,
    v.name,
    v.description,
    v.category,
    v.address,
    v.website,
    v.phone,
    v.lat,
    v.lng,
    now()
FROM (VALUES
    (
        '00000028-b10c-4a01-8002-000000000001',
        'WeCare — Centro de Acolhimento São Pedro (CASP)',
        'Projeto WeCare (Centro de Acolhimento de São Pedro da Cadeira / CASP, Iniciativa Gulbenkian Integração com CM Torres Vedras e ULS Oeste): unidade móvel nas freguesias de Torres Vedras com enfermagem, rastreios, inscrição no SNS, apoio jurídico e acompanhamento psicossocial a migrantes.',
        'Saúde & SNS',
        'Rua Prof.ª Laura Albuquerque, n.º 8, 2560-218 São Pedro da Cadeira, Torres Vedras',
        'https://larspedro.pt/',
        '+351 261 850 250',
        39.0694::double precision,
        -9.3722::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000002',
        'LIMA Alentejo — Santa Casa da Misericórdia de Beja',
        'LIMA Alentejo – Laboratório de Integração e Mobilidade Agrícola (Santa Casa da Misericórdia de Beja, Iniciativa Gulbenkian Integração): plataforma digital, Escola de Campo, capacitação técnica/linguística e mediação laboral justa entre trabalhadores migrantes e explorações agrícolas em Beja.',
        'Trabalho & Carreira',
        'Rua D. Manuel I, 19, 7800-306 Beja',
        'https://limalentejo.pt',
        '+351 284 324 133',
        38.0130::double precision,
        -7.8715::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000003',
        'Caminhos para Inclusão Social — Start.Social',
        'Projeto Caminhos para Inclusão Social (Start.Social – Cooperativa Sócio-Educativa, Iniciativa Gulbenkian Integração): unidade móvel itinerante no concelho de Loures para apoio na regularização documental, acesso a emprego, saúde e competências linguísticas.',
        'Direitos & Apoio Social',
        'Rua Carolina Michaelis de Vasconcelos, Lt. 11, 4.º Esq., 2670-526 Loures (Atendimento: Rua Cidade Rio de Janeiro, 25/25A, Sto. António dos Cavaleiros)',
        'https://www.startsocial.org.pt',
        '+351 210 513 075',
        38.8309::double precision,
        -9.1685::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000004',
        'IntegraCare — Mutualista Covilhanense',
        'Projeto IntegraCare – Cuidar para Integrar (Associação de Socorros Mútuos Mutualista Covilhanense, Iniciativa Gulbenkian Integração): cuidados de saúde e apoio social de proximidade a migrantes e refugiados no concelho da Covilhã.',
        'Saúde & SNS',
        'Rua Capitão João de Almeida, n.º 9, 6200-365 Covilhã',
        'https://mutualistadacovilha.pt/',
        '+351 275 310 870',
        40.2860::double precision,
        -7.5040::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000005',
        'Jobs Airport – Welcome Terminal — Lifeshaker',
        'Projeto Jobs Airport – Welcome Terminal (Lifeshaker - Associação): plataforma e atendimento em Almada focados na integração laboral, capacitação profissional e empreendedorismo de cidadãos migrantes.',
        'Trabalho & Carreira',
        'Rua Raposo de Cima, Lote 12, Loja 3, 2825-099 Caparica, Almada',
        'https://jobsairport.platiform.app',
        '+351 912 334 418',
        38.6667::double precision,
        -9.2000::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000006',
        'Casa do Mundo – Porto Intercultural — ESPAÇO T',
        'Projeto Casa do Mundo – Porto Intercultural (ESPAÇO T – Associação para o Apoio à Integração Social e Comunitária): espaço de acolhimento no Porto junto ao Palácio de Cristal dedicado à inclusão social, cultural e comunitária de migrantes.',
        'Direitos & Apoio Social',
        'Rua de Vilar, n.º 54 A, 4050-625 Porto',
        'https://espacot.pt',
        '+351 226 081 919',
        41.1460::double precision,
        -8.6200::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000007',
        'PONTO DE ENCONTRO — Associação Monte Alegre',
        'Projeto PONTO DE ENCONTRO (Associação Monte Alegre, Iniciativa Gulbenkian Integração): acolhimento, orientação para emprego e apoio psicossocial direcionado a jovens imigrantes (18–35 anos) no concelho de Odemira.',
        'Direitos & Apoio Social',
        'Parreiras, Caixa Postal 8012, Vale de Santiago, 7630-698 Odemira',
        'https://montealegre.co',
        NULL::text,
        37.5971::double precision,
        -8.6404::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000008',
        'Integrantes — Associação Terras do Regadio (ADTR)',
        'Projeto Integrantes (ADTR – Associação de Desenvolvimento das Terras do Regadio, Iniciativa Gulbenkian Integração): resposta itinerante nos territórios agrícolas de Ferreira do Alentejo com mediação intercultural, apoio jurídico, formação e acesso a direitos.',
        'Direitos & Apoio Social',
        'Parque Industrial, Lote 3, 7900-193 Ferreira do Alentejo',
        'https://adtr.pt',
        '+351 284 739 621',
        38.0589::double precision,
        -8.1156::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000009',
        'BÚSSOLA Algarve — AOPP (Faro / Loulé / Albufeira)',
        'Projeto BÚSSOLA – Apoio à Integração de Imigrantes na Região do Algarve (AOPP – Associação Oficina de Planeamento e Participação, Iniciativa Gulbenkian Integração): plataforma informativa e atendimento itinerante nos municípios de Faro, Loulé e Albufeira.',
        'Direitos & Apoio Social',
        'Faro, Loulé e Albufeira (Atendimento Itinerante Algarve) — Sede AOPP: Urbanização Sporting Clube Olhanense, Rua da Feira, Lote 9, 1.º Dto., 8700-395 Olhão',
        'https://bussola-algarve.pt',
        '+351 962 430 319',
        37.0194::double precision,
        -7.9322::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000010',
        'Aldeia-Transição — Inteligência Local',
        'Projeto Aldeia-Transição | Modelo de Integração, Trabalho e Fixação em Territórios de Baixa Densidade (Inteligência Local – Associação para a Regeneração, Desenvolvimento e Governança das Economias Locais, Iniciativa Gulbenkian Integração): integração laboral e fixação de migrantes em Alfândega da Fé.',
        'Trabalho & Carreira',
        'Rua das Golfeiras, n.º 1, Vilares da Vilariça, 5350-432 Alfândega da Fé',
        'https://www.ilocal.pt',
        NULL::text,
        41.3444::double precision,
        -6.9603::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000011',
        'HinMigração — ADEIGE (Lisboa / Amadora)',
        'Projeto HinMigração – Rede de Informação Multilingue para a Integração das Comunidades do Hindustão em Portugal (ADEIGE – Associação para o Desenvolvimento do Empreendedorismo Intergeracional): informação multilingue, mediação cultural e apoio à empregabilidade em Lisboa e Amadora.',
        'Direitos & Apoio Social',
        'Avenida das Túlipas, 40 C, Miraflores, 1495-159 Algés (Atuação: Lisboa e Amadora)',
        'https://www.adeige.org',
        '+351 967 772 182',
        38.7140::double precision,
        -9.2351::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000012',
        'Comunidade MEERU 2.0 — Meeru | Abrir Caminho',
        'Projeto Comunidade MEERU 2.0 – Laboratório de Integração Relacional no Porto (Associação para o Desenvolvimento Meeru | Abrir Caminho, Iniciativa Gulbenkian Integração): proximidade relacional, mentoria intercultural e acolhimento comunitário no Porto.',
        'Direitos & Apoio Social',
        'Praça Francisco Sá Carneiro, n.º 271, Galerias 1.º Esq., 4200-314 Porto',
        'https://www.meeru.org',
        '+351 916 071 863',
        41.1607::double precision,
        -8.5924::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000013',
        'Porto de Encontro — Cáritas Portuguesa / Porto',
        'Projeto Porto de Encontro (Cáritas Portuguesa em articulação com a Cáritas Diocesana do Porto, Iniciativa Gulbenkian Integração): intervenção itinerante pelas freguesias do Porto para acolhimento, empregabilidade, apoio psicossocial e acesso a informação.',
        'Direitos & Apoio Social',
        'Rua Latino Coelho, n.º 314, Bonfim, 4000-314 Porto',
        'https://porto.caritas.pt',
        '+351 225 024 467',
        41.1503::double precision,
        -8.5992::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000014',
        'Sintra Integra Mais (SIM) — Olho Vivo',
        'Projeto Sintra Integra Mais (SIM) – Olho Vivo (Associação para a Defesa do Património, Ambiente e Direitos Humanos): CLAIM e apoio jurídico, mediação intercultural e defesa de direitos humanos para migrantes em Sintra.',
        'Direitos & Apoio Social',
        'Rua Joaquim Eleutério Gaspar Gomes, n.º 39, 2745-134 Queluz, Sintra',
        'https://www.olho-vivo.org',
        '+351 214 353 810',
        38.7566::double precision,
        -9.2545::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000015',
        'WorkTalk+ — JRS Portugal',
        'Projeto WorkTalk+: Conectar, Capacitar e Integrar Migrantes no mercado laboral (JRS – Serviço Jesuíta aos Refugiados – Associação Humanitária): linha de apoio remoto, direitos laborais, capacitação profissional e inserção no emprego em Lisboa.',
        'Trabalho & Carreira',
        'Rua Rogério de Moura, Lote 59, Alto do Lumiar, 1750-342 Lisboa',
        'https://jrsportugal.pt',
        '+351 217 552 790',
        38.7845::double precision,
        -9.1520::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000016',
        'Almada Acolhe-te! — In_Actu_Vitae',
        'Projeto Almada Acolhe-te! (In_Actu_Vitae – Associação para a Cooperação Intergeracional, Iniciativa Gulbenkian Integração / CLAIM Charneca de Caparica e Sobreda): acolhimento local, mediação documental, orientação social e integração intercultural em Almada.',
        'Direitos & Apoio Social',
        'Rua Marco Cabaço, n.º 17, 2820-203 Charneca de Caparica, Almada',
        'https://associacaoinactuvitae.com',
        '+351 964 252 171',
        38.6286::double precision,
        -9.1974::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000017',
        'Integrar+ — Mundo Feliz',
        'Projeto Integrar+ (Mundo Feliz – Associação de Imigrantes, Iniciativa Gulbenkian Integração): apoio jurídico, orientação para emprego, aprendizagem da língua portuguesa e gabinete psicossocial para migrantes em Oeiras e concelhos vizinhos.',
        'Direitos & Apoio Social',
        'Rua Parque Anjos, 6A, 1495-047 Algés, Oeiras',
        'https://www.mundofeliz.pt',
        '+351 214 103 917',
        38.7025::double precision,
        -9.2294::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000018',
        'NO WALLS – Balcão sem paredes — AMBH',
        'Projeto NO WALLS – Balcão sem paredes (AMBH – Associação de Moradores Bairro Horizonte, Iniciativa Gulbenkian Integração): atendimento comunitário aberto na Penha de França em Lisboa para orientação documental, mediação local e apoio social a migrantes.',
        'Direitos & Apoio Social',
        'Rua António Luís Inácio, n.º 20 (Bairro Horizonte, Bloco 1, 2 C/V), Penha de França, 1900-397 Lisboa',
        '',
        '+351 926 659 427',
        38.7262::double precision,
        -9.1269::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000019',
        'Ciberescola Integra+ — Aprendo Português',
        'Projeto Ciberescola Integra+ (Associação Aprendo Português / Ciberescola da Língua Portuguesa, Iniciativa Gulbenkian Integração): aulas de Português Língua Não Materna, capacitação digital, mediação cultural e sessões jurídicas em parceria com escolas de Almada.',
        'Educação & Formação',
        'Polo Almada: Agrupamento de Escolas António Gedeão (Alameda Guerra Junqueiro, 11, 2814-503 Laranjeiro, Almada) | Sede: Praceta Antero de Quental, 5 R/C Dto., Damaia, Amadora',
        'https://www.ciberescola.com',
        NULL::text,
        38.6565::double precision,
        -9.1542::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000020',
        'Start in Leiria — InPulsar',
        'Projeto Start in Leiria (InPulsar – Associação para o Desenvolvimento Comunitário): acolhimento, orientação cívica, integração social e apoio de proximidade a pessoas migrantes no concelho de Leiria.',
        'Direitos & Apoio Social',
        'Rua Dr. José Gonçalves, Lote 55, Loja 3, Piso -1, 2410-121 Leiria',
        'https://www.inpulsar.pt',
        '+351 244 023 633',
        39.7443::double precision,
        -8.8073::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000021',
        'Common Roots – Comunidade — Upfarming',
        'Projeto Common Roots – Comunidade (Upfarming – Associação, Iniciativa Gulbenkian Integração): hub intercultural em Arroios (Lisboa) para integração socioeconómica de migrantes através da agricultura urbana sustentável, culinária e rotas culturais.',
        'Trabalho & Carreira',
        'Mercado de Arroios, Rua Ângela Pinto, 40D, 1900-069 Lisboa (Sede Upfarming: Travessa São Vicente, 15, 1.º Dto., Lisboa)',
        'https://upfarming.org',
        NULL::text,
        38.7322::double precision,
        -9.1365::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000022',
        'RUMO — RILPA (Lisbon Project)',
        'Projeto RUMO – Reconhecimento, Upskilling, Mentoria e Oportunidades (RILPA – Riverside Lisbon Project Association): capacitação profissional, reconhecimento de competências, mentoria e acesso ao emprego em Lisboa.',
        'Trabalho & Carreira',
        'Rua Carvalho Araújo, 66-B, 1900-140 Lisboa',
        'https://www.lisbonproject.org',
        '+351 961 740 421',
        38.7365::double precision,
        -9.1305::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000023',
        'MK 2.0 Fora de Portas — Centro Social Cristo Rei',
        'Projeto MK 2.0 Fora de Portas (Centro Social e Paroquial do Cristo Rei, Iniciativa Gulbenkian Integração): intervenção social e inclusão digital comunitária junto de famílias e população migrante no Monte da Caparica, Almada.',
        'Direitos & Apoio Social',
        'Rua da Bela Vista, n.º 22, 2825-004 Caparica, Almada',
        'https://2015cspcr.wixsite.com/centrocristorei',
        '+351 212 421 325',
        38.6667::double precision,
        -9.2000::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000024',
        'Open Doors Braga: step in! — TESE',
        'Projeto Open Doors Braga: step in! (TESE – Associação para o Desenvolvimento em parceria com a AEB e Iniciativa Gulbenkian Integração): promoção da empregabilidade e integração laboral de migrantes no município de Braga.',
        'Trabalho & Carreira',
        'Braga — Parceria AEB: Rua D. Diogo de Sousa, 91, 4700-422 Braga (Sede TESE: Av. do Brasil, 155 A, 1700-067 Lisboa)',
        'https://www.tese.org.pt',
        '+351 918 786 450',
        41.5518::double precision,
        -8.4229::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000025',
        'I-Nascer — AFIMMC',
        'Projeto I-NASCER – Integrar para Nascer (AFIMMC – Associação para a Formação e Investigação na Medicina da Mulher e da Criança, Iniciativa Gulbenkian Integração): mediação intercultural na saúde materna, materiais multilingues, telemedicina obstétrica e orientação jurídica em Lisboa.',
        'Saúde & SNS',
        'Alameda Quinta de Santo António, 1, Núcleo 1, 2.º Dto., Lumiar, 1600-675 Lisboa (Articulação MAC / ULS São José)',
        'https://afimmc.pt',
        '+351 215 903 921',
        38.7686::double precision,
        -9.1625::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000026',
        'Mezze Escola+ Porto — PAP (Pão a Pão)',
        'Projeto Mezze Escola+ Porto (PAP – Associação Pão a Pão em parceria com a Escola de Hotelaria e Turismo do Porto, Iniciativa Gulbenkian Integração): formação certificada em restauração, gestão e empreendedorismo para migrantes e refugiados no Porto.',
        'Educação & Formação',
        'Escola de Hotelaria e Turismo do Porto, Rua da Firmeza, 71, 4000-228 Porto',
        'https://www.paoapao.pt',
        '+351 939 806 699',
        41.1503::double precision,
        -8.5992::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000027',
        'Projeto Village (Habitação) — CEPAC',
        'Projeto Village – Resposta Integrada de Habitação (CEPAC – Centro Padre Alves Correia com Cáritas Diocesana de Lisboa, Iniciativa Gulbenkian Integração): rede comunitária de habitação acessível aliada a acompanhamento psicossocial, jurídico e mediação em Lisboa.',
        'Habitação & Casa',
        'Rua de Santo Amaro, n.º 43, Estrela, 1200-801 Lisboa',
        'https://www.cepac.pt',
        '+351 213 973 030',
        38.7115::double precision,
        -9.1603::double precision
    ),
    (
        '00000028-b10c-4a01-8002-000000000028',
        'Ponte do Talento — Crescer na Maior',
        'Projeto Ponte do Talento: Da migração ao mercado de trabalho (Crescer na Maior – Associação de Intervenção Comunitária com APPDI, Iniciativa Gulbenkian Integração): qualificação, orientação profissional e ligação direta ao emprego em Lisboa.',
        'Trabalho & Carreira',
        'Bairro Quinta do Cabrinha, Lote 3, Loja E/F, Alcântara, 1300-906 Lisboa',
        'https://www.crescer.org',
        '+351 213 620 192',
        38.7064::double precision,
        -9.1742::double precision
    )
) AS v(id, name, description, category, address, website, phone, lat, lng)
WHERE NOT EXISTS (
    SELECT 1 FROM public.services s
    WHERE s.id = v.id::uuid OR lower(s.name) = lower(v.name)
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
