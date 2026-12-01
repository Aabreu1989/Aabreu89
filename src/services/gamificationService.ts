
import { supabase } from '../lib/supabase';
import { analytics } from './analyticsService';
import { syncService } from './syncService';
import { BadgeId, BadgeRegistryItem, UserBadgeConcession } from '../types';

/**
 * 🏆 MIRA V2026.GOLD — CATÁLOGO SOBERANO ÚNICO
 * Esta é a única fonte de verdade do catálogo oficial.
 * Nenhum componente, serviço ou query pode definir uma lista alternativa.
 * guia_local: ativado automaticamente após consultar 3+ serviços locais ou submeter 1+ avaliação.
 */
export const CANONICAL_12 = [
    'pioneiro',
    'coracao',
    'curador',
    'mestre_docs',
    'exemplar',
    'mentor_emprego',
    'sentinela',
    'especialista_leis',
    'verificado',
    'voz_autoridade',
    'escudo_anti_burla',
    'guia_local',
] as const;

export type CanonicalBadgeId = typeof CANONICAL_12[number];

export const DEFAULT_GAMIFICATION_RULES: Record<string, number> = {
    publish_post: 10,
    add_comment: 5,
    like_given: 1,
    like_received: 2,
    vote_true: 3,
    vote_fake: 3,
    follow_user: 2,
    report_content: 1,
    curate_guide: 15,
    // 🚀 NOVAS REGRAS CANÓNICAS CROSS-MODULE (2026)
    simulator_completed: 10,
    job_viewed: 5,
    service_viewed: 10,
    service_reviewed: 15,
    course_accessed: 10,
    document_generated: 50,
    chat_daily_query: 5
};

const LEGACY_ACTION_MAP: Record<string, string> = {
    'Publicação de Post': 'publish_post',
    'Comentário em Post': 'add_comment',
    'Seguir Utilizador': 'follow_user',
    'Aprendizagem': 'course_accessed',
    'Documentos': 'document_generated',
    'Comunidade': 'publish_post',
    'Verificação CEO': 'curate_guide',
    'Avaliação de Serviço Local': 'service_reviewed'
};

