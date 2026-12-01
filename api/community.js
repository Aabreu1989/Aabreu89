import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

function generateDeterministicUUID(str) {
  const hash = crypto.createHash('md5').update(str).digest('hex');
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-8${hash.slice(17,20)}-${hash.slice(20,32)}`;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// 🏆 MOTOR SERVER-SIDE CANÓNICO DE MEDALHAS (MIRA V2026.GOLD)
const BADGE_MILESTONES = [
  { id: 'pioneiro',          threshold: 0,   always: true, name: 'Membro Pioneiro',       icon_emoji: '⭐' },
  { id: 'coracao',           threshold: 10,  name: 'Coração da Tribo',      icon_emoji: '❤️' },
  { id: 'curador',           threshold: 50,  name: 'Curador de Conteúdo',   icon_emoji: '🔍' },
  { id: 'mestre_docs',       threshold: 80,  name: 'Mestre dos Documentos', icon_emoji: '📚' },
  { id: 'exemplar',          threshold: 100, name: 'Cidadão Exemplar',      icon_emoji: '💎' },
  { id: 'mentor_emprego',    threshold: 120, name: 'Mentor de Emprego',     icon_emoji: '🔥' },
  { id: 'sentinela',         threshold: 150, name: 'Sentinela MIRA',        icon_emoji: '🛡️' },
  { id: 'especialista_leis', threshold: 200, name: 'Especialista em Leis',  icon_emoji: '⚖️' },
  { id: 'voz_autoridade',    threshold: 500, name: 'Voz de Autoridade',     icon_emoji: '🎙️' },
  { id: 'verificado',        threshold: 0,   requireVerified: true, name: 'Cidadão Verificado', icon_emoji: '✅' },
];

async function awardEligibleBadgesServerSide(userId, options = {}) {
  const { checkGuiaLocal = false, silent = false, reputationOverride = null } = options;
  if (!userId) return { newlyAwarded: [], allBadges: [] };

  try {
    const [{ data: profile }, { data: existingRows }] = await Promise.all([
      supabaseAdmin
        .from('profiles')
        .select('id, reputation, is_verified, role')
        .eq('id', userId)
        .maybeSingle(),
      supabaseAdmin
        .from('user_badges')
        .select('badge_id, awarded_at')
        .eq('user_id', userId)
    ]);

    if (!profile) {
      return { newlyAwarded: [], allBadges: existingRows || [] };
    }

    const rep = typeof reputationOverride === 'number'
      ? Math.max(reputationOverride, profile.reputation || 0)
      : (profile.reputation || 0);
    const isVerified = !!(profile.is_verified || profile.role === 'admin');
    const ownedSet = new Set((existingRows || []).map(r => r.badge_id));
    const toAward = [];

    for (const m of BADGE_MILESTONES) {
      if (ownedSet.has(m.id)) continue;
      if (m.always || (m.requireVerified && isVerified) || (!m.requireVerified && !m.always && rep >= m.threshold)) {
        toAward.push(m);
      }
    }

    // 🗺️ Gatilho Guia Local: 3+ serviços consultados ([srv_...]) ou 1+ avaliação ([service_reviewed_...])
    if (checkGuiaLocal && !ownedSet.has('guia_local')) {
      try {
        const [{ count: srvLogsCount }, { count: revLogsCount }] = await Promise.all([
          supabaseAdmin
            .from('reputation_logs')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
            .like('reason', '[srv_%'),
          supabaseAdmin
            .from('reputation_logs')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', userId)
            .like('reason', '[service_reviewed_%')
        ]);

        if ((srvLogsCount || 0) >= 3 || (revLogsCount || 0) >= 1) {
          toAward.push({ id: 'guia_local', name: 'Guia Local', icon_emoji: '🗺️' });
        }
      } catch (glErr) {
        console.warn('⚠️ [MIRA Badges] Aviso ao avaliar guia_local:', glErr?.message || glErr);
      }
    }

    const newlyAwarded = [];
    const nowIso = new Date().toISOString();

    for (const badge of toAward) {
      const { error: insErr } = await supabaseAdmin
        .from('user_badges')
        .insert([{ user_id: userId, badge_id: badge.id }]);

      if (insErr) {
        const isDup = insErr.code === '23505' || insErr.message?.includes('duplicate') || insErr.message?.includes('user_badges_pkey');
        if (!isDup) {
          console.warn(`⚠️ [MIRA Badges] Erro ao gravar badge ${badge.id} para ${userId}:`, insErr.message);
        }
        continue;
      }

      newlyAwarded.push(badge.id);
      ownedSet.add(badge.id);

      if (!silent) {
        try {
          await supabaseAdmin.from('notifications').insert([{
            user_id: userId,
            type: 'social',
            title: `Selo Conquistado! ${badge.icon_emoji}`,
            message: `Parabéns! Conquistaste o selo "${badge.name}".`,
            is_read: false,
            link: '/profile',
            created_at: nowIso
          }]);
        } catch (nErr) {
          console.warn(`⚠️ [MIRA Badges] Aviso ao notificar badge ${badge.id}:`, nErr?.message || nErr);
        }
      }
    }

    const allBadges = [
      ...(existingRows || []),
      ...newlyAwarded.map(id => ({ badge_id: id, awarded_at: nowIso }))
    ];

    return { newlyAwarded, allBadges };
  } catch (err) {
    console.warn('⚠️ [MIRA Badges] Erro em awardEligibleBadgesServerSide:', err?.message || err);
    return { newlyAwarded: [], allBadges: [] };
  }
}

export default async function handler(req, res) {
  const allowedOrigins = ['https://miraimigrante.pt', 'https://www.miraimigrante.pt', 'http://127.0.0.1:3333', 'http://localhost:3333', 'http://localhost:5173'];
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 🛡️ REGRA ZERO: Extrair e Validar JWT de Autorização do Cliente
    const authHeader = req.headers.authorization || req.headers.Authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    let authenticatedUserId = null;
    let authenticatedUserEmail = null;

    if (token) {
      const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
      if (!userError && userData?.user) {
        authenticatedUserId = userData.user.id;
        authenticatedUserEmail = (userData.user.email || '').toLowerCase().trim();
      }
    }

    const { action, reqUserId, reqEmail, userId } = req.body || {};

    // ──────────────────────────────────────────────────────────────────────────
    // 🔒 AUTO-EXCLUSÃO RGPD SOBERANA: EXCLUSIVAMENTE VIA JWT VÁLIDO
    // ──────────────────────────────────────────────────────────────────────────
    if (action === 'delete_self') {
      if (!token) {
        return res.status(401).json({ error: 'Token de autorização Bearer obrigatório para auto-exclusão.' });
      }

      const { data: authData, error: authVerifyErr } = await supabaseAdmin.auth.getUser(token);
      if (authVerifyErr || !authData?.user) {
        return res.status(401).json({ error: 'Sessão inválida ou expirada. Não é possível validar a identidade.' });
      }

      const targetUid = authData.user.id;
      console.log(`🔒 [MIRA RGPD] A executar auto-exclusão controlada do utilizador ${targetUid}`);

      // Passo 1: Purga relacional atómica em PostgreSQL via RPC SECURITY DEFINER.
      // Em caso de falha, o PostgreSQL faz ROLLBACK automático — dados intactos, retry seguro.
      const { error: purgeError } = await supabaseAdmin.rpc('purge_user_account_gdpr', { p_target_uid: targetUid });
      if (purgeError) {
        console.error(`🚨 [MIRA RGPD] Falha na purga relacional (dados intactos): ${purgeError.message}`);
        return res.status(500).json({
          error: 'RGPD purge failed: ' + purgeError.message,
          gdpr_status: 'RELATIONAL_PURGE_FAILED'
        });
      }

      // Passo 2: Eliminação Auth — apenas após sucesso confirmado da purga relacional.
      const { error: authDeleteErr } = await supabaseAdmin.auth.admin.deleteUser(targetUid);
      if (authDeleteErr) {
        // Falha parcial irreversível: dados relacionais já purged (COMMIT), conta Auth subsiste.
        // NÃO banir. NÃO declarar eliminação concluída. HTTP 207 para intervenção manual do operador.
        console.error(`🚨 [MIRA RGPD] Falha ao eliminar Auth após purga relacional (ESTADO PARCIAL): ${authDeleteErr.message}`, { uid: targetUid });
        return res.status(207).json({
          success: false,
          gdpr_status: 'AUTH_DELETE_PENDING',
          message: 'Dados pessoais eliminados da base de dados. A conta de autenticação requer intervenção manual do operador.',
          support_reference: targetUid
        });
      }

      console.log(`✅ [MIRA RGPD] Auto-exclusão completa do utilizador ${targetUid}.`);
      return res.status(200).json({ success: true, gdpr_status: 'COMPLETE', message: 'Conta e dados pessoais eliminados com sucesso.' });
    }

    // 0. LEITURA PÚBLICA DE CONTADORES GLOBAIS AGREGADOS (Sem expor dados privados)
    if (action === 'get_aggregated_votes') {
      const { postIds } = req.body || {};
      if (!Array.isArray(postIds) || postIds.length === 0) {
        return res.status(200).json({ success: true, aggregatedVotes: {} });
      }

      const { data: votesData, error: vErr } = await supabaseAdmin
        .from('post_votes')
        .select('post_id, vote_type')
        .in('post_id', postIds);

      if (vErr) {
        return res.status(500).json({ error: vErr.message });
      }

      const aggregatedVotes = {};
      postIds.forEach(pId => {
        aggregatedVotes[pId] = { trueCount: 0, falseCount: 0, likeCount: 0 };
      });

      (votesData || []).forEach(v => {
        if (!aggregatedVotes[v.post_id]) {
          aggregatedVotes[v.post_id] = { trueCount: 0, falseCount: 0, likeCount: 0 };
        }
        if (v.vote_type === 'true' || v.vote_type === 'useful') {
          aggregatedVotes[v.post_id].trueCount++;
        } else if (v.vote_type === 'fake') {
          aggregatedVotes[v.post_id].falseCount++;
        } else if (v.vote_type === 'like') {
          aggregatedVotes[v.post_id].likeCount++;
        }
      });

      // 🔒 Apenas o utilizador autenticado por JWT válido pode consultar os seus próprios votos/likes
      const targetUserId = authenticatedUserId;
      const userFactVotes = {};
      const userLikes = [];

      if (targetUserId) {
        const { data: uVotes } = await supabaseAdmin
          .from('post_votes')
          .select('post_id, vote_type')
          .eq('user_id', targetUserId)
          .in('post_id', postIds);

        (uVotes || []).forEach(uv => {
          if (uv.vote_type === 'like') {
            userLikes.push(uv.post_id);
          } else if (uv.vote_type === 'true' || uv.vote_type === 'useful') {
            userFactVotes[uv.post_id] = 'true';
          } else if (uv.vote_type === 'fake') {
            userFactVotes[uv.post_id] = 'false';
          }
        });
      }

      return res.status(200).json({ success: true, aggregatedVotes, userFactVotes, userLikes });
    }

    // 🔒 REJEIÇÃO 401 SOBERANA: Exige obrigatoriamente JWT Bearer validado pelo Supabase Auth (Zero IDOR)
    if (!authenticatedUserId) {
      return res.status(401).json({ error: 'Não autorizado: Sessão de utilizador inválida ou expirada. Faça login novamente.' });
    }

    // 0.5. LEITURA CANÓNICA SOBERANA DAS INTERAÇÕES DO UTILIZADOR AUTENTICADO (Imune a RLS do cliente)
    if (action === 'get_my_interactions') {
      const [votesRes, savedRes, commentLikesRes] = await Promise.all([
        supabaseAdmin
          .from('post_votes')
          .select('post_id, vote_type')
          .eq('user_id', authenticatedUserId),
        supabaseAdmin
          .from('saved_posts')
          .select('post_id')
          .eq('user_id', authenticatedUserId),
        supabaseAdmin
          .from('comment_likes')
          .select('comment_id')
          .eq('user_id', authenticatedUserId)
      ]);

      if (votesRes.error) {
        console.error('🚨 [MIRA API Community] Erro ao ler post_votes do utilizador:', votesRes.error.message);
        return res.status(500).json({ error: votesRes.error.message });
      }

      const likedPostIds = [];
      const userVotes = {};

      (votesRes.data || []).forEach(v => {
        const pid = String(v.post_id);
        if (v.vote_type === 'like') {
          likedPostIds.push(pid);
        } else if (v.vote_type === 'true' || v.vote_type === 'useful') {
          userVotes[pid] = 'true';
        } else if (v.vote_type === 'fake') {
          userVotes[pid] = 'false';
        }
      });

      const savedPostIds = !savedRes.error && Array.isArray(savedRes.data)
        ? savedRes.data.map(s => String(s.post_id))
        : [];

      const likedCommentIds = !commentLikesRes.error && Array.isArray(commentLikesRes.data)
        ? commentLikesRes.data.map(c => String(c.comment_id))
        : [];

      return res.status(200).json({
        success: true,
        likedPostIds,
        savedPostIds,
        likedCommentIds,
        userVotes
      });
    }

    // 0.6. SINCRONIZAÇÃO SERVER-SIDE DE MEDALHAS DO UTILIZADOR AUTENTICADO (Pioneiro + Marcos + Guia Local)
    if (action === 'sync_badges') {
      const silent = !!req.body?.silent;
      const result = await awardEligibleBadgesServerSide(authenticatedUserId, {
        checkGuiaLocal: true,
        silent
      });
      return res.status(200).json({
        success: true,
        newlyAwarded: result.newlyAwarded,
        badges: result.allBadges
      });
    }

    // 1. CREATE POST
    if (action === 'create_post') {
      const { title, content, category, mediaUrl } = req.body || {};
      if (!content || !content.trim()) {
        return res.status(400).json({ error: 'Conteúdo do post é obrigatório.' });
      }

      const newPostPayload = {
        author_id: authenticatedUserId,
        title: title || 'Nova Partilha',
        content: content.trim(),
        category: category || 'Geral',
        media_url: mediaUrl || null,
        created_at: new Date().toISOString()
      };

      const { data: insertedPost, error: postErr } = await supabaseAdmin
        .from('posts')
        .insert(newPostPayload)
        .select()
        .single();

      if (postErr) {
        return res.status(500).json({ error: postErr.message });
      }

      return res.status(200).json({ success: true, post: insertedPost });
    }

    // 2. DELETE POST (ADMIN OU AUTOR)
    if (action === 'delete_post') {
      const { postId } = req.body || {};
      if (!postId) return res.status(400).json({ error: 'postId é obrigatório.' });

      const { data: postCheck } = await supabaseAdmin.from('posts').select('id, author_id').eq('id', postId).maybeSingle();
      const isAdmin = (authenticatedUserEmail || '').toLowerCase().trim() === 'amandasabreu89@gmail.com';
      if (postCheck && postCheck.author_id !== authenticatedUserId && !isAdmin) {
        return res.status(403).json({ error: 'Apenas o autor ou admin podem eliminar esta publicação.' });
      }

      // Deletar comentários, votos e salvamentos associados
      await supabaseAdmin.from('comments').delete().eq('post_id', postId);
      await supabaseAdmin.from('post_votes').delete().eq('post_id', postId);
      await supabaseAdmin.from('saved_posts').delete().eq('post_id', postId);
      const { error: delErr } = await supabaseAdmin.from('posts').delete().eq('id', postId);
      if (delErr) return res.status(500).json({ error: delErr.message });

      return res.status(200).json({ success: true, postId });
    }

    // 2.1 DELETE COMMENT (ADMIN OU AUTOR COM VALIDAÇÃO DE SESSÃO REAL)
    if (action === 'delete_comment') {
      const { commentId } = req.body || {};
      if (!commentId) return res.status(400).json({ error: 'commentId é obrigatório.' });

      const { data: commentCheck } = await supabaseAdmin.from('comments').select('id, author_id, post_id').eq('id', commentId).maybeSingle();
      
      let isAdmin = (authenticatedUserEmail || '').toLowerCase().trim() === 'amandasabreu89@gmail.com';
      if (!isAdmin && authenticatedUserId) {
        const { data: prof } = await supabaseAdmin.from('profiles').select('role, email').eq('id', authenticatedUserId).maybeSingle();
        if (prof?.role === 'admin' || (prof?.email || '').toLowerCase().trim() === 'amandasabreu89@gmail.com') {
          isAdmin = true;
        }
      }

      if (commentCheck && commentCheck.author_id !== authenticatedUserId && !isAdmin) {
        return res.status(403).json({ error: 'Apenas o autor do comentário ou admin podem eliminar este comentário.' });
      }

      // Deletar respostas primeiro se houver
      await supabaseAdmin.from('comments').delete().eq('parent_id', commentId);
      // Deletar curtidas do comentário
      await supabaseAdmin.from('comment_likes').delete().eq('comment_id', commentId);
      // Deletar o comentário
      const { error: delComErr } = await supabaseAdmin.from('comments').delete().eq('id', commentId);
      if (delComErr) return res.status(500).json({ error: delComErr.message });

      return res.status(200).json({ success: true, commentId });
    }

    // 2.2 VERIFY / UNVERIFY POST (ADMIN ONLY COM VALIDAÇÃO SOBERANA)
    if (action === 'verify_post') {
      const { postId, isVerified } = req.body || {};
      if (!postId) return res.status(400).json({ error: 'postId é obrigatório.' });

      const adminEmails = [
        'amandasabreu89@gmail.com',
        'mira.app@hotmail.com',
        'amandajhonnes@yahoo.com.br'
      ];

      const adminUserIds = [
        '00000000-0000-0000-0000-000000000001',
        '775fb10a-78cd-4753-938d-dea75fddd77a',
        'bc16353e-67ae-4ff5-a6aa-bc4d8f62af08',
        'dea69de1-0ed4-44dc-9699-0544e6f39ed8',
        '99b0f5c9-dc81-453b-a60d-e63b6c591ee3',
        '8efd79c9-b4f1-4ae2-adbd-3c192b309642',
        '0d648290-0cda-4684-a32e-7f8de68e87af',
        '70b7679d-b809-48df-b7c7-bf0906e4caf5'
      ];

      let isAdmin = false;
      if (authenticatedUserEmail && adminEmails.includes(authenticatedUserEmail.toLowerCase().trim())) {
        isAdmin = true;
      }
      if (authenticatedUserId && adminUserIds.includes(authenticatedUserId)) {
        isAdmin = true;
      }

      if (!isAdmin && authenticatedUserId) {
        const { data: prof } = await supabaseAdmin.from('profiles').select('role, email').eq('id', authenticatedUserId).maybeSingle();
        if (prof?.role === 'admin' || prof?.role === 'ceo' || (prof?.email && adminEmails.includes(prof.email.toLowerCase().trim()))) {
          isAdmin = true;
        }
      }

      if (!isAdmin) {
        return res.status(403).json({ error: 'Apenas administradores homologados podem verificar publicações.' });
      }

      const { data: updatedPost, error: upErr } = await supabaseAdmin
        .from('posts')
        .update({ is_verified: !!isVerified })
        .eq('id', postId)
        .select()
        .single();

      if (upErr) return res.status(500).json({ error: upErr.message });

      return res.status(200).json({ success: true, post: updatedPost, isVerified: !!isVerified });
    }

    // 3. VOTE (LIKE / TRUE / FAKE) ON POST_VOTES COM SEPARAÇÃO DE FACT-CHECK E LIKE
    if (action === 'vote') {
      const { postId, voteType, intent } = req.body || {};
      if (!postId || !voteType) return res.status(400).json({ error: 'postId e voteType são obrigatórios.' });

      if (!authenticatedUserId) {
        return res.status(401).json({ error: 'Autenticação necessária para registrar voto/like.' });
      }

      const normalizedVoteType = voteType === 'useful' ? 'true' : voteType;
      if (!['like', 'true', 'fake'].includes(normalizedVoteType)) {
        return res.status(400).json({ error: 'voteType inválido. Permitidos: like, true, fake.' });
      }

      const normalizedIntent = intent === 'add' || intent === 'remove' ? intent : null;
      let voteActionResult = 'added';

      if (normalizedVoteType === 'like') {
        const { data: existingLike, error: fetchLikeErr } = await supabaseAdmin
          .from('post_votes')
          .select('id, vote_type')
          .eq('post_id', postId)
          .eq('user_id', authenticatedUserId)
          .eq('vote_type', 'like')
          .maybeSingle();

        if (fetchLikeErr) {
          console.error("🚨 [MIRA API Community] Erro ao consultar like existente:", fetchLikeErr.message);
          return res.status(500).json({ error: fetchLikeErr.message });
        }

        if (normalizedIntent === 'remove') {
          if (existingLike) {
            const { error: delErr } = await supabaseAdmin
              .from('post_votes')
              .delete()
              .eq('id', existingLike.id);

            if (delErr) {
              console.error("🚨 [MIRA API Community] Erro ao remover like:", delErr.message);
              return res.status(500).json({ error: delErr.message });
            }
          }
          voteActionResult = 'removed';
        } else if (normalizedIntent === 'add') {
          if (existingLike) {
            // Idempotente: já existe no banco, NÃO apagar
            voteActionResult = 'added';
          } else {
            const { error: insertErr } = await supabaseAdmin
              .from('post_votes')
              .insert({
                post_id: postId,
                user_id: authenticatedUserId,
                vote_type: 'like'
              });

            if (insertErr) {
              if (insertErr.code === '23505' || insertErr.message?.includes('unique')) {
                // Concorrência de clique duplo com intent='add': manter curtido
                voteActionResult = 'added';
              } else {
                console.error("🚨 [MIRA API Community] Erro ao gravar post_vote like:", insertErr.message);
                return res.status(500).json({ error: insertErr.message });
              }
            } else {
              voteActionResult = 'added';
            }
          }
        } else if (existingLike) {
          const { error: delErr } = await supabaseAdmin
            .from('post_votes')
            .delete()
            .eq('id', existingLike.id);

          if (delErr) {
            console.error("🚨 [MIRA API Community] Erro ao remover like:", delErr.message);
            return res.status(500).json({ error: delErr.message });
          }
          voteActionResult = 'removed';
        } else {
          const { error: insertErr } = await supabaseAdmin
            .from('post_votes')
            .insert({
              post_id: postId,
              user_id: authenticatedUserId,
              vote_type: 'like'
            });

          if (insertErr) {
            if (insertErr.code === '23505' || insertErr.message?.includes('unique')) {
              // 🛡️ TRATAMENTO DE CONCORRÊNCIA: Reavaliar estado real antes de qualquer ação
              const { data: recheckLike } = await supabaseAdmin
                .from('post_votes')
                .select('id')
                .eq('post_id', postId)
                .eq('user_id', authenticatedUserId)
                .eq('vote_type', 'like')
                .maybeSingle();

              if (recheckLike) {
                await supabaseAdmin.from('post_votes').delete().eq('id', recheckLike.id);
                voteActionResult = 'removed';
              } else {
                return res.status(500).json({ error: insertErr.message });
              }
            } else {
              console.error("🚨 [MIRA API Community] Erro ao gravar post_vote like:", insertErr.message);
              return res.status(500).json({ error: insertErr.message });
            }
          } else {
            voteActionResult = 'added';
          }
        }
      } else {
        // Fact-check votes ('true' ou 'fake')
        const { data: existingFactVotes, error: fetchFactErr } = await supabaseAdmin
          .from('post_votes')
          .select('id, vote_type')
          .eq('post_id', postId)
          .eq('user_id', authenticatedUserId)
          .in('vote_type', ['true', 'fake', 'useful']);

        if (fetchFactErr) {
          console.error("🚨 [MIRA API Community] Erro ao consultar voto de facto existente:", fetchFactErr.message);
          return res.status(500).json({ error: fetchFactErr.message });
        }

        const existingFactVote = existingFactVotes && existingFactVotes.length > 0 ? existingFactVotes[0] : null;

        if (normalizedIntent === 'remove') {
          if (existingFactVotes && existingFactVotes.length > 0) {
            const idsToDelete = existingFactVotes.map(v => v.id);
            const { error: delFactErr } = await supabaseAdmin
              .from('post_votes')
              .delete()
              .in('id', idsToDelete);

            if (delFactErr) {
              console.error("🚨 [MIRA API Community] Erro ao remover voto de facto:", delFactErr.message);
              return res.status(500).json({ error: delFactErr.message });
            }
          }
          voteActionResult = 'removed';
        } else if (existingFactVote) {
          const currentType = existingFactVote.vote_type === 'useful' ? 'true' : existingFactVote.vote_type;
          if (currentType === normalizedVoteType) {
            if (normalizedIntent === 'add') {
              // Idempotente: manter voto igual sem apagar
              voteActionResult = 'added';
            } else {
              // Clicou no mesmo (modo toggle legado): remover voto
              const { error: delFactErr } = await supabaseAdmin
                .from('post_votes')
                .delete()
                .eq('id', existingFactVote.id);

              if (delFactErr) {
                console.error("🚨 [MIRA API Community] Erro ao remover voto de facto:", delFactErr.message);
                return res.status(500).json({ error: delFactErr.message });
              }
              voteActionResult = 'removed';
            }
          } else {
            // Clicou no oposto (ex: TRUE -> FAKE): alternar voto
            const { error: updateFactErr } = await supabaseAdmin
              .from('post_votes')
              .update({ vote_type: normalizedVoteType })
              .eq('id', existingFactVote.id);

            if (updateFactErr) {
              console.error("🚨 [MIRA API Community] Erro ao alternar voto de facto:", updateFactErr.message);
              return res.status(500).json({ error: updateFactErr.message });
            }
            voteActionResult = 'switched';
          }
        } else {
          // Novo voto
          const { error: insertFactErr } = await supabaseAdmin
            .from('post_votes')
            .insert({
              post_id: postId,
              user_id: authenticatedUserId,
              vote_type: normalizedVoteType
            });

          if (insertFactErr) {
            if (insertFactErr.code === '23505' || insertFactErr.message?.includes('unique')) {
              // 🛡️ Concorrência: Reavaliar estado real
              const { data: recheckFact } = await supabaseAdmin
                .from('post_votes')
                .select('id, vote_type')
                .eq('post_id', postId)
                .eq('user_id', authenticatedUserId)
                .in('vote_type', ['true', 'fake', 'useful'])
                .maybeSingle();

              if (recheckFact) {
                const recheckType = recheckFact.vote_type === 'useful' ? 'true' : recheckFact.vote_type;
                if (normalizedIntent === 'add') {
                  if (recheckType === normalizedVoteType) {
                    voteActionResult = 'added';
                  } else {
                    await supabaseAdmin.from('post_votes').update({ vote_type: normalizedVoteType }).eq('id', recheckFact.id);
                    voteActionResult = 'switched';
                  }
                } else if (recheckType === normalizedVoteType) {
                  await supabaseAdmin.from('post_votes').delete().eq('id', recheckFact.id);
                  voteActionResult = 'removed';
                } else {
                  return res.status(500).json({ error: insertFactErr.message });
                }
              } else {
                return res.status(500).json({ error: insertFactErr.message });
              }
            } else {
              console.error("🚨 [MIRA API Community] Erro ao gravar post_vote fact:", insertFactErr.message);
              return res.status(500).json({ error: insertFactErr.message });
            }
          } else {
            voteActionResult = 'added';
          }
        }
      }

      // 🛡️ GAMIFICAÇÃO SOBERANA, ATÓMICA E IDEMPOTENTE (ETAPA 3F-B.3)
      let pointsEarned = 0;
      let newReputation = null;

      if (voteActionResult === 'added' && normalizedVoteType === 'like') {
        try {
          const givenKey = `like_given:post:${postId}:user:${authenticatedUserId}`;
          const { data: existingGivenLog } = await supabaseAdmin
            .from('reputation_logs')
            .select('id')
            .eq('reason', givenKey)
            .maybeSingle();

          if (!existingGivenLog) {
            const { data: rep } = await supabaseAdmin.rpc('increment_reputation', {
              target_user_id: authenticatedUserId,
              amount: 1
            });
            await supabaseAdmin.from('reputation_logs').insert([{
              user_id: authenticatedUserId,
              amount: 1,
              reason: givenKey
            }]);
            pointsEarned = 1;
            newReputation = rep;
            await awardEligibleBadgesServerSide(authenticatedUserId, { reputationOverride: rep });
          }

          // Reconhecimento ao Autor do Post (+2 pts)
          const { data: targetPost } = await supabaseAdmin.from('posts').select('author_id').eq('id', postId).maybeSingle();
          if (targetPost && targetPost.author_id && targetPost.author_id !== authenticatedUserId) {
            const receivedKey = `like_received:post:${postId}:from:${authenticatedUserId}`;
            const { data: existingRecLog } = await supabaseAdmin
              .from('reputation_logs')
              .select('id')
              .eq('reason', receivedKey)
              .maybeSingle();

            if (!existingRecLog) {
              const { data: authorRep } = await supabaseAdmin.rpc('increment_reputation', {
                target_user_id: targetPost.author_id,
                amount: 2
              });
              await supabaseAdmin.from('reputation_logs').insert([{
                user_id: targetPost.author_id,
                amount: 2,
                reason: receivedKey
              }]);
              await awardEligibleBadgesServerSide(targetPost.author_id, { reputationOverride: authorRep });
            }
          }
        } catch (e) {
          console.warn('⚠️ [MIRA API Community] Erro na gamificação de post_like:', e);
        }
      } else if (voteActionResult !== 'removed' && (normalizedVoteType === 'true' || normalizedVoteType === 'fake')) {
        const actionKey = normalizedVoteType === 'true' ? 'vote_true' : 'vote_fake';

        // Invocação transacional atómica via RPC executada como service_role
        const { data: gResult, error: gError } = await supabaseAdmin.rpc('grant_idempotent_vote_reputation', {
          target_user_id: authenticatedUserId,
          p_action_key: actionKey,
          p_entity_id: postId
        });

        if (!gError && gResult) {
          if (gResult.earned === true) {
            pointsEarned = gResult.amount || 3;
            newReputation = gResult.reputation;
            await awardEligibleBadgesServerSide(authenticatedUserId, { reputationOverride: newReputation });
          } else {
            pointsEarned = 0;
            newReputation = gResult.reputation || null;
          }
        } else if (gError) {
          console.warn('⚠️ [MIRA API Community] Aviso ao invocar RPC de gamificação:', gError.message);
        }

        // 🔰 GATILHO SERVER-SIDE SOBERANO: ESCUDO ANTI-BURLA (5+ votos fake/denúncias confirmadas)
        if (normalizedVoteType === 'fake') {
          try {
            const { count: fakeVotesCount } = await supabaseAdmin
              .from('post_votes')
              .select('*', { count: 'exact', head: true })
              .eq('user_id', authenticatedUserId)
              .eq('vote_type', 'fake');

            if ((fakeVotesCount || 0) >= 5) {
              const { data: existingBadge } = await supabaseAdmin
                .from('user_badges')
                .select('badge_id')
                .eq('user_id', authenticatedUserId)
                .eq('badge_id', 'escudo_anti_burla')
                .maybeSingle();

              if (!existingBadge) {
                await supabaseAdmin
                  .from('user_badges')
                  .insert([{ user_id: authenticatedUserId, badge_id: 'escudo_anti_burla' }]);

                await supabaseAdmin.from('notifications').insert([{
                  user_id: authenticatedUserId,
                  type: 'social',
                  title: 'Selo Conquistado! 🔰',
                  message: 'Parabéns! Conquistaste o selo "Escudo Anti-Burla" por combater fraudes na comunidade.',
                  is_read: false,
                  link: '/profile',
                  created_at: new Date().toISOString()
                }]);
              }
            }
          } catch (e) {
            console.warn('⚠️ [MIRA API Community] Erro ao verificar badge escudo_anti_burla:', e);
          }
        }
      }

      // 🛡️ Estado canónico pós-mutação para reconciliação atómica no cliente
      let isLiked = normalizedVoteType === 'like' ? voteActionResult !== 'removed' : undefined;
      let userVote = normalizedVoteType !== 'like'
        ? (voteActionResult === 'removed' ? null : (normalizedVoteType === 'fake' ? 'false' : 'true'))
        : undefined;
      let dynamicLikes;
      let usefulVotes;
      let fakeVotes;

      try {
        const [{ data: postVotesAfter }, { data: postBaseRow }] = await Promise.all([
          supabaseAdmin
            .from('post_votes')
            .select('user_id, vote_type')
            .eq('post_id', postId),
          supabaseAdmin
            .from('posts')
            .select('likes, likes_count')
            .eq('id', postId)
            .maybeSingle()
        ]);

        if (Array.isArray(postVotesAfter)) {
          let likeCount = 0;
          let trueCount = 0;
          let falseCount = 0;
          let userHasLike = false;
          let userCurrentFact = null;

          postVotesAfter.forEach(v => {
            if (v.vote_type === 'like') {
              likeCount++;
              if (v.user_id === authenticatedUserId) userHasLike = true;
            } else if (v.vote_type === 'true' || v.vote_type === 'useful') {
              trueCount++;
              if (v.user_id === authenticatedUserId) userCurrentFact = 'true';
            } else if (v.vote_type === 'fake') {
              falseCount++;
              if (v.user_id === authenticatedUserId) userCurrentFact = 'false';
            }
          });

          const baseLikes = postBaseRow?.likes ?? postBaseRow?.likes_count ?? 0;
          dynamicLikes = baseLikes + likeCount;
          usefulVotes = trueCount;
          fakeVotes = falseCount;
          isLiked = userHasLike;
          userVote = userCurrentFact;
        }
      } catch (reconcileErr) {
        console.warn('⚠️ [MIRA API Community] Aviso ao ler contadores pós-voto:', reconcileErr?.message || reconcileErr);
      }

      return res.status(200).json({
        success: true,
        action: voteActionResult,
        isLiked,
        userVote,
        totalLikes: dynamicLikes,
        usefulVotes,
        fakeVotes,
        pointsEarned,
        reputation: newReputation
      });
    }

    // 4. TOGGLE SAVE POST (SAVED_POSTS)
    if (action === 'toggle_save') {
      const { postId, isRemoving } = req.body || {};
      if (!postId) return res.status(400).json({ error: 'postId é obrigatório.' });

      if (isRemoving) {
        const { error: delSaveErr } = await supabaseAdmin.from('saved_posts').delete().eq('post_id', postId).eq('user_id', authenticatedUserId);
        if (delSaveErr) return res.status(500).json({ error: delSaveErr.message });
        return res.status(200).json({ success: true, action: 'removed', isSaved: false });
      } else {
        const { error: saveErr } = await supabaseAdmin.from('saved_posts').insert({
          post_id: postId,
          user_id: authenticatedUserId
        });
        if (saveErr && (saveErr.code === '23505' || saveErr.message?.includes('unique'))) {
          // Idempotente: já está guardado, NÃO remover por engano
          return res.status(200).json({ success: true, action: 'added', isSaved: true });
        } else if (saveErr) {
          return res.status(500).json({ error: saveErr.message });
        }
        return res.status(200).json({ success: true, action: 'added', isSaved: true });
      }
    }

    // 5. CREATE COMMENT
    if (action === 'create_comment') {
      const { postId, content, parentId } = req.body || {};
      if (!postId || !content || !content.trim()) {
        return res.status(400).json({ error: 'postId e content são obrigatórios.' });
      }

      const { data: newComment, error: commentErr } = await supabaseAdmin
        .from('comments')
        .insert({
          post_id: postId,
          author_id: authenticatedUserId,
          content: content.trim(),
          parent_id: parentId || null
        })
        .select(`
          *,
          profiles!comments_author_id_fkey ( id, name, avatar_url, role, is_verified )
        `)
        .single();

      if (commentErr) return res.status(500).json({ error: commentErr.message });

      const prof = newComment.profiles || {};
      const enrichedComment = {
        ...newComment,
        author_name: prof.name || 'Membro',
        author_avatar: prof.avatar_url || ''
      };

      // 🔔 DOMÍNIO 11: DISPARO DE NOTIFICAÇÃO SOCIAL SOBERANA (EFEITO SECUNDÁRIO TOLERANTE A FALHAS)
      try {
        let targetRecipientId = null;
        let notifTitle = '';
        let notifMessage = '';
        const rawText = content.trim();
        const contentSnippet = rawText.length > 60 ? rawText.substring(0, 57) + '...' : rawText;
        const authorDisplayName = prof.name || 'Membro da Comunidade';

        if (parentId) {
          // Cenário B: Resposta a Comentário Existente
          const { data: parentComment } = await supabaseAdmin
            .from('comments')
            .select('author_id')
            .eq('id', parentId)
            .maybeSingle();

          if (parentComment && parentComment.author_id) {
            targetRecipientId = parentComment.author_id;
            notifTitle = '💬 Nova Resposta ao teu Comentário';
            notifMessage = `${authorDisplayName} respondeu: "${contentSnippet}"`;
          }
        } else {
          // Cenário A: Comentário Direto em Publicação
          const { data: targetPost } = await supabaseAdmin
            .from('posts')
            .select('author_id')
            .eq('id', postId)
            .maybeSingle();

          if (targetPost && targetPost.author_id) {
            targetRecipientId = targetPost.author_id;
            notifTitle = '💬 Novo Comentário no teu Post';
            notifMessage = `${authorDisplayName} comentou: "${contentSnippet}"`;
          }
        }

        // Trava de Auto-Spam: Não notificar o próprio autor da ação
        if (targetRecipientId && targetRecipientId !== authenticatedUserId) {
          await supabaseAdmin.from('notifications').insert([{
            user_id: targetRecipientId,
            type: 'social',
            title: notifTitle,
            message: notifMessage,
            link: `/community?post=${postId}&comment=${newComment.id}`,
            is_read: false,
            created_at: new Date().toISOString()
          }]);
          console.log(`🔔 [MIRA Notifications] Notificação social enviada para ${targetRecipientId}`);
        }
      } catch (notifErr) {
        console.warn('⚠️ [MIRA Notifications] Aviso ao gerar notificação social:', notifErr);
      }

      return res.status(200).json({ success: true, comment: enrichedComment });
    }

    // 6. TOGGLE COMMENT LIKE (COMMENT_LIKES)
    if (action === 'toggle_comment_like') {
      const { commentId, isRemoving } = req.body || {};
      if (!commentId) return res.status(400).json({ error: 'commentId é obrigatório.' });

      let likeAction = 'added';
      if (isRemoving) {
        const { error: delLikeErr } = await supabaseAdmin.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', authenticatedUserId);
        if (delLikeErr) return res.status(500).json({ error: delLikeErr.message });
        likeAction = 'removed';
      } else {
        const { error: likeErr } = await supabaseAdmin.from('comment_likes').insert({
          comment_id: commentId,
          user_id: authenticatedUserId
        });
        if (likeErr && (likeErr.code === '23505' || likeErr.message?.includes('unique'))) {
          // Idempotente: já está curtido, NÃO apagar em clique duplo
          likeAction = 'added';
        } else if (likeErr) {
          return res.status(500).json({ error: likeErr.message });
        }
      }

      // Sincronizar contador global likes_count na tabela comments
      const { count: currentLikesCount } = await supabaseAdmin
        .from('comment_likes')
        .select('*', { count: 'exact', head: true })
        .eq('comment_id', commentId);

      await supabaseAdmin
        .from('comments')
        .update({ likes_count: currentLikesCount || 0 })
        .eq('id', commentId);

      // 🛡️ GAMIFICAÇÃO SOBERANA & IDEMPOTENTE PARA LIKES DE COMENTÁRIO
      if (likeAction === 'added' && authenticatedUserId) {
        try {
          const givenKey = `like_given:comment:${commentId}:user:${authenticatedUserId}`;
          const { data: existingGivenLog } = await supabaseAdmin
            .from('reputation_logs')
            .select('id')
            .eq('reason', givenKey)
            .maybeSingle();

          if (!existingGivenLog) {
            const { data: likerRep } = await supabaseAdmin.rpc('increment_reputation', {
              target_user_id: authenticatedUserId,
              amount: 1
            });
            await supabaseAdmin.from('reputation_logs').insert([{
              user_id: authenticatedUserId,
              amount: 1,
              reason: givenKey
            }]);
            await awardEligibleBadgesServerSide(authenticatedUserId, { reputationOverride: likerRep });
          }

          // Reconhecimento ao Autor do Comentário (+2 pts)
          const { data: targetComment } = await supabaseAdmin.from('comments').select('author_id').eq('id', commentId).maybeSingle();
          if (targetComment && targetComment.author_id && targetComment.author_id !== authenticatedUserId) {
            const receivedKey = `like_received:comment:${commentId}:from:${authenticatedUserId}`;
            const { data: existingRecLog } = await supabaseAdmin
              .from('reputation_logs')
              .select('id')
              .eq('reason', receivedKey)
              .maybeSingle();

            if (!existingRecLog) {
              const { data: cAuthorRep } = await supabaseAdmin.rpc('increment_reputation', {
                target_user_id: targetComment.author_id,
                amount: 2
              });
              await supabaseAdmin.from('reputation_logs').insert([{
                user_id: targetComment.author_id,
                amount: 2,
                reason: receivedKey
              }]);
              await awardEligibleBadgesServerSide(targetComment.author_id, { reputationOverride: cAuthorRep });
            }
          }
        } catch (e) {
          console.warn('⚠️ [MIRA API Community] Erro na gamificação de comment_like:', e);
        }
      }

      return res.status(200).json({ success: true, action: likeAction, likesCount: currentLikesCount || 0 });
    }

    // 7. REPORT (REPORTS)
    if (action === 'report') {
      const { postId, commentId, targetAuthorId, targetUserId, reason } = req.body || {};
      if (!postId && !commentId) {
        return res.status(400).json({ error: 'postId ou commentId é obrigatório.' });
      }

      const reportPayload = {
        reporter_id: authenticatedUserId,
        target_user_id: targetAuthorId || targetUserId || null,
        reason: reason || 'Denúncia de Conteúdo',
        status: 'pending',
        created_at: new Date().toISOString()
      };

      if (commentId) {
        reportPayload.comment_id = commentId;
      }
      if (postId) {
        reportPayload.post_id = postId;
      }

      const { data: repData, error: repErr } = await supabaseAdmin.from('reports').insert(reportPayload).select().single();
      if (repErr) return res.status(500).json({ error: repErr.message });

      return res.status(200).json({ success: true, report: repData });
    }

    // 8. FOLLOW / UNFOLLOW (USER_FOLLOWS)
    if (action === 'follow' || action === 'unfollow') {
      const { targetUserId } = req.body || {};
      if (!targetUserId) return res.status(400).json({ error: 'targetUserId é obrigatório.' });

      if (!authenticatedUserId) {
        return res.status(401).json({ error: 'Autenticação necessária para seguir/deixar de seguir.' });
      }

      if (targetUserId === authenticatedUserId) {
        return res.status(400).json({ error: 'Não é permitido seguir o seu próprio perfil.' });
      }

      if (action === 'unfollow') {
        const { error: delErr } = await supabaseAdmin
          .from('user_follows')
          .delete()
          .eq('follower_id', authenticatedUserId)
          .eq('following_id', targetUserId);

        if (delErr) {
          console.error("🚨 [MIRA API Community] Erro ao remover follow:", delErr.message);
          return res.status(500).json({ error: delErr.message });
        }
        return res.status(200).json({ success: true, action: 'unfollowed' });
      } else {
        const { error: insertErr } = await supabaseAdmin
          .from('user_follows')
          .insert({
            follower_id: authenticatedUserId,
            following_id: targetUserId
          });

        if (insertErr) {
          if (insertErr.code === '23505' || insertErr.message?.includes('duplicate') || insertErr.message?.includes('unique')) {
            return res.status(200).json({ success: true, action: 'already_followed' });
          }
          console.error("🚨 [MIRA API Community] Erro ao gravar follow:", insertErr.message);
          return res.status(500).json({ error: insertErr.message });
        }
        return res.status(200).json({ success: true, action: 'followed' });
      }
    }

    // 9. EARN POINTS (GAMIFICATION ENGINE SOBERANO)
    if (action === 'earn_points') {
      const { actionKey: rawActionKey, reason, entityId } = req.body || {};
      if (!rawActionKey) {
        return res.status(400).json({ error: 'actionKey é obrigatório.' });
      }

      // 🛡️ Normalização defensiva de chaves legadas/legíveis para chaves canónicas
      const LEGACY_ACTION_MAP = {
        'Publicação de Post': 'publish_post',
        'Comentário em Post': 'add_comment',
        'Seguir Utilizador': 'follow_user',
        'Aprendizagem': 'course_accessed',
        'Documentos': 'document_generated',
        'Comunidade': 'publish_post',
        'Verificação CEO': 'curate_guide',
        'Avaliação de Serviço Local': 'service_reviewed'
      };
      const actionKey = LEGACY_ACTION_MAP[rawActionKey] || rawActionKey;

      const DEFAULT_RULES = {
        publish_post: 10,
        add_comment: 5,
        like_given: 1,
        like_received: 2,
        vote_true: 3,
        vote_fake: 3,
        follow_user: 2,
        report_content: 1,
        curate_guide: 15,
        // 🚀 REGRAS CANÓNICAS CROSS-MODULE (2026)
        simulator_completed: 10,
        job_viewed: 5,
        service_viewed: 10,
        service_reviewed: 15,
        course_accessed: 10,
        document_generated: 50,
        chat_daily_query: 5
      };

      let amount = DEFAULT_RULES[actionKey];

      try {
        const { data: ruleData } = await supabaseAdmin
          .from('gamification_rules')
          .select('points')
          .eq('action_key', actionKey)
          .maybeSingle();

        if (ruleData && typeof ruleData.points === 'number') {
          amount = ruleData.points;
        }
      } catch (e) {
        // Tabela gamification_rules ainda em migração
      }

      if (typeof amount !== 'number') {
        return res.status(400).json({ error: 'Ação de gamificação inválida ou não reconhecida.' });
      }

      // 🕒 Timezone canónico soberano de governança (Europe/Lisbon)
      const lisbonDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Lisbon',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());

      // 🛡️ Construção da chave canónica de deduplicação (Anti-Farming)
      let dedupKey = null;
      let reasonText = reason || `Ação: ${actionKey}`;

      if (actionKey === 'chat_daily_query') {
        dedupKey = `chat_daily_${lisbonDate}`;
        reasonText = reason || 'Primeira Consulta Diária MIRA Chat';
      } else if (actionKey === 'simulator_completed') {
        const canonicalTab = typeof entityId === 'string' && entityId.trim() ? entityId.trim() : 'salary';
        dedupKey = `sim_${canonicalTab}_${lisbonDate}`;
        reasonText = reason || `Simulação Concluída: ${canonicalTab}`;
      } else if (actionKey === 'job_viewed') {
        if (!entityId || typeof entityId !== 'string') {
          return res.status(400).json({ error: 'entityId (job_id canónico) é obrigatório para job_viewed.' });
        }
        dedupKey = `job_${entityId.trim()}`;
        reasonText = reason || `Consulta de Vaga: ${entityId.trim()}`;
      } else if (actionKey === 'service_viewed') {
        if (!entityId || typeof entityId !== 'string') {
          return res.status(400).json({ error: 'entityId (service_id canónico) é obrigatório para service_viewed.' });
        }
        dedupKey = `srv_${entityId.trim()}`;
        reasonText = reason || `Consulta de Serviço: ${entityId.trim()}`;
      } else if (actionKey === 'course_accessed' && typeof entityId === 'string' && entityId.trim()) {
        dedupKey = `course_${entityId.trim()}_${lisbonDate}`;
        reasonText = reason || `Curso Acedido: ${entityId.trim()}`;
      } else if (actionKey === 'document_generated' && typeof entityId === 'string' && entityId.trim()) {
        dedupKey = `doc_${entityId.trim()}_${lisbonDate}`;
        reasonText = reason || `Documento Gerado: ${entityId.trim()}`;
      } else if (entityId) {
        dedupKey = `${actionKey}_${String(entityId).trim()}`;
      }

      const shouldCheckGuiaLocal = actionKey === 'service_viewed' || actionKey === 'service_reviewed';

      // 🛡️ ATOMICIDADE REAL NO BANCO: Inserção prévia com Primary Key determinística
      if (dedupKey) {
        const eventUUID = generateDeterministicUUID(`mira_xp_${authenticatedUserId}_${dedupKey}`);
        const finalReason = `[${dedupKey}] ${reasonText}`;

        // 1. Inserção atómica prévia no banco como lock exclusivo e reserva de unicidade
        const { error: insErr } = await supabaseAdmin
          .from('reputation_logs')
          .insert([{
            id: eventUUID,
            user_id: authenticatedUserId,
            amount: amount,
            reason: finalReason
          }]);

        if (insErr) {
          // Código 23505 = duplicate key (chave já reservada/concedida por requisição prévia ou concorrente)
          if (insErr.code === '23505' || (insErr.message && (insErr.message.includes('duplicate key') || insErr.message.includes('unique constraint')))) {
            const { data: currentProfile } = await supabaseAdmin
              .from('profiles')
              .select('reputation')
              .eq('id', authenticatedUserId)
              .maybeSingle();

            const badgeRes = await awardEligibleBadgesServerSide(authenticatedUserId, {
              checkGuiaLocal: shouldCheckGuiaLocal,
              reputationOverride: currentProfile?.reputation || 0
            });

            return res.status(200).json({
              success: true,
              alreadyAwarded: true,
              pointsEarned: 0,
              reputation: currentProfile?.reputation || 0,
              newBadges: badgeRes.newlyAwarded,
              message: 'Recompensa já atribuída anteriormente para esta ação.'
            });
          }
          console.error('🚨 [MIRA API Community] Erro ao registrar lock de reputação:', insErr.message);
          return res.status(500).json({ error: 'Falha ao processar pontos de reputação.' });
        }

        // 2. Apenas a transação que obteve o lock primário com sucesso incrementa o perfil
        const { data: newRep, error: rpcErr } = await supabaseAdmin.rpc('increment_reputation', {
          target_user_id: authenticatedUserId,
          amount: amount
        });

        // 🛡️ GARANTIA DE CONSISTÊNCIA / TRANSAÇÃO COMPENSATÓRIA (ROLLBACK DE SEGURANÇA)
        if (rpcErr || newRep === null || typeof newRep !== 'number') {
          console.error('🚨 [MIRA API Community] Erro ao incrementar reputação! Executando ROLLBACK compensatório do log:', rpcErr?.message);
          
          // Remove o registro de log para nunca bloquear o utilizador em tentativas subsequentes
          await supabaseAdmin
            .from('reputation_logs')
            .delete()
            .eq('id', eventUUID);

          return res.status(500).json({ error: 'Falha ao processar pontos de reputação. Evento revertido com segurança.' });
        }

        // 3. Registar em activity_logs para auditoria da comunidade
        await supabaseAdmin.from('activity_logs').insert([{
          user_id: authenticatedUserId,
          action: 'reputation_gained',
          metadata: {
            amount,
            reason: reasonText,
            action_key: actionKey,
            entity_id: entityId || null,
            dedup_key: dedupKey,
            event_date: lisbonDate
          },
          created_at: new Date().toISOString()
        }]);

        // 4. Atribuição server-side automática das medalhas conquistadas
        const badgeRes = await awardEligibleBadgesServerSide(authenticatedUserId, {
          checkGuiaLocal: shouldCheckGuiaLocal,
          reputationOverride: newRep
        });

        return res.status(200).json({
          success: true,
          alreadyAwarded: false,
          reputation: newRep,
          pointsEarned: amount,
          newBadges: badgeRes.newlyAwarded
        });
      }

      // Ações legadas não-deduplicadas (ex: publish_post sem entityId)
      const { data: newRep, error: rpcErr } = await supabaseAdmin.rpc('increment_reputation', {
        target_user_id: authenticatedUserId,
        amount: amount
      });

      if (rpcErr) {
        return res.status(500).json({ error: 'Falha ao processar pontos de reputação.' });
      }

      await supabaseAdmin.from('reputation_logs').insert([{
        user_id: authenticatedUserId,
        amount: amount,
        reason: reasonText
      }]);

      await supabaseAdmin.from('activity_logs').insert([{
        user_id: authenticatedUserId,
        action: 'reputation_gained',
        metadata: { amount, reason: reasonText, entity_id: entityId || null },
        created_at: new Date().toISOString()
      }]);

      const badgeRes = await awardEligibleBadgesServerSide(authenticatedUserId, {
        checkGuiaLocal: shouldCheckGuiaLocal,
        reputationOverride: newRep
      });

      return res.status(200).json({
        success: true,
        alreadyAwarded: false,
        reputation: newRep,
        pointsEarned: amount,
        newBadges: badgeRes.newlyAwarded
      });
    }

    return res.status(400).json({ error: 'Ação não suportada pelo gateway de comunidade.' });
  } catch (err) {
    console.error('🚨 [MIRA API Community Exception]:', err.message || err);
    return res.status(500).json({ error: err.message || 'Erro interno no servidor de comunidade.' });
  }
}
