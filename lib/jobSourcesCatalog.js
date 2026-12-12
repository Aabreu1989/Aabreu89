/**
 * MIRA — Catálogo Operacional Unificado das 117 Fontes Oficiais de Emprego
 * Mapeia 1:1 todas as 117 entradas protegidas (src-1 a src-117) de src/utils/jobSourcesDatabase.ts,
 * especificando o método de coleta verificado (rss, json, html, blocked, js_spa, unavailable).
 */

export const ALL_CATALOGED_JOB_SOURCES = [
  // ─── 🏛️ PORTAIS GOVERNAMENTAIS & OFICIAIS DE ESTADO (src-1 .. src-10) ─────────
  { id: 'src-1',  name: 'IEFP',                             type: 'html',        url: 'https://iefponline.iefp.pt/IEFP/pesquisas/search.do?cat=oe', mode: 'active' },
  { id: 'src-2',  name: 'BEP - Bolsa de Emprego Público',   type: 'rss',         url: 'https://www.bep.gov.pt/pages/rss/rssOfertas.aspx', mode: 'active' },
  { id: 'src-3',  name: 'Turismo de Portugal',              type: 'unavailable', url: 'https://emprego.turismodeportugal.pt', mode: 'dead_domain' },
  { id: 'src-4',  name: 'Base.gov (Contratos Públicos)',    type: 'unavailable', url: 'http://www.base.gov.pt', mode: 'not_job_board' },
  { id: 'src-5',  name: 'EURES Portugal',                   type: 'js_spa',      url: 'https://ec.europa.eu/eures', mode: 'js_spa' },
  { id: 'src-6',  name: 'Portal da Juventude',              type: 'unavailable', url: 'https://juventude.gov.pt', mode: 'dead_domain' },
  { id: 'src-7',  name: 'Portal do Cidadão',                type: 'unavailable', url: 'https://eportugal.gov.pt', mode: 'cert_expired' },
  { id: 'src-8',  name: 'Santa Casa da Misericórdia de Lisboa', type: 'html',    url: 'https://www.scml.pt/recrutamento/', mode: 'active' },
  { id: 'src-9',  name: 'Cruz Vermelha Portuguesa',         type: 'unavailable', url: 'https://www.cruzvermelha.pt/recrutamento', mode: 'http_404' },
  { id: 'src-10', name: 'GEPE',                             type: 'unavailable', url: 'http://www.gepe.pt/', mode: 'timeout' },

  // ─── 🌐 AGREGADORES GERAIS & METABUSCA EM PORTUGAL (src-11 .. src-37) ─────────
  { id: 'src-11', name: 'Net-Empregos',                     type: 'rss',         url: 'https://www.net-empregos.com/rss.asp', mode: 'active' },
  { id: 'src-12', name: 'Sapo Emprego',                     type: 'html',        url: 'https://emprego.sapo.pt/', mode: 'active' },
  { id: 'src-13', name: 'Alerta Emprego',                   type: 'blocked',     url: 'https://www.alertaemprego.pt', mode: 'cloudflare_403' },
  { id: 'src-14', name: 'Emprego.pt',                       type: 'blocked',     url: 'https://www.emprego.pt/', mode: 'cloudflare_403' },
  { id: 'src-15', name: 'Cantinho do Emprego',              type: 'html',        url: 'http://cantinhodoemprego.pt/', mode: 'active' },
  { id: 'src-16', name: 'Emprego Estágios',                 type: 'rss',         url: 'https://www.empregoestagios.com/feed/', mode: 'active' },
  { id: 'src-17', name: 'Expresso Emprego',                 type: 'rss',         url: 'https://expressoemprego.pt/rss', mode: 'active' },
  { id: 'src-18', name: 'Jobrapido',                        type: 'js_spa',      url: 'https://pt.jobrapido.com/', mode: 'js_spa' },
  { id: 'src-19', name: 'Bons Empregos',                    type: 'rss',         url: 'https://www.bonsempregos.com/rss.xml', mode: 'active' },
  { id: 'src-20', name: 'Careerjet',                        type: 'html',        url: 'https://www.careerjet.pt/', mode: 'active' },
  { id: 'src-21', name: 'CustoJusto Emprego',               type: 'html',        url: 'https://www.custojusto.pt/portugal/emprego-oferta', mode: 'active' },
  { id: 'src-22', name: 'OLX Emprego',                      type: 'js_spa',      url: 'https://www.olx.pt/emprego/', mode: 'js_spa' },
  { id: 'src-23', name: 'Empregos Online',                  type: 'html',        url: 'http://www.empregosonline.pt/', mode: 'active' },
  { id: 'src-24', name: 'Ofertas Emprego Net',              type: 'html',        url: 'https://www.ofertas-emprego.net/', mode: 'active' },
  { id: 'src-25', name: 'Ofertas de Emprego PT',            type: 'rss',         url: 'https://www.ofertasdeemprego.pt/feeds/ofertas.xml', mode: 'active' },
  { id: 'src-26', name: 'Web Emprego',                      type: 'html',        url: 'https://www.web-emprego.com/', mode: 'active' },
  { id: 'src-27', name: 'Emprego XL',                       type: 'rss',         url: 'https://www.empregoxl.com/rss/all/', mode: 'active' },
  { id: 'src-28', name: 'Jobtide',                          type: 'unavailable', url: 'https://jobtide.com', mode: 'http_530' },
  { id: 'src-29', name: 'Jobatus',                          type: 'unavailable', url: 'https://www.jobatus.pt/i', mode: 'conn_reset' },
  { id: 'src-30', name: 'Feed Empregos',                    type: 'rss',         url: 'https://www.feedempregos.pt/feeds/posts/default/-/Emprego?alt=rss', mode: 'active' },
  { id: 'src-31', name: 'Trovit Emprego',                   type: 'html',        url: 'https://emprego.trovit.pt/', mode: 'active' },
  { id: 'src-32', name: 'Mitula',                           type: 'html',        url: 'https://emprego.mitula.pt', mode: 'active' },
  { id: 'src-33', name: 'Jooble',                           type: 'blocked',     url: 'https://pt.jooble.org/', mode: 'cloudflare_403' },
  { id: 'src-34', name: 'Talent.com',                       type: 'js_spa',      url: 'https://pt.talent.com', mode: 'js_spa' },
  { id: 'src-35', name: 'SimplyHired',                      type: 'blocked',     url: 'https://www.simplyhired.pt', mode: 'cloudflare_403' },
  { id: 'src-36', name: 'Adzuna',                           type: 'unavailable', url: 'https://www.adzuna.pt', mode: 'dead_domain' },
  { id: 'src-37', name: 'Ofertas Emprego (Twitter / X)',    type: 'blocked',     url: 'https://twitter.com/ofertasemprego', mode: 'requires_auth' },

  // ─── 💼 AGÊNCIAS DE RECRUTAMENTO & TRABALHO TEMPORÁRIO (src-38 .. src-70) ─────
  { id: 'src-38', name: 'Randstad Portugal',                type: 'rss',         url: 'https://www.randstad.pt/empregos/rss', mode: 'active' },
  { id: 'src-39', name: 'Adecco Portugal',                  type: 'html',        url: 'https://www.adecco.pt/', mode: 'active' },
  { id: 'src-40', name: 'ManpowerGroup Portugal',           type: 'js_spa',      url: 'https://www.manpowergroup.pt', mode: 'js_spa' },
  { id: 'src-41', name: 'Kelly Services Portugal',          type: 'html',        url: 'https://trabalhotemporario.pt/empresas/kelly-services/', mode: 'active' },
  { id: 'src-42', name: 'Michael Page Portugal',            type: 'html',        url: 'https://www.michaelpage.pt/jobs', mode: 'active', catalogName: 'Michael Page' },
  { id: 'src-43', name: 'Hays Portugal',                    type: 'js_spa',      url: 'https://www.hays.pt/', mode: 'js_spa' },
  { id: 'src-44', name: 'Eurofirms Portugal',               type: 'unavailable', url: 'https://www.eurofirms.pt/', mode: 'tls_error' },
  { id: 'src-45', name: 'Eurofirms Group',                  type: 'unavailable', url: 'https://www.eurofirms.com/pt/pt/', mode: 'tls_error' },
  { id: 'src-46', name: 'Eulen Flexiplan',                  type: 'unavailable', url: 'https://flexiplan.eulen.com/pt/', mode: 'http_404' },
  { id: 'src-47', name: 'Go Work',                          type: 'html',        url: 'https://www.gowork.pt/pt/', mode: 'active' },
  { id: 'src-48', name: 'Great Job',                        type: 'js_spa',      url: 'http://greatjob.pt/', mode: 'js_spa' },
  { id: 'src-49', name: 'Great Job PT',                     type: 'js_spa',      url: 'https://www.greatjob.pt/pt/', mode: 'js_spa' },
  { id: 'src-50', name: 'Gi Group Portugal',                type: 'html',        url: 'https://pt.gigroup.com/ofertas-de-emprego/', mode: 'active' },
  { id: 'src-51', name: 'Grupo Constant (Personal 7)',      type: 'unavailable', url: 'https://grupoconstant.com/pt-pt/personal-7/', mode: 'http_404' },
  { id: 'src-52', name: 'Multipessoal',                     type: 'js_spa',      url: 'https://multipessoal.pt/', mode: 'js_spa' },
  { id: 'src-53', name: 'Multitempo',                       type: 'html',        url: 'http://www.multitempo.pt/', mode: 'active' },
  { id: 'src-54', name: 'Slot Recursos Humanos',            type: 'js_spa',      url: 'https://slot.pt/', mode: 'js_spa' },
  { id: 'src-55', name: 'Vertente Humana',                  type: 'html',        url: 'https://www.vertentehumana.pt/', mode: 'active' },
  { id: 'src-56', name: 'Talenter',                         type: 'html',        url: 'https://www.talenter.com/', mode: 'active' },
  { id: 'src-57', name: 'Egor',                             type: 'js_spa',      url: 'https://egor.pt/candidatos/', mode: 'js_spa' },
  { id: 'src-58', name: 'Get The Job',                      type: 'html',        url: 'https://jobs.getthejob.pt/careers', mode: 'active' },
  { id: 'src-59', name: 'Timing Portugal',                  type: 'unavailable', url: 'https://www.timing.pt/', mode: 'timeout' },
  { id: 'src-60', name: 'Triângulu',                        type: 'html',        url: 'https://www.triangulu.pt/ofertas/', mode: 'active' },
  { id: 'src-61', name: 'Grupo T2',                         type: 'html',        url: 'https://www.grupot2.pt/pt/viewsub/ofertas-de-emprego', mode: 'active' },
  { id: 'src-62', name: 'Grupo RHmais',                     type: 'html',        url: 'https://www.gruporhmais.pt/', mode: 'active' },
  { id: 'src-63', name: 'Psicotempos',                      type: 'html',        url: 'http://www.psicotempos.pt/', mode: 'active' },
  { id: 'src-64', name: 'Outplex',                          type: 'js_spa',      url: 'http://outplex.pt/', mode: 'js_spa' },
  { id: 'src-65', name: 'Cnorey',                           type: 'js_spa',      url: 'https://www.cnorey.com/', mode: 'js_spa' },
  { id: 'src-66', name: 'ICOTE',                            type: 'js_spa',      url: 'http://www.icote.pt/', mode: 'js_spa' },
  { id: 'src-67', name: 'Drivewiz RH',                      type: 'js_spa',      url: 'https://www.drivewiz.pt/servicos_recursos-humanos/', mode: 'js_spa' },
  { id: 'src-68', name: 'Trivalor Recrutamento',            type: 'html',        url: 'https://recrutamento.trivalor.pt/', mode: 'active' },
  { id: 'src-69', name: 'Hospedeiras de Portugal',          type: 'unavailable', url: 'http://hospedeiras-portugal.pt', mode: 'dead_domain' },
  { id: 'src-70', name: 'Bolsa de Empregabilidade',         type: 'js_spa',      url: 'https://bolsadeempregabilidade.pt/', mode: 'js_spa' },

  // ─── 💻 TECNOLOGIA, DESIGN, SAÚDE & REMOTO (src-71 .. src-89) ───────────────
  { id: 'src-71', name: 'IT Jobs',                          type: 'rss',         url: 'https://feeds.itjobs.pt/feed/emprego', mode: 'active' },
  { id: 'src-72', name: 'Landing.jobs',                     type: 'rss',         url: 'https://landing.jobs/feed', mode: 'active' },
  { id: 'src-73', name: 'Carga de Trabalhos',               type: 'rss',         url: 'https://www.cargadetrabalhos.pt/feed', mode: 'active' },
  { id: 'src-74', name: 'Emprego Saúde',                    type: 'unavailable', url: 'http://www.empregosaude.pt/', mode: 'dead_domain' },
  { id: 'src-75', name: 'Turijobs Portugal',                type: 'html',        url: 'https://www.turijobs.pt/ofertas-emprego', mode: 'active' },
  { id: 'src-76', name: 'Rumos Emprego',                    type: 'html',        url: 'https://emprego.rumos.pt/', mode: 'active' },
  { id: 'src-77', name: 'Formação 2.0',                     type: 'js_spa',      url: 'https://www.formacao20.com/', mode: 'js_spa' },
  { id: 'src-78', name: "It's Informática",                 type: 'unavailable', url: 'https://www.it-informatica.pt', mode: 'dead_domain' },
  { id: 'src-79', name: 'Teamlyzer',                        type: 'html',        url: 'https://www.teamlyzer.com/companies/jobs', mode: 'active' },
  { id: 'src-80', name: 'RemoteOK',                         type: 'json',        url: 'https://remoteok.com/api', mode: 'active' },
  { id: 'src-81', name: 'We Work Remotely',                 type: 'rss_multi',   url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss', mode: 'active',
    subFeeds: [
      { id: 'wwr-dev',       name: 'We Work Remotely (Tech)',      type: 'rss', url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss' },
      { id: 'wwr-support',   name: 'We Work Remotely (Support)',   type: 'rss', url: 'https://weworkremotely.com/categories/remote-customer-support-jobs.rss' },
      { id: 'wwr-devops',    name: 'We Work Remotely (DevOps)',    type: 'rss', url: 'https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss' },
      { id: 'wwr-finance',   name: 'We Work Remotely (Finance)',   type: 'rss', url: 'https://weworkremotely.com/categories/remote-management-and-finance-jobs.rss' },
      { id: 'wwr-design',    name: 'We Work Remotely (Design)',    type: 'rss', url: 'https://weworkremotely.com/categories/remote-design-jobs.rss' },
      { id: 'wwr-marketing', name: 'We Work Remotely (Marketing)', type: 'rss', url: 'https://weworkremotely.com/categories/remote-sales-and-marketing-jobs.rss' },
      { id: 'wwr-other',     name: 'We Work Remotely (Outros)',    type: 'rss', url: 'https://weworkremotely.com/categories/all-other-remote-jobs.rss' }
    ]
  },
  { id: 'src-82', name: 'Relocate.me',                      type: 'js_spa',      url: 'https://relocate.me', mode: 'js_spa' },
  { id: 'src-83', name: 'Dice (Tech)',                      type: 'js_spa',      url: 'https://www.dice.com', mode: 'js_spa' },
  { id: 'src-84', name: 'LinkedIn Portugal',                type: 'blocked',     url: 'https://pt.linkedin.com/', mode: 'requires_auth' },
  { id: 'src-85', name: 'Indeed Portugal',                  type: 'blocked',     url: 'https://pt.indeed.com/', mode: 'cloudflare_403' },
  { id: 'src-86', name: 'Glassdoor Portugal',               type: 'blocked',     url: 'https://www.glassdoor.com/Job/portugal', mode: 'cloudflare_403' },
  { id: 'src-87', name: 'beBee Jobs Portugal',              type: 'html',        url: 'https://bebee.com/pt/jobs', mode: 'active' },
  { id: 'src-88', name: 'StepStone',                        type: 'unavailable', url: 'https://www.stepstone.pt', mode: 'tls_error' },
  { id: 'src-89', name: 'Monster',                          type: 'unavailable', url: 'https://www.monster.pt', mode: 'timeout' },

  // ─── 🏬 GRANDES EMPRESAS & REDES CORPORATIVAS EM PORTUGAL (src-90 .. src-117) ──
  { id: 'src-90',  name: 'BNP Paribas Careers',             type: 'js_spa',      url: 'https://group.bnpparibas/en/careers', mode: 'js_spa' },
  { id: 'src-91',  name: 'Carris (Recrutamento)',           type: 'unavailable', url: 'https://www.carris.pt/empresa/recrutamento/', mode: 'http_404' },
  { id: 'src-92',  name: 'CP - Comboios de Portugal',       type: 'js_spa',      url: 'https://www.cp.pt/institucional/pt/empresa/recrutamento', mode: 'js_spa' },
  { id: 'src-93',  name: 'TAP Air Portugal',                type: 'rss',         url: 'https://recrutamento.tap.pt/rss.xml', mode: 'active' },
  { id: 'src-94',  name: 'CTT (Recrutamento)',              type: 'html',        url: 'https://www.ctt.pt/grupo-ctt/carreiras/recrutamento', mode: 'active' },
  { id: 'src-95',  name: 'EDP (Carreiras)',                 type: 'rss',         url: 'https://jobs.edp.com/rss.xml', mode: 'active' },
  { id: 'src-96',  name: 'Galp (Carreiras)',                type: 'html',        url: 'https://galp.com/corp/pt/pessoas/carreiras', mode: 'active' },
  { id: 'src-97',  name: 'Sonae (Carreiras)',               type: 'unavailable', url: 'https://www.sonae.pt/pt/pessoas/carreiras/', mode: 'http_404' },
  { id: 'src-98',  name: 'Jerónimo Martins',                type: 'js_spa',      url: 'https://www.jeronimomartins.com/pt/pessoas/carreiras/', mode: 'js_spa' },
  { id: 'src-99',  name: 'Lidl (Recrutamento)',             type: 'html',        url: 'https://empregos.lidl.pt', mode: 'active' },
  { id: 'src-100', name: 'Continente (Recrutamento)',       type: 'unavailable', url: 'https://recrutamento.sonaemc.com', mode: 'dead_domain' },
  { id: 'src-101', name: 'Pingo Doce (Carreiras)',          type: 'unavailable', url: 'https://www.pingodoce.pt/carreiras/', mode: 'http_404' },
  { id: 'src-102', name: 'Auchan Recruta',                  type: 'unavailable', url: 'https://recrutamento.auchan.pt', mode: 'dead_domain' },
  { id: 'src-103', name: 'Mercadona (Emprego)',             type: 'js_spa',      url: 'https://www.mercadona.pt/pt/emprego', mode: 'js_spa' },
  { id: 'src-104', name: 'Fnac (Recrutamento)',             type: 'unavailable', url: 'https://recrutamento.fnac.pt', mode: 'tls_error' },
  { id: 'src-105', name: 'Worten (Carreiras)',              type: 'blocked',     url: 'https://www.worten.pt/carreiras', mode: 'cloudflare_403' },
  { id: 'src-106', name: 'IKEA Portugal Jobs',              type: 'js_spa',      url: 'https://www.ikea.com/pt/pt/this-is-ikea/work-with-us/', mode: 'js_spa' },
  { id: 'src-107', name: 'Leroy Merlin',                    type: 'rss',         url: 'https://recrutamento.leroymerlin.pt/jobs.rss', mode: 'active', catalogName: 'Leroy Merlin (Emprego)' },
  { id: 'src-108', name: 'Decathlon (Recrutamento)',        type: 'html',        url: 'https://myjob.decathlon.pt', mode: 'active' },
  { id: 'src-109', name: 'Inditex Carreiras',               type: 'js_spa',      url: 'https://www.inditexcareers.com', mode: 'js_spa' },
  { id: 'src-110', name: 'H&M Recrutamento',                type: 'html',        url: 'https://career.hm.com/content/hmcareer/pt_pt.html', mode: 'active' },
  { id: 'src-111', name: 'Primark Carreiras',               type: 'unavailable', url: 'https://pt.carreiras.primark.com', mode: 'dead_domain' },
  { id: 'src-112', name: 'Teleperformance Portugal',        type: 'rss',         url: 'https://jobs.teleperformance.pt/feed/', mode: 'active' },
  { id: 'src-113', name: 'Concentrix Portugal',             type: 'html',        url: 'https://jobs.concentrix.com', mode: 'active' },
  { id: 'src-114', name: 'Foundever Portugal',              type: 'rss',         url: 'https://jobs.foundever.com/rss.xml', mode: 'active' },
  { id: 'src-115', name: 'Majorel Portugal',                type: 'unavailable', url: 'https://majorel.com/portugal/careers/', mode: 'dead_domain' },
  { id: 'src-116', name: 'Webhelp Portugal',                type: 'unavailable', url: 'https://webhelp.com/pt-pt/carreiras/', mode: 'dead_domain' },
  { id: 'src-117', name: 'Plataforma ONGD',                 type: 'html',        url: 'https://www.plataformaongd.pt/oportunidades-de-emprego-e-voluntariado', mode: 'active', catalogName: 'Plataforma Portuguesa das ONGD' }
];

export const ACTIVE_COLLECTOR_SOURCES = ALL_CATALOGED_JOB_SOURCES.flatMap((src) => {
  if (src.mode !== 'active') return [];
  if (Array.isArray(src.subFeeds) && src.subFeeds.length > 0) {
    return src.subFeeds.map((sf) => ({ ...sf, catalogId: src.id }));
  }
  return [{ id: src.id, name: src.name, type: src.type, url: src.url, catalogId: src.id }];
});

export const CATALOG_STATS = {
  totalCataloged: ALL_CATALOGED_JOB_SOURCES.length,
  activePortalsCount: ALL_CATALOGED_JOB_SOURCES.filter((s) => s.mode === 'active').length,
  activeFeedsAttempted: ACTIVE_COLLECTOR_SOURCES.length,
  blockedCount: ALL_CATALOGED_JOB_SOURCES.filter((s) => s.type === 'blocked').length,
  jsSpaCount: ALL_CATALOGED_JOB_SOURCES.filter((s) => s.type === 'js_spa').length,
  unavailableCount: ALL_CATALOGED_JOB_SOURCES.filter((s) => s.type === 'unavailable').length
};
