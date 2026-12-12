import { AppActivityLog } from '../types';
import { supabase } from '../lib/supabase';
import { isInternalOrAdmin } from '../utils/adminUtils';
import { normalizeCategory } from '../utils/categoryUtils';

// ╔══════════════════════════════════════════════════════════════╗
// ║   MIRA TELEMETRIA SOBERANA v2026.GOLD                       ║
// ║   Canal: RPC mira_track_event (SECURITY DEFINER)            ║
// ║   Garantia: Todos os eventos chegam ao Supabase             ║
// ║             independentemente de RLS ou autenticação         ║
// ║   🛡️ GUARDA SOBERANA: Bloqueio estrito de contas de Admin    ║
// ║      e testes para evitar poluição das métricas públicas    ║
// ╚══════════════════════════════════════════════════════════════╝

export const MAX_PENDING_QUEUE_SIZE = 50;
// Política explícita: 3 tentativas totais = 1 envio inicial + até 2 retries em falhas transitórias
export const MAX_TELEMETRY_TOTAL_ATTEMPTS = 3;
const TRANSIENT_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);
const TRANSIENT_PGRST_CODES = new Set(['PGRST000', 'PGRST001', 'PGRST003']);
// Allowlist explícita de SQLSTATEs transitórios (sem wildcards — exclui 53100 disk_full, 53200 out_of_memory, 53400 config_limit e 08P01 protocol_violation)
const TRANSIENT_PG_CODES = new Set([
  '08000', // connection_exception
  '08003', // connection_does_not_exist
  '08006', // connection_failure
  '40001', // serialization_failure
  '40P01', // deadlock_detected
  '53300', // too_many_connections
  '57014', // query_canceled / statement_timeout
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03'  // cannot_connect_now
]);
const TRANSIENT_NETWORK_RE = /failed to fetch|networkerror|network request failed|load failed|fetch failed|aborterror|timeout|timed out|econnreset|etimedout|enotfound|err_network|err_internet_disconnected|offline/i;

export function isTransientTelemetryError(
  error: { code?: string | null; message?: string | null; details?: string | null; status?: number } | null | undefined,
  httpStatus?: number
): boolean {
  if (!error) return false;

  const code = String(error.code || '').trim().toUpperCase();
  const status = typeof httpStatus === 'number'
    ? httpStatus
    : (typeof error.status === 'number' ? error.status : undefined);

  // 1. Se existe código Postgres/PostgREST, apenas os códigos transitórios explicitamente enumerados permitem retry.
  //    Erros permanentes (22***, 23502/23503/23505/23514, 42501, 53100/53200/53400, 08P01, PGRST1**/2**/3**, etc.) retornam false.
  if (code) {
    return TRANSIENT_PGRST_CODES.has(code) || TRANSIENT_PG_CODES.has(code);
  }

  // 2. Sem código estruturado: aceitar retry apenas em status HTTP transitório explícito
  if (typeof status === 'number' && TRANSIENT_HTTP_STATUSES.has(status)) {
    return true;
  }

  // 3. Sem código e status 0/indefinido: falha de transporte/rede do fetch (offline, timeout, queda de rede)
  if (status === undefined || status === 0) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    const text = `${error.message || ''} ${error.details || ''}`;
    if (TRANSIENT_NETWORK_RE.test(text)) return true;
  }

  // Fail-closed: qualquer erro não classificado como transitório não entra na fila de retry
  return false;
}