export const gamificationService = {
    /**
     * Obtém os pontos de uma regra central do Supabase (com fallback seguro).
     */
    async getRulePoints(actionKey: string): Promise<number> {
        try {
            const { data } = await supabase
                .from('gamification_rules')
                .select('points')
                .eq('action_key', actionKey)
                .maybeSingle();

            if (data && typeof data.points === 'number') {
                return data.points;
            }
        } catch (e) {
            // Silencioso em caso de tabela ainda não existente
        }
        return DEFAULT_GAMIFICATION_RULES[actionKey] || 5;
    },

    /**
     * Adiciona pontos de reputação ao utilizador de forma persistente.
     * Autoridade soberana de validação, cálculo e idempotência reside no backend (/api/community).
     */
    async earnPoints(userId: string, actionKeyOrAmount: string | number, reason?: string, entityId?: string): Promise<number | null> {
        if (!userId) return null;

        const rawKey = typeof actionKeyOrAmount === 'string'
            ? actionKeyOrAmount
            : (reason ? (LEGACY_ACTION_MAP[reason] || reason) : 'publish_post');
        const actionKey = LEGACY_ACTION_MAP[rawKey] || rawKey;
        const reasonText = reason || `Ação: ${actionKey}`;

        // 🛡️ TRAVA DE OTIMIZAÇÃO DE UX (Client Lock):
        // Apenas para ações deduplicáveis (com data/entityId) e APENAS gravada APÓS confirmação 200 OK do servidor!
        let clientLockKey: string | null = null;
        try {
            const lisbonDate = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Europe/Lisbon',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(new Date());

            if (actionKey === 'chat_daily_query') {
                clientLockKey = `mira_xp_${userId}_chat_${lisbonDate}`;
            } else if (actionKey === 'simulator_completed') {
                clientLockKey = `mira_xp_${userId}_sim_${entityId || 'salary'}_${lisbonDate}`;
            } else if (actionKey === 'course_accessed' && entityId) {
                clientLockKey = `mira_xp_${userId}_course_${entityId}_${lisbonDate}`;
            } else if (actionKey === 'document_generated' && entityId) {
                clientLockKey = `mira_xp_${userId}_doc_${entityId}_${lisbonDate}`;
            } else if (entityId) {
                clientLockKey = `mira_xp_${userId}_${actionKey}_${entityId}`;
            }

            if (clientLockKey) {
                const lastAwarded = localStorage.getItem(clientLockKey) || sessionStorage.getItem(clientLockKey);
                if (lastAwarded) {
                    return null;
                }
            }
        } catch (e) {}

        try {
            // Verificar e renovar token de sessão se necessário
            let sessionRes = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
            let token = sessionRes.data.session?.access_token || '';

            if (!token || (sessionRes.data.session?.expires_at && sessionRes.data.session.expires_at < (Date.now() / 1000) + 30)) {
                const refreshRes = await supabase.auth.refreshSession().catch(() => ({ data: { session: null } }));
                if (refreshRes.data.session?.access_token) {
                    token = refreshRes.data.session.access_token;
                }
            }

            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            // Invocar Gateway soberano de comunidade (/api/community)
            const response = await fetch('/api/community', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    action: 'earn_points',
                    reqUserId: userId,
                    actionKey: actionKey,
                    reason: reasonText,
                    entityId: entityId || null
                })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                console.error('🚨 [MIRA Gamification] Erro ao atribuir pontos no Gateway:', errData.error || response.statusText);
                return null;
            }

            const data = await response.json();
            if (data.success && typeof data.reputation === 'number') {
                // 🛡️ Só grava client lock APÓS confirmação real do servidor!
                if (clientLockKey) {
                    try { localStorage.setItem(clientLockKey, new Date().toISOString()); } catch (_) {}
                }
                if (data.pointsEarned > 0) {
                    analytics.track('points_earned', userId, reasonText, { pointsEarned: data.pointsEarned });
                }
                return data.reputation;
            }

            return null;
        } catch (err) {
            console.error('MIRA Gamification Error:', err);
            return null;
        }
    },

    /**
     * 🏆 SINCRONIZAÇÃO SERVER-SIDE CANÓNICA DE MEDALHAS (/api/community sync_badges)
     * Executa com service_role no servidor: imune a RLS, atribui pioneiro + marcos + guia_local.
     */
    async syncMyBadges(userId: string, silent = false): Promise<{
        newlyAwarded: string[];
        badges: { badge_id: string; awarded_at: string }[];
    } | null> {
        if (!userId) return null;
        try {
            let sessionRes = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
            let token = sessionRes.data.session?.access_token || '';
            if (!token || (sessionRes.data.session?.expires_at && sessionRes.data.session.expires_at < (Date.now() / 1000) + 30)) {
                const refreshRes = await supabase.auth.refreshSession().catch(() => ({ data: { session: null } }));
                if (refreshRes.data.session?.access_token) {
                    token = refreshRes.data.session.access_token;
                }
            }

            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch('/api/community', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    action: 'sync_badges',
                    reqUserId: userId,
                    silent
                })
            });

            if (!res.ok) return null;
            const data = await res.json().catch(() => null);
            if (!data?.success) return null;

            return {
                newlyAwarded: Array.isArray(data.newlyAwarded) ? data.newlyAwarded : [],
                badges: Array.isArray(data.badges) ? data.badges : []
            };
        } catch (err) {
            console.warn('⚠️ [MIRA Gamification] Aviso em syncMyBadges:', err);
            return null;
        }
    },

    async checkBadges(userId: string): Promise<any[]> {
        if (!userId) return [];
        
        try {
            // 1. Obter medalhas da tabela atómica 'user_badges' com timestamp
            const { data: badgesData, error } = await supabase
                .from('user_badges')
                .select('badge_id, awarded_at')
                .eq('user_id', userId);
            
            if (error) throw error;

            return badgesData?.map(b => ({
                badge_id: b.badge_id,
                awarded_at: b.awarded_at
            })) || [];
        } catch (err) {
            console.error('MIRA: Error checking badges:', err);
            return [];
        }
    },

    /**
     * SOBERANIA V500: Busca a lista mestra de medalhas do disco.
     */
    async fetchAllBadges(): Promise<any[]> {
        // Garantir que as medalhas padrão estão no banco de dados
        await this.bootstrapBadges();

        try {
            const { data, error } = await supabase
                .from('badges')
                .select('*')
                .order('created_at', { ascending: true });
            
            if (error) throw error;

            const badgeMetadata: Record<string, any> = {
                pioneiro:          { icon: 'Star',          icon_emoji: '⭐', category: 'social', rarity_level: 3 },
                coracao:           { icon: 'Heart',         icon_emoji: '❤️', category: 'social', rarity_level: 1 },
                curador:           { icon: 'Check',         icon_emoji: '🔍', category: 'trust',  rarity_level: 1 },
                mestre_docs:       { icon: 'Bookmark',      icon_emoji: '📚', category: 'help',   rarity_level: 2 },
                exemplar:          { icon: 'Award',         icon_emoji: '💎', category: 'social', rarity_level: 2 },
                mentor_emprego:    { icon: 'Flame',         icon_emoji: '🔥', category: 'help',   rarity_level: 3 },
                sentinela:         { icon: 'ShieldAlert',   icon_emoji: '🛡️', category: 'trust',  rarity_level: 2 },
                especialista_leis: { icon: 'Scale',         icon_emoji: '⚖️', category: 'help',   rarity_level: 3 },
                verificado:        { icon: 'CheckCircle2',  icon_emoji: '✅', category: 'trust',  rarity_level: 4 },
                voz_autoridade:    { icon: 'Zap',           icon_emoji: '🎙️', category: 'help',   rarity_level: 3 },
                escudo_anti_burla: { icon: 'ShieldCheck',   icon_emoji: '🔰', category: 'trust',  rarity_level: 4 },
                guia_local:        { icon: 'MapPin',        icon_emoji: '🗺️', category: 'social', rarity_level: 2 },
            };

            const canonicalSet = new Set<string>(CANONICAL_12);
            return (data || [])
                .filter(b => canonicalSet.has(b.id))
                .map(b => {
                    const meta = badgeMetadata[b.id] || {};
                    return {
                        ...b,
                        icon: b.icon || meta.icon || 'Award',
                        icon_emoji: b.icon_emoji || meta.icon_emoji,
                        category: b.category || meta.category || 'social',
                        rarity_level: b.rarity_level || meta.rarity_level || 1
                    };
                });
        } catch (err) {
            console.error('MIRA: Error fetching all badges:', err);
            return [];
        }
    },

    /**
     * 🛡️ MIRA BADGES BOOTSTRAP V2026.GOLD: Garante que os 12 selos canónicos existem no banco de dados.
     */
    async bootstrapBadges(): Promise<void> {
        const defaultBadges = [
            { id: 'pioneiro',           name: 'Membro Pioneiro',       description: 'Pertence à primeira geração de utilizadores do MIRA',                            icon_emoji: '⭐', category: 'social', rarity_level: 3 },
            { id: 'coracao',            name: 'Coração da Tribo',      description: 'Reputação de ajuda comunitária generosa na tribo MIRA',                         icon_emoji: '❤️', category: 'social', rarity_level: 1 },
            { id: 'curador',            name: 'Curador de Conteúdo',   description: 'Publicou guias informativos de elevadíssima utilidade pública',                  icon_emoji: '🔍', category: 'trust',  rarity_level: 1 },
            { id: 'mestre_docs',        name: 'Mestre dos Documentos', description: 'Preencheu minutas e assistentes documentais com sucesso',                        icon_emoji: '📚', category: 'help',   rarity_level: 2 },
            { id: 'exemplar',           name: 'Cidadão Exemplar',      description: 'Membro altamente ativo nas avaliações de veracidade',                            icon_emoji: '💎', category: 'social', rarity_level: 2 },
            { id: 'mentor_emprego',     name: 'Mentor de Emprego',     description: 'Apoiou candidatos na integração no mercado de trabalho português',               icon_emoji: '🔥', category: 'help',   rarity_level: 3 },
            { id: 'sentinela',          name: 'Sentinela MIRA',        description: 'Atuação constante na manutenção da qualidade da comunidade',                     icon_emoji: '🛡️', category: 'trust',  rarity_level: 2 },
            { id: 'especialista_leis',  name: 'Especialista em Leis',  description: 'Esclareceu legislação de estrangeiros e direito português com rigor',            icon_emoji: '⚖️', category: 'help',   rarity_level: 3 },
            { id: 'verificado',         name: 'Cidadão Verificado',    description: 'Conta com identidade pessoalmente validada pela equipa MIRA',                   icon_emoji: '✅', category: 'trust',  rarity_level: 4 },
            { id: 'voz_autoridade',     name: 'Voz de Autoridade',     description: 'Alcançou 500+ pontos de reputação e autoridade na comunidade',                  icon_emoji: '🎙️', category: 'help',   rarity_level: 3 },
            { id: 'escudo_anti_burla',  name: 'Escudo Anti-Burla',     description: 'Denunciador verificado de esquemas e fraudes de agendamento AIMA',              icon_emoji: '🔰', category: 'trust',  rarity_level: 4 },
            { id: 'guia_local',         name: 'Guia Local',            description: 'Contribuiu com avaliações de serviços locais de apoio ao imigrante',            icon_emoji: '🗺️', category: 'social', rarity_level: 2 },
        ];

        for (const badge of defaultBadges) {
            try {
                const { data: existing } = await supabase
                    .from('badges')
                    .select('id')
                    .eq('id', badge.id)
                    .maybeSingle();

                if (!existing) {
                    await supabase.from('badges').insert([badge]);
                }
            } catch (e) {
                console.warn('MIRA Badge Bootstrap warning:', e);
            }
        }
    },

    /**
     * 🛡️ MIRA RETROACTIVE AWARD: Varre todos os utilizadores e atribui selos com base na reputação atual enviando notificações individuais.
     */
    async retroactivelyAwardBadges(): Promise<number> {
        let totalAwarded = 0;
        try {
            const { data: profiles, error } = await supabase
                .from('profiles')
                .select('id, reputation, is_verified, role');
            
            if (error) throw error;
            if (!profiles) return 0;

            for (const profile of profiles) {
                const rep = profile.reputation || 0;
                const isVerified = profile.is_verified || profile.role === 'admin';
                const newlyAwarded = await this.autoAwardBadges(profile.id, rep, isVerified);
                totalAwarded += newlyAwarded.length;
            }
        } catch (e) {
            console.error('MIRA: retroactivelyAwardBadges error:', e);
        }
        return totalAwarded;
    },

    /**
     * 🛡️ MIRA AUTO-AWARD: Atribui medalhas baseadas em marcos de reputação e envia uma notificação para CADA badge conquistado.
     */
    async autoAwardBadges(userId: string, reputation: number, isVerifiedParam?: boolean): Promise<string[]> {
        if (!userId) return [];

        // 🛡️ VIA 1 (SOBERANA — SERVER-SIDE): Delega ao gateway /api/community (service_role, imune a RLS)
        const serverSync = await this.syncMyBadges(userId, false);
        if (serverSync) {
            serverSync.newlyAwarded.forEach(badgeId => {
                analytics.track('badge_awarded', userId, 'system', { badge_id: badgeId });
            });
            return serverSync.newlyAwarded;
        }
        
        // 🛡️ VIA 2 (FALLBACK CLIENT): Apenas se o gateway estiver indisponível
        const newBadges: string[] = [];
        
        const milestones = [
            { id: 'pioneiro',          threshold: 0,   always: true, name: 'Membro Pioneiro',       icon_emoji: '⭐' },
            { id: 'coracao',           threshold: 10,  name: 'Coração da Tribo',     icon_emoji: '❤️' },
            { id: 'curador',           threshold: 50,  name: 'Curador de Conteúdo',  icon_emoji: '🔍' },
            { id: 'mestre_docs',       threshold: 80,  name: 'Mestre dos Documentos',icon_emoji: '📚' },
            { id: 'exemplar',          threshold: 100, name: 'Cidadão Exemplar',     icon_emoji: '💎' },
            { id: 'mentor_emprego',    threshold: 120, name: 'Mentor de Emprego',    icon_emoji: '🔥' },
            { id: 'sentinela',         threshold: 150, name: 'Sentinela MIRA',       icon_emoji: '🛡️' },
            { id: 'especialista_leis', threshold: 200, name: 'Especialista em Leis', icon_emoji: '⚖️' },
            { id: 'voz_autoridade',    threshold: 500, name: 'Voz de Autoridade',    icon_emoji: '🎙️' },
            { id: 'verificado',        threshold: 0,   name: 'Cidadão Verificado',   icon_emoji: '✅', requireVerified: true },
        ];

        for (const milestone of milestones) {
            let isEligible = false;
            if ((milestone as any).always) {
                isEligible = true;
            } else if (milestone.requireVerified) {
                isEligible = !!isVerifiedParam;
            } else if (reputation >= milestone.threshold) {
                isEligible = true;
            }

            if (!isEligible) continue;

            try {
                // 1. Fast-path de verificação: se o utilizador já possui o selo, ignora imediatamente (O(1))
                const { data: existing } = await supabase
                    .from('user_badges')
                    .select('badge_id')
                    .eq('user_id', userId)
                    .eq('badge_id', milestone.id)
                    .maybeSingle();

                if (existing) {
                    continue; // Já possui: zero operações adicionais, zero notificações
                }

                // 2. Inserção Atómica: a Primary Key (user_id, badge_id) "user_badges_pkey" garante concorrência atómica
                const { data: inserted, error: insertError } = await supabase
                    .from('user_badges')
                    .insert([{ user_id: userId, badge_id: milestone.id }])
                    .select('badge_id')
                    .maybeSingle();

                if (insertError) {
                    const isDuplicate = 
                        insertError.code === '23505' ||
                        insertError.message?.includes('duplicate key') ||
                        insertError.message?.includes('user_badges_pkey');

                    if (isDuplicate) {
                        // Conflito legítimo: outro processo simultâneo já ganhou a corrida e inseriu o selo
                        continue;
                    }
                    console.warn(`MIRA: Erro ao atribuir badge ${milestone.id}:`, insertError.message || insertError);
                    continue;
                }

                // 3. Sucesso Único e Confirmado: este processo é o vencedor legítimo da atribuição
                if (inserted) {
                    newBadges.push(milestone.id);
                    analytics.track('badge_awarded', userId, 'system', { badge_id: milestone.id });

                    // Dispara rigorosamente UMA única notificação de conquista
                    await supabase.from('notifications').insert([{
                        user_id: userId,
                        type: 'social',
                        title: `Selo Conquistado! ${milestone.icon_emoji}`,
                        message: `Parabéns! Conquistaste o selo "${milestone.name}".`,
                        is_read: false,
                        link: '/profile',
                        created_at: new Date().toISOString()
                    }]);
                }
            } catch (e) {
                console.error(`MIRA: Error awarding badge ${milestone.id}:`, e);
            }
        }

        return newBadges;
    }
};
