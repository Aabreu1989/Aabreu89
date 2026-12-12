/**
 * Shared 3-month / 90-day job retention helpers.
 * Uses whichever cutoff is more recent between 3 calendar months (UTC) and 90 rolling days,
 * guaranteeing strict compliance with both "3 meses" SQL intervals and the 90-day UI window.
 */

export const MAX_JOB_AGE_DAYS = 90;
export const MAX_JOB_AGE_MONTHS = 3;

/**
 * Returns the stricter cutoff Date (never older than 3 calendar months OR 90 days).
 * @param {Date} [referenceDate]
 * @returns {Date}
 */
export function getJobsRetentionCutoff(referenceDate = new Date()) {
  const refMs = referenceDate.getTime();
  const rolling90DaysMs = refMs - MAX_JOB_AGE_DAYS * 24 * 60 * 60 * 1000;

  const targetMonth = referenceDate.getUTCMonth() - MAX_JOB_AGE_MONTHS;
  const targetYear = referenceDate.getUTCFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(referenceDate.getUTCDate(), lastDayOfTargetMonth);

  const calendarThreeMonthsMs = Date.UTC(
    targetYear,
    normalizedMonth,
    clampedDay,
    referenceDate.getUTCHours(),
    referenceDate.getUTCMinutes(),
    referenceDate.getUTCSeconds(),
    referenceDate.getUTCMilliseconds()
  );

  return new Date(Math.max(calendarThreeMonthsMs, rolling90DaysMs));
}

/**
 * Returns true if the given timestamp falls inside the active 3-month retention window.
 * Fail-closed when allowMissing is false.
 * @param {string | Date | null | undefined} dateValue
 * @param {Date} [referenceDate]
 * @param {boolean} [allowMissing]
 * @returns {boolean}
 */
export function isJobWithinRetentionWindow(dateValue, referenceDate = new Date(), allowMissing = false) {
  if (!dateValue) return allowMissing;
  const ts = dateValue instanceof Date ? dateValue.getTime() : Date.parse(String(dateValue));
  if (Number.isNaN(ts)) return allowMissing;
  return ts >= getJobsRetentionCutoff(referenceDate).getTime();
}

/**
 * Normalizes an incoming job timestamp, falling back to now when invalid and clamping future dates.
 * @param {string | Date | null | undefined} dateValue
 * @param {Date} [referenceDate]
 * @returns {string}
 */
export function normalizeJobTimestamp(dateValue, referenceDate = new Date()) {
  const refMs = referenceDate.getTime();
  if (!dateValue) return referenceDate.toISOString();
  const ts = dateValue instanceof Date ? dateValue.getTime() : Date.parse(String(dateValue));
  if (Number.isNaN(ts)) return referenceDate.toISOString();
  // Clamp malformed future timestamps (> 1h ahead) back to reference time
  if (ts > refMs + 60 * 60 * 1000) return referenceDate.toISOString();
  return new Date(ts).toISOString();
}

/**
 * Deletes job_posts older than the retention cutoff while clearing referencing FK queue entries first.
 * @param {any} supabaseClient
 * @param {Date} [referenceDate]
 * @returns {Promise<{ error: any; purgedCount: number; cutoffDate: string }>}
 */
export async function purgeExpiredJobs(supabaseClient, referenceDate = new Date()) {
  const cutoffDate = getJobsRetentionCutoff(referenceDate).toISOString();

  // Clear FK references in job_backfill_queue (ON DELETE RESTRICT) before removing expired job_posts
  const { data: expiredIdsData, error: selectErr } = await supabaseClient
    .from('job_posts')
    .select('id')
    .lt('created_at', cutoffDate);

  if (selectErr) {
    return { error: selectErr, purgedCount: 0, cutoffDate };
  }

  const expiredIds = (expiredIdsData || []).map((row) => row.id).filter(Boolean);
  for (let i = 0; i < expiredIds.length; i += 500) {
    const chunk = expiredIds.slice(i, i + 500);
    await supabaseClient.from('job_backfill_queue').delete().in('job_id', chunk);
  }

  const { error, count } = await supabaseClient
    .from('job_posts')
    .delete({ count: 'exact' })
    .lt('created_at', cutoffDate);

  return { error: error || null, purgedCount: count || 0, cutoffDate };
}