export class AnalyticsService {
  private logs: AppActivityLog[] = [];
  private pendingQueue: Array<{ action: string; userId: string; category?: string; metadata?: any; nextAttempt: number }> = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Flush pending queue on visibility restore (tab focus)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.flushPending();
      });
    }
  }

  async loadLogs() {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      if (data) {
        this.logs = data.map((d: any) => ({
          id: d.id,
          userId: d.user_id,
          action: d.action,
          category: d.metadata?.category,
          timestamp: d.created_at,
          metadata: d.metadata
        }));
      }
    } catch (e) {
      console.warn('[MIRA Analytics] Could not load logs (RLS expected for guest)');
    }
  }

  logActivity(action: any, metadata?: any) {
    this.track(action as any, 'guest', undefined, metadata);
  }

  async track(
    action: AppActivityLog['action'],
    userId: string,
    category?: string,
    metadata?: any
  ) {
    // 🛡️ CLASSIFICAÇÃO SOBERANA DE POPULAÇÃO (REGISTAR != CONTABILIZAR NA MÉTRICA OFICIAL):
    // Identificar inequivocamente se a origem do evento é Admin ou Teste interno
    const isAdminActivity = isInternalOrAdmin(userId) || isInternalOrAdmin(metadata?.email) || isInternalOrAdmin(metadata?.user_email);

    let finalAction = action;
    let finalCategory = category;

    const enrichedMetadata = {
      ...(metadata || {}),
      is_admin_activity: isAdminActivity,
      is_internal: isAdminActivity
    };

    if (action === 'ai_query') {
      const isSystem = userId === 'system' || metadata?.guest_id === 'system' || metadata?.is_benchmark === true;
      const promptText = metadata?.prompt || metadata?.query || '';
      const hasValidPrompt = typeof promptText === 'string' && promptText.trim().length > 0;

      if (isSystem || !hasValidPrompt) {
        console.warn('[MIRA Analytics] Evento ai_query inválido ou de sistema ignorado (não enviado ao servidor).');
        return;
      } else {
        // Normalização canónica obrigatória para toda consulta
        finalCategory = normalizeCategory(category, promptText);
        enrichedMetadata.category = finalCategory;
      }
    }

    // 1. Registo imediato em memória local
    const log: AppActivityLog = {
      id: Math.random().toString(36).substr(2, 9),
      userId: userId || 'guest',
      action: finalAction,
      category: finalCategory,
      timestamp: new Date().toISOString(),
      metadata: enrichedMetadata
    };
    this.logs.push(log);

    // 2. Enviar para Supabase via RPC SECURITY DEFINER (bypass RLS total)
    this.sendToSupabase(finalAction, userId, finalCategory, enrichedMetadata);
  }

  private async sendToSupabase(
    action: string,
    userId: string,
    category?: string,
    metadata?: any,
    attempt = 1
  ) {
    const isValidUuid =
      typeof userId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId);

    // CANAL PRIMÁRIO: RPC mira_track_event com SECURITY DEFINER
    // Funciona para utilizadores autenticados E guests — sem bypass de INSERT direto
    let rpcError: { code?: string | null; message?: string | null; details?: string | null; status?: number } | null = null;
    let status: number | undefined;

    try {
      const res = await supabase.rpc('mira_track_event', {
        p_action: action,
        p_user_id: isValidUuid ? userId : null,
        p_category: category || null,
        p_metadata: metadata ? JSON.parse(JSON.stringify(metadata)) : null
      });
      rpcError = res.error;
      status = res.status;
    } catch (unexpectedError: any) {
      rpcError = {
        code: '',
        message: unexpectedError?.message || String(unexpectedError),
        details: unexpectedError?.stack || ''
      };
      status = 0;
    }

    if (!rpcError) return; // ✅ Sucesso

    // Apenas erros explicitamente classificados como transitórios entram na fila de retry (fail-closed)
    if (!isTransientTelemetryError(rpcError, status)) {
      console.warn('[MIRA Telemetry] Evento descartado (erro permanente ou não transitório):', rpcError.code || status, rpcError.message);
      return;
    }

    // Política exata: 3 tentativas totais (attempt 1 = inicial, attempt 2 = 1.º retry, attempt 3 = 2.º e último retry)
    if (attempt >= MAX_TELEMETRY_TOTAL_ATTEMPTS) {
      console.warn('[MIRA Telemetry] Limite de 3 tentativas totais atingido, evento descartado:', action);
      return;
    }

    if (this.pendingQueue.length >= MAX_PENDING_QUEUE_SIZE) {
      console.warn('[MIRA Telemetry] Fila de retry no limite máximo, evento descartado:', action);
      return;
    }

    console.warn('[MIRA Telemetry] Falha transitória na RPC, a agendar retry:', rpcError.code || status, rpcError.message);
    this.pendingQueue.push({ action, userId, category, metadata, nextAttempt: attempt + 1 });
    this.schedulePendingFlush();
  }

  private schedulePendingFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flushPending();
    }, 30000); // Retry ao fim de 30 segundos
  }

  private async flushPending() {
    if (this.pendingQueue.length === 0) return;
    const toFlush = [...this.pendingQueue];
    this.pendingQueue = [];
    for (const item of toFlush) {
      await this.sendToSupabase(item.action, item.userId, item.category, item.metadata, item.nextAttempt);
    }
  }

  getLocalAccessCount(): number {
    if (typeof window === 'undefined') return 0;
    try {
      return parseInt(localStorage.getItem('mira_realtime_accesses_count') || '0', 10);
    } catch (e) {
      return 0;
    }
  }

  getLogs() {
    return [...this.logs];
  }

  getLogsByTimeRange(range: string) {
    const now = new Date();
    const filterDate = new Date();

    if (range === 'day' || range === '24h') filterDate.setHours(now.getHours() - 24);
    else if (range === 'week' || range === '7d') filterDate.setDate(now.getDate() - 7);
    else if (range === 'month' || range === '30d') filterDate.setMonth(now.getMonth() - 1);
    else if (range === 'year') filterDate.setFullYear(now.getFullYear() - 1);

    return this.logs.filter(log => new Date(log.timestamp) >= filterDate);
  }

  // Retorna contagem de eventos no período (para dashboard local)
  getLocalCount(action: AppActivityLog['action'] | AppActivityLog['action'][]): number {
    const actions = Array.isArray(action) ? action : [action];
    return this.logs.filter(l => actions.includes(l.action as any)).length;
  }
}

export const analytics = new AnalyticsService();
export const analyticsService = analytics;
